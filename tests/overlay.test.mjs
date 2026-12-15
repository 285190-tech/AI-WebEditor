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
