import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const loader=(await readFile('dist/bookmarklet.txt','utf8')).trim();
const offline=(await readFile('dist/bookmarklet-offline.txt','utf8')).trim();
const payload=(await readFile('dist/payload.min.js','utf8')).trim();
const info=JSON.parse(await readFile('dist/build-info.json','utf8'));
for(const b of [loader,offline]) {assert(b.startsWith('javascript:'));assert(!/[\r\n]/.test(b));}
assert.equal(decodeURIComponent(offline.slice(11)),payload,'offline encoding');
let launch, url;
if(info.mode==='embedded') {
 assert.equal(info.payloadURL,'embedded');
 assert.equal(loader,offline,'embedded bookmarklet must execute the payload directly');
 launch=decodeURIComponent(loader.slice(11));
} else {
 assert.equal(info.mode,'remote');
 url=JSON.parse(loader.match(/fetch\(("(?:[^"\\]|\\.)*")\)/)?.[1] || 'null');
 assert(url && url===info.payloadURL && new URL(url).protocol==='https:','payload URL');
 launch=loader.slice(11);
}
const dom=new JSDOM('<!doctype html><body><p>Host</p></body>',{runScripts:'outside-only',url:'https://example.org/'});
let fetches=0;
dom.window.fetch=async requested=>{fetches++; assert.equal(requested,url,'unexpected network request on launch');return {ok:true,text:async()=>payload}};
dom.window.alert=()=>{throw Error('loader failed')};
await dom.window.eval(launch); await dom.window.eval(launch);
assert.equal(fetches,info.mode==='remote'?2:0,'embedded launch must not fetch');
assert.equal(dom.window.document.querySelectorAll('#page-lantern-root-v1').length,1,'duplicate launch');
assert(dom.window.document.querySelector('#page-lantern-root-v1').shadowRoot,'overlay mounted');
dom.window.close();
console.log('Verified scheme, one-line form, encoding, payload configuration, launch and duplicate launch (jsdom).');
