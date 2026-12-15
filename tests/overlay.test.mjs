import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const payload=await readFile('dist/payload.min.js','utf8');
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
 dom.window.fetch=async()=>({ok:true,text:async()=>payload});dom.window.alert=()=>{throw Error('unexpected failure')};
 await dom.window.eval(decodeURIComponent(bookmark.slice(11)));const root=dom.window.document.querySelector('#page-lantern-root-v1').shadowRoot;
 assert.equal(root.querySelector('#model').value,'nvidia/nemotron-3.5-super-vl:free');assert.match(root.querySelector('.connection').textContent,/Configured from bookmark/);
 await dom.window.eval(decodeURIComponent(bookmark.slice(11)));assert.equal(dom.window.document.querySelectorAll('#page-lantern-root-v1').length,1);dom.window.close();generator.window.close();
});
