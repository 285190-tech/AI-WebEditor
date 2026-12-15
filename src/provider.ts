export type Config = {endpoint:string; model:string; key:string};
export function safeError(error:unknown, key:string):string {
 let msg = error instanceof Error ? error.message : String(error);
 if (key) msg = msg.split(key).join('[redacted]');
 return msg.replace(/(bearer\s+)[^\s"']+/gi,'$1[redacted]').slice(0,400);
}
export async function request(config:Config, messages:unknown[], tools:unknown[], signal:AbortSignal):Promise<any> {
 let url:URL; try { url = new URL(config.endpoint); } catch { throw Error('Invalid endpoint URL'); }
 if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw Error('Endpoint must use HTTPS (or localhost for development).');
 if (url.username || url.password || url.search || url.hash) throw Error('Endpoint must not contain credentials, query parameters, or a fragment.');
 if (!config.model.trim()) throw Error('Configure a model first.');
 let response:Response;
 try { response = await fetch(url.toString(), {method:'POST',headers:{'Content-Type':'application/json',...(config.key ? {Authorization:`Bearer ${config.key}`} : {})},body:JSON.stringify({model:config.model,messages,tools,tool_choice:'auto',stream:false}),signal}); }
 catch(e) { if (signal.aborted) throw Error('Cancelled'); throw Error('Network request failed. The endpoint may be unreachable, block CORS, or reject this page origin. No fallback was attempted.'); }
 if (!response.ok) {
  const advice:Record<number,string>={401:'Check your API key.',402:'Check provider credits or quota.',403:'Access was denied by the provider.',404:'Check the endpoint and model.',429:'Rate limited; wait before retrying.'};
  throw Error(`Provider returned HTTP ${response.status}. ${advice[response.status] || (response.status>=500 ? 'The provider may be unavailable; try again later.' : 'Check provider configuration.')}`);
 }
 let data:any; try { data = await response.json(); } catch { throw Error('Provider returned invalid JSON.'); }
 const message = data?.choices?.[0]?.message;
 if (!message || typeof message !== 'object' || (message.content != null && typeof message.content !== 'string') || (message.tool_calls != null && !Array.isArray(message.tool_calls))) throw Error('Provider returned a malformed response.');
 return message;
}
