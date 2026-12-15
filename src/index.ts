import { mount } from './ui';
const id='page-lantern-root-v1';
const existing=document.getElementById(id) as (HTMLElement & {__lantern?:{reveal:()=>void;destroy:()=>void;configure:(settings:{endpoint:string;model:string;key:string})=>void}})|null;
if(existing?.__lantern) existing.__lantern.reveal();
else if(existing) console.error('[Page Lantern] Cannot launch: root ID already in use.');
else {
 const host=document.createElement('div') as HTMLElement & {__lantern?:{reveal:()=>void;destroy:()=>void;configure:(settings:{endpoint:string;model:string;key:string})=>void}}; host.id=id;
 host.style.setProperty('all','initial','important'); host.style.setProperty('position','fixed','important'); host.style.setProperty('z-index','2147483647','important');
 (document.body || document.documentElement).append(host);
 try { host.__lantern=mount(host,()=>host.__lantern?.destroy()); } catch(e) {host.remove();console.error('[Page Lantern] launch failed',e);}
}
