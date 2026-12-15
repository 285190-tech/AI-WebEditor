import { Inspector } from './inspector';
export type ToolName = 'get_page_outline'|'get_visible_text'|'find_text'|'inspect_element'|'inspect_form'|'scroll_to_element'|'fill_field'|'click_element';
const specs: Record<ToolName,{description:string; properties?:string[]}> = {
 get_page_outline:{description:'List visible headings and semantic regions with references.'},
 get_visible_text:{description:'Read bounded text in the user-approved scope.'},
 find_text:{description:'Find text within the approved scope.',properties:['query']},
 inspect_element:{description:'Inspect a previously returned element reference.',properties:['ref']},
 inspect_form:{description:'List visible form field types and labels, never values.'},
 scroll_to_element:{description:'Scroll to a previously returned reference, subject to permissions.',properties:['ref']},
 fill_field:{description:'Fill a visible non-sensitive text field from inspect_form. No form submission.',properties:['ref','value']},
 click_element:{description:'Toggle a visible checkbox from inspect_form. Other clicks, navigation and submission are blocked.',properties:['ref']}
};
export const definitions = Object.entries(specs).map(([name,s]) => ({type:'function',function:{name,description:s.description,parameters:{type:'object',properties:Object.fromEntries((s.properties || []).map(p=>[p,{type:'string',maxLength:p==='value'?1000:200}])),required:s.properties || [],additionalProperties:false}}}));
export function validate(name: string, raw: string): {name:ToolName; args:Record<string,string>} {
 if (!Object.hasOwn(specs,name)) throw Error('Unknown tool');
 let args: unknown; try { args = JSON.parse(raw); } catch { throw Error('Invalid JSON arguments'); }
 if (!args || typeof args !== 'object' || Array.isArray(args)) throw Error('Arguments must be an object');
 const properties=specs[name as ToolName].properties || [], keys=Object.keys(args), values=args as Record<string,unknown>;
 if (keys.length !== properties.length || properties.some(p=>typeof values[p] !== 'string' || (values[p] as string).length > (p==='value'?1000:200) || (p !== 'value' && !(values[p] as string).trim())) || keys.some(k=>!properties.includes(k))) throw Error('Invalid tool arguments');
 return {name:name as ToolName,args:args as Record<string,string>};
}
export async function execute(inspector:Inspector, name:ToolName, args:Record<string,string>, approve:(description:string)=>Promise<boolean>, signal:AbortSignal):Promise<unknown> {
 if (signal.aborted) throw Error('Cancelled');
 switch(name) {
 case 'get_page_outline': return inspector.outline();
 case 'get_visible_text': return inspector.excerpt() || '[No page context selected or available]';
 case 'find_text': return inspector.find(args.query);
 case 'inspect_element': return inspector.inspect(args.ref);
 case 'inspect_form': return inspector.forms();
 case 'fill_field':
 case 'click_element': {
   const kind=name==='fill_field'?'fill':'click';
   const description=inspector.describeAction(args.ref,kind,args.value);
   if (!await approve(description)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return kind==='fill' ? inspector.fill(args.ref,args.value) : inspector.click(args.ref);
 }
 case 'scroll_to_element': {
   const target = inspector.inspect(args.ref);
   if (!await approve(`Scroll to ${args.ref}: ${target.tag} — ${target.name}`)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return inspector.scroll(args.ref);
 }
 }
}
