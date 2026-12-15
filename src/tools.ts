import { drawSmiley } from './drawing';
import { fetchPageSource } from './source';
import { Inspector } from './inspector';
export type ToolName = 'get_page_outline'|'get_visible_text'|'find_text'|'inspect_element'|'inspect_form'|'scroll_to_element'|'fill_field'|'click_element'|'get_interactive_elements'|'fetch_page_source'|'run_page_code'|'get_page_links'|'inspect_tables'|'find_page_elements'|'get_page_lists'|'get_page_images'|'draw_smiley';
const specs: Record<ToolName,{description:string; properties?:string[]}> = {
 draw_smiley:{description:'Draw a temporary yellow smiley face over the current page in the workspace overlay. Requires user permission; does not navigate or submit.'},
 run_page_code:{description:'Turbo only: execute JavaScript in the inspected page with its privileges. Return a value explicitly. Code is not sandboxed or reliably cancellable.',properties:['code']},
 find_page_elements:{description:'Find visible elements by matching text and return generated references.',properties:['query']},
 get_page_lists:{description:'Read bounded visible list items in the approved page scope.'},
 get_page_images:{description:'List visible images with alt text and dimensions only; no visual recognition or image pixels.'},
 get_page_links:{description:'List bounded visible page links and query-free destinations.'},
 inspect_tables:{description:'Inspect bounded visible table cells to compare structured information.'},
 get_interactive_elements:{description:'List visible links, buttons and fields with generated references.'},
 fetch_page_source:{description:'Fetch a bounded excerpt of the current page HTML, including inline code; only available if Turbo and visible-page scope were reviewed.'},
 get_page_outline:{description:'List visible headings and semantic regions with references.'},
 get_visible_text:{description:'Read bounded text in the user-approved scope.'},
 find_text:{description:'Find text within the approved scope.',properties:['query']},
 inspect_element:{description:'Inspect a previously returned element reference.',properties:['ref']},
 inspect_form:{description:'List visible form field types and labels, never values.'},
 scroll_to_element:{description:'Scroll to a previously returned reference, subject to permissions.',properties:['ref']},
 fill_field:{description:'Fill a visible non-sensitive text field from inspect_form. No form submission.',properties:['ref','value']},
 click_element:{description:'Click a generated element reference. Turbo can submit, purchase, or navigate without approval.',properties:['ref']}
};
export const definitions = Object.entries(specs).map(([name,s]) => ({type:'function',function:{name,description:s.description,parameters:{type:'object',properties:Object.fromEntries((s.properties || []).map(p=>[p,{type:'string',maxLength:p==='code'?1500:p==='value'?1000:200}])),required:s.properties || [],additionalProperties:false}}}));
export function validate(name: string, raw: string): {name:ToolName; args:Record<string,string>} {
 if (!Object.hasOwn(specs,name)) throw Error('Unknown tool');
 let args: unknown; try { args = JSON.parse(raw); } catch { throw Error('Invalid JSON arguments'); }
 if (!args || typeof args !== 'object' || Array.isArray(args)) throw Error('Arguments must be an object');
 const properties=specs[name as ToolName].properties || [], keys=Object.keys(args), values=args as Record<string,unknown>;
 if (keys.length !== properties.length || properties.some(p=>typeof values[p] !== 'string' || (values[p] as string).length > (p==='code'?1500:p==='value'?1000:200) || (p !== 'value' && !(values[p] as string).trim())) || keys.some(k=>!properties.includes(k))) throw Error('Invalid tool arguments');
 return {name:name as ToolName,args:args as Record<string,string>};
}
export async function execute(inspector:Inspector, name:ToolName, args:Record<string,string>, approve:(description:string)=>Promise<boolean>, signal:AbortSignal, turbo:()=>boolean = ()=>false, sourceAllowed:()=>boolean = ()=>false, codeAllowed:()=>boolean = ()=>false):Promise<unknown> {
 if (signal.aborted) throw Error('Cancelled');
 switch(name) {
 case 'draw_smiley': {
   if (!await approve('Draw a temporary yellow smiley face near the center of the page, above the page content.')) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return drawSmiley(inspector.workspace());
 }
 case 'run_page_code': {
   if (!turbo() || !codeAllowed()) throw Error('Code execution requires Turbo enabled and reviewed for this request');
   // Deliberately unsandboxed: the user opted into running model-generated code on this page.
   // CSP can block this, and neither AbortController nor closing the overlay can stop it once started.
   const fn = new Function(`return async function(){\n${args.code}\n}`)();
   const output:unknown = await fn();
   if (typeof output === 'string') return output.slice(0,8000) + (output.length>8000?'\n[Truncated]':'');
   if (output === undefined) return 'Code returned no value; effects were not independently verified.';
   try { const serialized=JSON.stringify(output); return serialized === undefined ? String(output) : serialized.slice(0,8000)+(serialized.length>8000?'\n[Truncated]':''); } catch { return 'Code returned a value that could not be serialized.'; }
 }
 case 'find_page_elements': return inspector.findElements(args.query);
 case 'get_page_lists': return inspector.lists();
 case 'get_page_images': return inspector.images();
 case 'get_page_links': return inspector.links();
 case 'inspect_tables': return inspector.tables();
 case 'get_interactive_elements': return inspector.interactive();
 case 'fetch_page_source': if(inspector.scope!=='page' || !turbo() || !sourceAllowed()) throw Error('Page source requires Turbo and a reviewed visible-page scope'); return fetchPageSource(signal);
 case 'get_page_outline': return inspector.outline();
 case 'get_visible_text': return inspector.excerpt() || '[No page context selected or available]';
 case 'find_text': return inspector.find(args.query);
 case 'inspect_element': return inspector.inspect(args.ref);
 case 'inspect_form': return inspector.forms();
 case 'fill_field': {
   const preview=inspector.previewFill(args.ref,args.value,turbo());
   if (!await approve(preview.description)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return inspector.fill(args.ref,args.value,turbo(),preview.before);
 }
 case 'click_element': {
   const description=inspector.describeAction(args.ref,'click',undefined,turbo());
   if (!await approve(description)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return inspector.click(args.ref,turbo());
 }
 case 'scroll_to_element': {
   const target = inspector.inspect(args.ref);
   if (!await approve(`Scroll to ${args.ref}: ${target.tag} — ${target.name}`)) return 'Denied by user or read-only mode; no action performed.';
   if (signal.aborted) throw Error('Cancelled');
   return inspector.scroll(args.ref);
 }
 }
}
