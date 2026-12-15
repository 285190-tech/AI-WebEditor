// Explicitly invoked only after Turbo + page-scope disclosure; never accepts model URLs.
export async function fetchPageSource(signal:AbortSignal):Promise<string> {
 const url=new URL(location.href); if (!['https:','http:'].includes(url.protocol)) throw Error('Page source requires an HTTP(S) page');
 url.hash='';
 let response:Response;
 try { response=await fetch(url.href,{method:'GET',credentials:'omit',redirect:'error',signal}); }
 catch { if(signal.aborted) throw Error('Cancelled'); throw Error('Page source fetch failed or was blocked. No credentials or redirects were used.'); }
 if(!response.ok) throw Error(`Page source returned HTTP ${response.status}`);
 const type=response.headers.get('content-type') || '';
 if (!/\b(?:text\/html|application\/xhtml\+xml)\b/i.test(type)) throw Error('Response was not HTML');
 if(!response.body) throw Error('Streaming response unavailable; source not read');
 const reader=response.body.getReader(), decoder=new TextDecoder(); let text='', bytes=0, truncated=false;
 try {
   while(true) {
     if(signal.aborted) throw Error('Cancelled');
     const {done,value}=await reader.read(); if(done) break;
     const available=8000-bytes;
     if(value.byteLength > available){ text+=decoder.decode(value.subarray(0,Math.max(0,available)),{stream:true}); truncated=true; break; }
     bytes+=value.byteLength; text+=decoder.decode(value,{stream:true});
     if(bytes>=8000){truncated=true;break;}
   }
   text+=decoder.decode();
 } finally { await reader.cancel().catch(()=>{}); }
 return text+(truncated?'\n[Truncated at 8000 bytes]':'');
}
