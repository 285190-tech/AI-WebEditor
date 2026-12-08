import { Inspector } from './inspector';
export type ToolName = 'get_page_outline'|'get_visible_text'|'find_text'|'inspect_element'|'inspect_form'|'scroll_to_element';
const specs: Record<ToolName,{description:string; property?:string}> = {
 get_page_outline:{description:'List visible headings and semantic regions with references.'},
 get_visible_text:{description:'Read bounded text in the user-approved scope.'},
 find_text:{description:'Find text within the approved scope.',property:'query'},
 inspect_element:{description:'Inspect a previously returned element reference.',property:'ref'},
 inspect_form:{description:'List visible form field types and labels, never values.'},
 scroll_to_element:{description:'Ask the user to approve scrolling to a previously returned reference.',property:'ref'}
};
export const definitions = Object.entries(specs).map(([name,s]) => ({type:'function',function:{name,description:s.description,parameters:{type:'object',properties:s.property ? {[s.property]:{type:'string',maxLength:200}} : {},required:s.property ? [s.property] : [],additionalProperties:false}}}));
export function validate(name: string, raw: string): {name:ToolName; args:Record<string,string>} {
 if (!Object.hasOwn(specs,name)) throw Error('Unknown tool');
 let args: unknown; try { args = JSON.parse(raw); } catch { throw Error('Invalid JSON arguments'); }
 if (!args || typeof args !== 'object' || Array.isArray(args)) throw Error('Arguments must be an object');
 const p = specs[name as ToolName].property, keys = Object.keys(args);
 if (keys.length !== (p ? 1 : 0) || (p && (keys[0] !== p || typeof (args as Record<string,unknown>)[p] !== 'string' || !(args as Record<string,string>)[p].trim() || (args as Record<string,string>)[p].length > 200))) throw Error('Invalid tool arguments');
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
 case 'scroll_to_element': {
   const target = inspector.inspect(args.ref);
   if (!await approve(`Scroll to ${args.ref}: ${target.tag} — ${target.name}`)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return inspector.scroll(args.ref);
 }
 }
}
