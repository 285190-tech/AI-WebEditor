export type Scope = 'page' | 'selection' | 'none';
export const MAX_TEXT = 8000;
const cap = (s: string, n = MAX_TEXT) => s.length > n ? s.slice(0,n) + '\n[Truncated]' : s;
export class Inspector {
  private refs = new Map<string, WeakRef<Element>>();
  private next = 0;
  constructor(private host: HTMLElement, readonly scope: Scope, private selection: string) {}
  workspace():HTMLElement { return this.host; }
  pageIdentity():{title:string;origin:string}|null {
    if(this.scope!=='page') return null;
    let title='',origin='';
    try {title=cap(document.title || '',160);} catch {}
    try {const u=new URL(location.href); if(u.protocol==='http:' || u.protocol==='https:') origin=u.origin;} catch {}
    return {title,origin};
  }
  private visible(el: Element, field = false): boolean {
    try {
      if (!el.isConnected || this.host.contains(el) || el.closest('script,style,noscript,template,iframe,svg,[hidden],[aria-hidden="true"], [contenteditable="true"]') || (!field && el.closest('input,textarea,select'))) return false;
      for (let p: Element | null = el; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || Number(s.opacity) === 0) return false;
      }
      return el.getClientRects().length > 0;
    } catch { return false; }
  }
  private ref(el: Element): string { const id = 'e' + (++this.next); this.refs.set(id, new WeakRef(el)); return id; }
  private elements(selector: string, limit = 100, fields = false): Element[] {
    if (this.scope !== 'page') return [];
    try { return Array.from(document.querySelectorAll(selector)).slice(0,1000).filter(e => this.visible(e, fields || selector.startsWith('input'))) .slice(0,limit); } catch { return []; }
  }
  private text(el: Element): string { try { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const parts:string[] = []; let count=0; while(w.nextNode() && count++ < 200) { const p=w.currentNode.parentElement; if(p && this.visible(p)) parts.push(w.currentNode.nodeValue || ''); } return cap(parts.join(' ').replace(/\s+/g,' ').trim(), 500); } catch { return ''; } }
  excerpt(): string {
    if (this.scope === 'none') return '';
    if (this.scope === 'selection') return cap(this.selection);
    const parts: string[] = []; let length = 0, visited = 0, truncated = false;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (++visited > 4000) { truncated = true; break; }
        const node = walker.currentNode, parent = node.parentElement;
        if (!parent || !this.visible(parent)) continue;
        const text = (node.nodeValue || '').replace(/\s+/g,' ').trim();
        if (!text) continue;
        if (length + text.length + 1 > MAX_TEXT) { parts.push(text.slice(0, Math.max(0,MAX_TEXT-length))); truncated = true; break; }
        parts.push(text); length += text.length + 1;
      }
    } catch { return '[Page content could not be read]'; }
    return parts.join('\n') + (truncated ? '\n[Truncated]' : '');
  }
  outline() { return this.elements('h1,h2,h3,h4,h5,h6,main,nav,section,article,aside',60).map(e => ({ref:this.ref(e), role:e.tagName.toLowerCase(), text:this.text(e)})); }
  links() {
    const links=this.elements('a[href]',31);
    return {links:links.slice(0,30).map(e=>{
      let destination='';
      try { const u=new URL(e.getAttribute('href') || '',document.baseURI); if(u.protocol==='http:' || u.protocol==='https:') destination=cap(u.origin+u.pathname,200); } catch {}
      return {ref:this.ref(e),label:cap(e.getAttribute('aria-label') || this.text(e),120),destination:destination || '[unsupported or unavailable URL]'};
    }),truncated:links.length>30,note:'Only visible links; URL query strings and fragments are omitted.'};
  }
  tables() {
    const tables=this.elements('table',4);
    return {tables:tables.slice(0,3).map(table=>{
      const candidates=table.querySelectorAll('tr');
      const allRows=Array.from(candidates).slice(0,500).filter(row=>row.closest('table')===table && this.visible(row));
      const rows=allRows.slice(0,8).map(row=>{
        const children=row.children; const cells=Array.from(children).slice(0,100).filter(cell=>(cell.tagName==='TD'||cell.tagName==='TH')&&this.visible(cell));
        return {cells:cells.slice(0,6).map(cell=>cap(this.text(cell),60)),truncated:cells.length>6 || children.length>100};
      });
      const caption=table.querySelector('caption');
      return {ref:this.ref(table),caption:caption && this.visible(caption) ? cap(this.text(caption),100) : '',rows,truncated:allRows.length>8 || candidates.length>500};
    }),truncated:tables.length>3,note:'Visible cells only; at most 3 tables, 8 rows and 6 cells per row.'};
  }
  findElements(query:string) {
    const candidates=this.elements('h1,h2,h3,h4,h5,h6,p,li,a,button,label,summary,[role="button"],[role="link"]',301);
    const matches:{ref:string;tag:string;text:string}[]=[]; const q=query.toLowerCase(); let more=false;
    for(const e of candidates.slice(0,300)) {
      const text=cap(e.getAttribute('aria-label') || this.text(e),200);
      if(!text.toLowerCase().includes(q)) continue;
      if(matches.length===12) {more=true;break;}
      matches.push({ref:this.ref(e),tag:e.tagName.toLowerCase(),text});
    }
    return {matches,truncated:more || candidates.length>300,note:'Visible elements only; at most 300 candidates searched and 12 matches returned.'};
  }
  lists() {
    const lists=this.elements('ul,ol',4);
    return {lists:lists.slice(0,3).map(list=>{
      const children=list.children;
      const items=Array.from(children).slice(0,100).filter(e=>e.tagName==='LI' && this.visible(e));
      return {ref:this.ref(list),type:list.tagName.toLowerCase(),items:items.slice(0,10).map(e=>cap(this.text(e),120)),truncated:items.length>10 || children.length>100};
    }),truncated:lists.length>3,note:'Visible list items only; at most 3 lists and 10 items per list.'};
  }
  images() {
    const images=this.elements('img',21);
    return {images:images.slice(0,20).map(e=>{
      let width:number|null=null,height:number|null=null;
      try { const img=e as HTMLImageElement; width=Number.isFinite(img.naturalWidth)?img.naturalWidth:null; height=Number.isFinite(img.naturalHeight)?img.naturalHeight:null; } catch {}
      return {ref:this.ref(e),alt:cap(e.getAttribute('alt') || '',200),width,height};
    }),truncated:images.length>20,note:'Metadata only; image pixels and URLs are not sent. Empty alt text does not describe an image.'};
  }
  interactive() { return this.elements('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[tabindex]',100,true).map(e=>({ref:this.ref(e),tag:e.tagName.toLowerCase(),role:e.getAttribute('role'),name:cap(e.getAttribute('aria-label') || this.text(e),200)})); }
  find(query: string) { const content = this.excerpt(); const lower = content.toLowerCase(), q = query.toLowerCase(); const matches: string[] = []; let at = 0; while (matches.length < 10 && (at = lower.indexOf(q,at)) !== -1) { matches.push(content.slice(Math.max(0,at-100),Math.min(content.length,at+q.length+100))); at += q.length; } return matches; }
  inspect(ref: string) { const el = this.resolve(ref); if (!el) throw Error('Reference is missing or no longer visible'); return {ref, tag:el.tagName.toLowerCase(), role:el.getAttribute('role'), name:cap(el.getAttribute('aria-label') || this.text(el),300), text:this.text(el), attributes: { title:cap(el.getAttribute('title') || '',200) }}; }
  forms() { return this.elements('input:not([type=hidden]),textarea,select',80).map(e => { const input = e as HTMLInputElement; let label = ''; try { label = Array.from(input.labels || []).map(x => this.text(x)).join(' '); } catch {} return {ref:this.ref(e), type:e.tagName.toLowerCase() === 'input' ? (input.type || 'text') : e.tagName.toLowerCase(), label:cap(label || e.getAttribute('aria-label') || '',200), required:e.hasAttribute('required')}; }); }
  resolve(ref: string): Element | null { const e = this.refs.get(ref)?.deref(); return e && this.visible(e, true) ? e : null; }
  private actionTarget(ref:string, kind:'fill'|'click', turbo=false) {
    const el=this.resolve(ref); if (!el) throw Error('Reference is missing or no longer visible');
    if (turbo && kind === 'click') {
      if (!(el instanceof HTMLElement)) throw Error('Unsupported element');
      if (el.closest('[disabled],[aria-disabled="true"],iframe') || el.matches('input[type=password],input[type=hidden],input[type=file]')) throw Error('Disabled or protected element');
      if (el instanceof HTMLAnchorElement && /^(javascript|data):/i.test(el.getAttribute('href') || '')) throw Error('Script and data URLs are blocked');
      return {el,type:el.tagName.toLowerCase(),label:cap(el.getAttribute('aria-label') || this.text(el) || '(unlabeled element)',200)};
    }
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) throw Error('Only visible input and textarea fields are supported');
    if (el.disabled || el.readOnly) throw Error('Field is disabled or read-only');
    const type=el instanceof HTMLTextAreaElement ? 'textarea' : el.type.toLowerCase();
    if (kind === 'fill' && !['text','search','email','tel','url','number','textarea'].includes(type)) throw Error('This field type cannot be filled');
    if (kind === 'click' && type !== 'checkbox') throw Error('Only checkbox toggles are supported; submission and navigation are blocked');
    let label=''; try { label=Array.from(el.labels || []).map(x=>this.text(x)).join(' '); } catch {}
    label=cap(label || el.getAttribute('aria-label') || el.getAttribute('name') || '(unlabeled field)',200);
    const context=[label,el.getAttribute('name'),el.getAttribute('autocomplete'),el.getAttribute('aria-label')].join(' ');
    if (!turbo && /password|passcode|security|credit.?card|payment|purchase|delete|remove|send|submit|checkout|captcha|one.?time|otp/i.test(context)) throw Error('Sensitive or consequential field is blocked');
    return {el,type,label};
  }
  describeAction(ref:string,kind:'fill'|'click',value?:string,turbo=false) {
    const target=this.actionTarget(ref,kind,turbo);
    return kind==='fill' ? `Fill ${ref} (${target.type}, ${target.label}) with value: ${JSON.stringify(value)}` : turbo ? `Click ${ref} (${target.type}, ${target.label}); this may submit, navigate, or make a purchase.` : `Toggle checkbox ${ref} (${target.label}); current state: ${target.el instanceof HTMLInputElement && target.el.checked ? 'checked' : 'unchecked'}`;
  }
  previewFill(ref:string,value:string,turbo=false) {
    const target=this.actionTarget(ref,'fill',turbo);const el=target.el;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) throw Error('Unsupported field');
    const before=el.value;
    if (before.length>2000) throw Error('Existing value is too long to preview safely; no change performed');
    return {before,description:`Fill ${ref} (${target.type}, ${target.label})\nBefore: ${JSON.stringify(before)}\nAfter:  ${JSON.stringify(value)}`};
  }
  fill(ref:string,value:string,turbo=false,expectedBefore?:string) {
    const {el}=this.actionTarget(ref,'fill',turbo);
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) throw Error('Unsupported field');
    if (expectedBefore !== undefined && el.value !== expectedBefore) throw Error('Field changed after the preview; no change performed');
    const proto=el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter=Object.getOwnPropertyDescriptor(proto,'value')?.set;
    if (!setter) throw Error('Cannot set field value');
    setter.call(el,value); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));
    if (!el.isConnected || el.value !== value) throw Error('Field value could not be verified after the change');
    return 'Field value verified immediately after input and change events; page handlers may have other effects.';
  }
  click(ref:string,turbo=false) {
    const {el}=this.actionTarget(ref,'click',turbo);
    if (turbo && !(el instanceof HTMLInputElement && el.type === 'checkbox')) { (el as HTMLElement).click(); return 'Click dispatched. The resulting navigation or action could not be verified; check the page.'; }
    const input=el as HTMLInputElement; const before=input.checked;
    input.click();
    if (!input.isConnected || input.checked === before) throw Error('Checkbox change could not be verified');
    return `Checkbox verified ${input.checked ? 'checked' : 'unchecked'} immediately after click; page handlers may have other effects.`;
  }
  scroll(ref: string) { const e = this.resolve(ref); if (!e) throw Error('Reference is missing or no longer visible'); e.scrollIntoView({block:'center',behavior:'smooth'}); return 'Scroll requested; final position depends on the page and browser.'; }
}
