import { build } from 'esbuild';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const out=await build({entryPoints:['src/index.ts'],bundle:true,minify:true,format:'iife',target:'es2022',write:false,legalComments:'none',charset:'ascii'});
const payload=out.outputFiles[0].text.trim();
await mkdir('dist',{recursive:true});
await writeFile('dist/payload.min.js',payload+'\n');
const standalone='javascript:'+encodeURIComponent(payload);
await writeFile('dist/bookmarklet-offline.txt',standalone+'\n');
const url=process.env.PAYLOAD_URL;
let loader, bootstrap;
if (url) {
 const parsed=new URL(url); if(parsed.protocol!=='https:') throw Error('PAYLOAD_URL must be HTTPS'); if(parsed.username||parsed.password||parsed.hash||parsed.search) throw Error('PAYLOAD_URL must not contain credentials, a query or fragment');
 loader=`javascript:(async()=>{try{const r=await fetch(${JSON.stringify(url)});if(!r.ok)throw Error("HTTP "+r.status);const t=await r.text();new Function(t)()}catch(e){console.error("[Page Lantern] loader failed:",e);alert("Page Lantern could not launch. The payload may be blocked by CSP, CORS, or the network. See the browser console.")}})()`;
 bootstrap=`await (${loader.slice(11)});`;
} else {
 // Direct execution avoids a fetch(data:...) and dynamic Function at launch.
 loader=standalone;
 bootstrap=payload;
}
await writeFile('dist/bookmarklet.txt',loader+'\n');
const generator = await readFile('scripts/generator.html','utf8');
await writeFile('dist/personalize.html',generator.replace('__BOOKMARKLET_BOOTSTRAP__',JSON.stringify(bootstrap).replace(/</g,'\\u003c')));
await writeFile('dist/build-info.json',JSON.stringify({payloadURL:url || 'embedded',mode:url?'remote':'embedded'},null,2)+'\n');
console.log(url?'Built hosted loader for '+url:'Built direct embedded bookmarklet (set PAYLOAD_URL for a compact hosted loader).');
