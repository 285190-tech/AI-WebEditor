import { build } from 'esbuild';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const out=await build({entryPoints:['src/index.ts'],bundle:true,minify:true,format:'iife',target:'es2022',write:false,legalComments:'none',charset:'ascii'});
const payload=out.outputFiles[0].text.trim();
await mkdir('dist',{recursive:true});
await writeFile('dist/payload.min.js',payload+'\n');
const standalone='javascript:'+encodeURIComponent(payload);
await writeFile('dist/bookmarklet-offline.txt',standalone+'\n');
let url=process.env.PAYLOAD_URL;
if (url) { const parsed=new URL(url); if(parsed.protocol!=='https:') throw Error('PAYLOAD_URL must be HTTPS'); if(parsed.username||parsed.password||parsed.hash||parsed.search) throw Error('PAYLOAD_URL must not contain credentials, a query or fragment'); }
else url='data:text/javascript;base64,'+Buffer.from(payload).toString('base64');
const loader=`javascript:(async()=>{try{const r=await fetch(${JSON.stringify(url)});if(!r.ok)throw Error("HTTP "+r.status);const t=await r.text();new Function(t)()}catch(e){console.error("[Page Lantern] loader failed:",e);alert("Page Lantern could not launch. The payload may be blocked by CSP, CORS, or the network. See the browser console.")}})()`;
await writeFile('dist/bookmarklet.txt',loader+'\n');
const generator = await readFile('scripts/generator.html','utf8');
await writeFile('dist/personalize.html',generator.replace('__BOOKMARKLET_LOADER__',JSON.stringify(loader.slice(11)).replace(/</g,'\\u003c')));
await writeFile('dist/build-info.json',JSON.stringify({payloadURL:url.startsWith('data:')?'embedded':url,mode:url.startsWith('data:')?'embedded':'remote'},null,2)+'\n');
console.log(url.startsWith('data:')?'Built embedded loader (set PAYLOAD_URL for a compact hosted loader).':'Built hosted loader for '+url);
