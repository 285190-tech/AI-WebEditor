import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const port=Number(process.env.PORT || 4173);
const routes={'/': ['demo/index.html','text/html; charset=utf-8'], '/payload.min.js':['dist/payload.min.js','application/javascript; charset=utf-8']};
createServer(async(req,res)=>{
 const path=new URL(req.url || '/', 'http://demo.invalid').pathname;
 const route=routes[path];
 if(!route){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found');return;}
 try {const data=await readFile(route[0]);res.writeHead(200,{'Content-Type':route[1],'Cache-Control':'no-store'});res.end(data);} catch {res.writeHead(500);res.end('Demo files unavailable. Run npm run build first.');}
}).listen(port,'0.0.0.0',()=>console.log(`Page Lantern demo listening on ${port}`));
