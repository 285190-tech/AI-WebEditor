const NS='http://www.w3.org/2000/svg';
// A small, reversible drawing inside our own shadow root; it never edits the host DOM.
export function drawSmiley(host:HTMLElement):string {
 const root=host.shadowRoot;
 if (!host.isConnected || !root) throw Error('Workspace is closed; drawing was not created');
 const svg=document.createElementNS(NS,'svg');
 svg.setAttribute('data-lantern-drawing','');svg.setAttribute('viewBox','0 0 120 120');
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Smiling face');
 const circle=(cx:string,cy:string,r:string,fill:string)=>{const el=document.createElementNS(NS,'circle');for(const [k,v] of Object.entries({cx,cy,r,fill}))el.setAttribute(k,v);return el;};
 const face=circle('60','60','54','#ffd76d');face.setAttribute('stroke','#352b20');face.setAttribute('stroke-width','4');
 const left=circle('42','47','5','#352b20'),right=circle('78','47','5','#352b20');
 const smile=document.createElementNS(NS,'path');smile.setAttribute('d','M 34 70 Q 60 99 86 70');smile.setAttribute('fill','none');smile.setAttribute('stroke','#352b20');smile.setAttribute('stroke-width','5');smile.setAttribute('stroke-linecap','round');
 svg.append(face,left,right,smile);root.querySelector('[data-lantern-drawing]')?.remove();root.append(svg);
 if(!svg.isConnected) throw Error('Drawing could not be attached');
 return 'Smiley drawing was attached to the workspace overlay; actual visibility depends on the page and browser. It can be cleared or removed by closing the workspace.';
}
