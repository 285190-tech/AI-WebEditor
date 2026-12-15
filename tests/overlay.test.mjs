import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const payload=await readFile('dist/payload.min.js','utf8');
const info=JSON.parse(await readFile('dist/build-info.json','utf8'));
function setup(){const dom=new JSDOM('<!doctype html><style>button{color:red}</style><body><p id="host">Original</p></body>',{url:'https://example.com',runScripts:'outside-only',pretendToBeVisual:true});dom.window.eval(payload);const host=dom.window.document.querySelector('#page-lantern-root-v1');return {dom,host,root:host.shadowRoot};}
test('singleton, isolated UI, delete, forget and clean close',()=>{
 const {dom,host,root}=setup();dom.window.eval(payload);assert.equal(dom.window.document.querySelectorAll('#page-lantern-root-v1').length,1);
 assert.equal(dom.window.document.querySelector('#host').textContent,'Original');assert.equal(dom.window.document.querySelector('.composer'),null);
 dom.window.prompt=()=> 'not-persisted-key';root.querySelector('.enter-key').click();root.querySelector('.save').click();assert.equal(root.querySelector('input[type=password]'),null);
 assert.equal(dom.window.localStorage.length,0);assert.equal(dom.window.sessionStorage.length,0);assert(!host.outerHTML.includes('not-persisted-key'));
 root.querySelector('.forget').click();assert.match(root.querySelector('.connection').textContent,/forgotten/);
 root.querySelector('.delete').click();assert.match(root.querySelector('.status').textContent,/deleted/);
 root.querySelector('.close').click();assert.equal(dom.window.document.querySelector('#page-lantern-root-v1'),null);assert.equal(dom.window.document.querySelector('#host').textContent,'Original');
 dom.window.eval(payload);assert(dom.window.document.querySelector('#page-lantern-root-v1'));dom.window.close();
});
test('review is explicit and can be cancelled or reset without sending',()=>{
 const {dom,root}=setup();let sent=0;dom.window.fetch=()=>{sent++;throw Error('unexpected');};
 root.querySelector('#model').value='test-model';root.querySelector('textarea').value='Question';root.querySelector('.review').click();
 assert.match(root.querySelector('.approval').textContent,/Review data before sending/);assert.equal(sent,0);
 root.querySelector('.new').click();assert.equal(root.querySelector('.approval'),null);assert.equal(root.querySelector('.review').disabled,false);assert.equal(sent,0);dom.window.close();
});

test('Turbo requires an explicit confirmation and defaults to read-only',()=>{
 const {dom,root}=setup(), select=root.querySelector('#permission');assert.equal(select.value,'read');
 dom.window.confirm=()=>false;select.value='turbo';select.dispatchEvent(new dom.window.Event('change'));assert.equal(select.value,'read');
 dom.window.confirm=()=>true;select.value='turbo';select.dispatchEvent(new dom.window.Event('change'));assert.equal(select.value,'turbo');dom.window.close();
});
test('personalized bookmark embeds encoded credentials and applies settings on launch',async()=>{
 const html=await readFile('dist/personalize.html','utf8');
 const generator=new JSDOM(html,{url:'https://settings.example/',runScripts:'dangerously',beforeParse(w){w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;}});
 generator.window.document.querySelector('#key').value='test-only-key';generator.window.document.querySelector('#generate').click();
 const bookmark=generator.window.document.querySelector('#result').value;assert(bookmark.startsWith('javascript:'));assert(!decodeURIComponent(bookmark).includes('test-only-key'));assert.equal(generator.window.document.querySelector('#key').value,'');
 const dom=new JSDOM('<!doctype html><body><p>Page</p></body>',{url:'https://example.org/',runScripts:'outside-only'});dom.window.TextDecoder=TextDecoder;
 let fetches=0;dom.window.fetch=async url=>{fetches++;assert.equal(info.mode,'remote','Unexpected network request during embedded launch');assert.equal(url,info.payloadURL);return {ok:true,text:async()=>payload};};dom.window.alert=()=>{throw Error('unexpected failure')};
 await dom.window.eval(decodeURIComponent(bookmark.slice(11)));const root=dom.window.document.querySelector('#page-lantern-root-v1').shadowRoot;
 assert.equal(root.querySelector('#model').value,'nvidia/nemotron-3.5-super-vl:free');assert.match(root.querySelector('.connection').textContent,/Configured from bookmark/);
 await dom.window.eval(decodeURIComponent(bookmark.slice(11)));assert.equal(dom.window.document.querySelectorAll('#page-lantern-root-v1').length,1);assert.equal(fetches,info.mode==='remote'?2:0);dom.window.close();generator.window.close();
});
test('Turbo review discloses raw-source sharing only for page scope',()=>{
 const {dom,root}=setup();dom.window.confirm=()=>true;const mode=root.querySelector('#permission');mode.value='turbo';mode.dispatchEvent(new dom.window.Event('change'));
 root.querySelector('textarea').value='Investigate';root.querySelector('.review').click();assert.match(root.querySelector('.approval').textContent,/raw page HTML/);assert.match(root.querySelector('.approval').textContent,/AI-generated code can access page data/);
 root.querySelector('.new').click();root.querySelector('.scope').value='none';root.querySelector('textarea').value='Investigate';root.querySelector('.review').click();assert.doesNotMatch(root.querySelector('.approval').textContent,/raw page HTML/);assert.match(root.querySelector('.approval').textContent,/regardless of the selected scope/);dom.window.close();
});
test('local commands and composer keyboard control the workspace without network',()=>{
 const {dom,root}=setup();let calls=0;dom.window.fetch=()=>{calls++;};const composer=root.querySelector('textarea');
 composer.value='/help';composer.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.match(root.querySelector('.messages').textContent,/Commands:/);assert.equal(calls,0);
 composer.value='/plan inspect the form';root.querySelector('.review').click();assert.equal(root.querySelector('.work-mode').value,'plan');assert.equal(composer.value,'inspect the form');root.querySelector('.review').click();assert.match(root.querySelector('.approval').textContent,/Plan \(page-changing tools disabled\)/);assert.equal(calls,0);dom.window.close();
});
test('assistant code blocks use text, and tool activity updates a single card',async()=>{
 const {dom,root}=setup();let n=0;
 dom.window.fetch=async()=>({ok:true,json:async()=>({choices:[{message:++n===1?{content:null,tool_calls:[{id:'t1',type:'function',function:{name:'get_visible_text',arguments:'{}'}}]}:{content:'Example:\n```html\n<img src=x onerror=alert(1)>\n```'}}]})});
 root.querySelector('textarea').value='Inspect';root.querySelector('.review').click();root.querySelector('.approval .primary').click();
 await new Promise(resolve=>setTimeout(resolve,30));
 assert.equal(root.querySelectorAll('.activity').length,1);assert.match(root.querySelector('.activity summary').textContent,/completed/);assert.equal(root.querySelector('.codeblock code').textContent,'<img src=x onerror=alert(1)>\n');assert.equal(root.querySelector('.codeblock img'),null);dom.window.close();
});
test('suggestions only populate the composer without contacting the provider',()=>{
 const {dom,root}=setup();let calls=0;dom.window.fetch=()=>{calls++;};root.querySelector('.quick-prompts button:nth-child(2)').click();
 assert.match(root.querySelector('textarea').value,/Compare the prices/);assert.equal(root.querySelector('.approval'),null);assert.equal(calls,0);dom.window.close();
});
test('copy recent chat copies redacted messages on user request',async()=>{
 const {dom,root}=setup();let copied='';Object.defineProperty(dom.window.navigator,'clipboard',{value:{writeText:async value=>{copied=value;}}});
 dom.window.prompt=()=> 'example-key';root.querySelector('.enter-key').click();
 dom.window.fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:'Answer with example-key'}}]})});
 root.querySelector('textarea').value='Question about example-key';root.querySelector('.review').click();root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));
 root.querySelector('.copy-chat').click();await new Promise(resolve=>setTimeout(resolve,0));assert.match(copied,/Question about \[redacted\]/);assert.match(copied,/Answer with \[redacted\]/);assert.doesNotMatch(copied,/example-key/);assert.match(root.querySelector('.status').textContent,/copied/i);dom.window.close();
});
test('a smiley request uses current page context and approval before drawing',async()=>{
 const {dom,root}=setup();dom.window.document.title='Google';const calls=[];let n=0;
 dom.window.fetch=async(_url,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({choices:[{message:++n===1?{content:null,tool_calls:[{id:'draw-1',type:'function',function:{name:'draw_smiley',arguments:'{}'}}]}:{content:'I drew a smiley.'}}]})};};
 root.querySelector('#permission').value='ask';root.querySelector('textarea').value='Draw a smiley face';root.querySelector('.review').click();
 assert.match(root.querySelector('.approval').textContent,/Page title: Google/);root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,20));
 assert.match(calls[0].messages.at(-1).content,/Current user request:\nDraw a smiley face$/);assert.equal(root.querySelector('[data-lantern-drawing]'),null);assert.match(root.querySelector('.approval').textContent,/yellow smiley/);
 root.querySelector('.approval button').click();await new Promise(resolve=>setTimeout(resolve,20));assert(root.querySelector('[data-lantern-drawing]'));assert.match(JSON.stringify(calls[1].messages),/Smiley drawing was attached/);
 root.querySelector('.clear-drawing').click();assert.equal(root.querySelector('[data-lantern-drawing]'),null);dom.window.close();
});
test('raising permissions after review cannot auto-approve a drawing',async()=>{
 const {dom,root}=setup();dom.window.confirm=()=>true;let n=0;const calls=[];
 dom.window.fetch=async(_url,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({choices:[{message:++n===1?{content:null,tool_calls:[{id:'draw',type:'function',function:{name:'draw_smiley',arguments:'{}'}}]}:{content:'The action was denied.'}}]})};};
 root.querySelector('textarea').value='Draw a smiley';root.querySelector('.review').click();assert.match(root.querySelector('.approval').textContent,/Permission at review: read/);
 const mode=root.querySelector('#permission');mode.value='turbo';mode.dispatchEvent(new dom.window.Event('change'));root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));
 assert.equal(root.querySelector('[data-lantern-drawing]'),null);assert.match(JSON.stringify(calls[1].messages),/Denied by user or read-only mode/);dom.window.close();
});
test('failure offers a review-first retry without duplicating failed context',async()=>{
 const {dom,root}=setup();let n=0;const bodies=[];
 dom.window.fetch=async(_url,opts)=>{bodies.push(JSON.parse(opts.body));return ++n===1?{ok:false,status:429}:{ok:true,json:async()=>({choices:[{message:{content:'Recovered.'}}]})};};
 root.querySelector('textarea').value='Investigate this page';root.querySelector('.review').click();root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));
 assert.match(root.querySelector('.status').textContent,/Failed/);assert.match(root.querySelector('.messages').textContent,/Rate limited/);assert(!root.querySelector('.retry').classList.contains('hidden'));
 root.querySelector('.retry').click();assert.equal(root.querySelector('textarea').value,'Investigate this page');assert.equal(n,1);assert.match(root.querySelector('.status').textContent,/earlier actions may have occurred/);
 root.querySelector('.review').click();root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));assert.match(root.querySelector('.messages').textContent,/Recovered/);assert.equal(bodies[1].messages.filter(m=>m.role==='user'&&m.content.includes('Investigate this page')).length,1);dom.window.close();
});
test('new chat suppresses stale cancellation results',async()=>{
 const {dom,root}=setup();dom.window.fetch=(_url,opts)=>new Promise((_resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted'))));
 root.querySelector('textarea').value='Old question';root.querySelector('.review').click();root.querySelector('.approval .primary').click();assert.match(root.querySelector('.status').textContent,/Thinking/);
 root.querySelector('.new').click();await new Promise(resolve=>setTimeout(resolve,20));assert.equal(root.querySelector('.messages').textContent,'');assert(root.querySelector('.retry').classList.contains('hidden'));assert.equal(root.querySelector('.status').textContent,'Ready');dom.window.close();
});
test('a plan can be staged for action but never runs or changes permissions automatically',async()=>{
 const {dom,root}=setup();let calls=0;dom.window.fetch=async()=>{calls++;return {ok:true,json:async()=>({choices:[{message:{content:'1. Inspect the form.\n2. Fill the name.'}}]})};};
 root.querySelector('.work-mode').value='plan';root.querySelector('textarea').value='Plan a form update';root.querySelector('.review').click();root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));
 const use=root.querySelector('.plan-action');assert(use);use.click();assert.equal(calls,1);assert.equal(root.querySelector('.work-mode').value,'act');assert.equal(root.querySelector('#permission').value,'read');assert.match(root.querySelector('textarea').value,/Implement the plan/);assert.match(root.querySelector('.status').textContent,/Choose an action permission/);assert.equal(root.querySelector('.approval'),null);
 root.querySelector('.review').click();assert.match(root.querySelector('.approval').textContent,/Permission at review: read/);assert.equal(calls,1);dom.window.close();
});
test('tool calls produce an honest run summary',async()=>{
 const {dom,root}=setup();let n=0;dom.window.fetch=async()=>({ok:true,json:async()=>({choices:[{message:++n===1?{content:null,tool_calls:[{id:'1',type:'function',function:{name:'get_visible_text',arguments:'{}'}}]}:{content:'Finished.'}}]})});
 root.querySelector('textarea').value='Inspect';root.querySelector('.review').click();root.querySelector('.approval .primary').click();await new Promise(resolve=>setTimeout(resolve,30));
 assert.match(root.querySelector('.run-summary').textContent,/1 tool call · 1 completed · 0 denied · 0 failed/);assert.match(root.querySelector('.run-summary').textContent,/unverified/);dom.window.close();
});
test('workspace chrome exposes model, permissions and accessible settings',()=>{
 const {dom,root}=setup();const model=root.querySelector('#model'),mode=root.querySelector('#permission'),settings=root.querySelector('.settings-toggle'),menu=root.querySelector('.menu');
 assert.match(root.querySelector('.model-name').textContent,/nvidia\/nemotron/);model.value='example-model';model.dispatchEvent(new dom.window.Event('input'));assert.match(root.querySelector('.model-name').textContent,/example-model/);
 assert.equal(root.querySelector('.permission-open').textContent,'read-only');root.querySelector('.permission-open').click();assert.equal(settings.getAttribute('aria-expanded'),'true');assert(!root.querySelector('.settings').classList.contains('hidden'));
 mode.value='ask';mode.dispatchEvent(new dom.window.Event('change'));assert.equal(root.querySelector('.permission-open').textContent,'ask first');settings.click();assert.equal(settings.getAttribute('aria-expanded'),'false');
 dom.window.confirm=()=>true;mode.value='turbo';mode.dispatchEvent(new dom.window.Event('change'));assert.equal(root.querySelector('.permission-open').textContent,'turbo');assert(!root.querySelector('.mode-indicator').classList.contains('hidden'));
 menu.open=true;root.querySelector('.copy-chat').click();assert.equal(menu.open,false);dom.window.close();
});
