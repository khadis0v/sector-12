import {SIDEARM,SYRINGE,GRENADE} from './arsenal.js';

// Keep the same four gauges on screen when the weapon in hand changes.
export class Equipment{
  constructor(panel){
    this.panel=panel;
    this.slots=[0,SIDEARM,SYRINGE,GRENADE];
    this.gauges=Array.from(panel.children,el=>{
      const dial=document.createElement('span');
      dial.className='dial';
      dial.setAttribute('role','meter');
      dial.setAttribute('aria-valuemin','0');
      dial.setAttribute('aria-valuemax','100');
      dial.innerHTML=`
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16"/>
          <circle cx="18" cy="18" r="16" pathLength="100" stroke-dasharray="100" transform="rotate(-90 18 18)"/>
          <path d="m11 18 4.5 4.5L25 13"/>
        </svg>
        <b aria-hidden="true"></b>`;
      el.prepend(dial);
      return {el,dial,arc:dial.querySelector('circle+circle'),value:dial.lastElementChild};
    });
  }
  render(w,hidden){
    this.panel.hidden=hidden;
    if(hidden)return;
    this.slots[0]=w.primary;
    for(let i=0;i<this.gauges.length;i++){
      const index=this.slots[i],g=this.gauges[i],item=w.slots[index];
      const {ammo,cool,spec}=item;
      const consumable=spec.syringe||spec.grenade;
      // Only a spent consumable uses its timer. Guns show actual rounds,
      // including individual shells inserted during a shotgun reload.
      const waiting=consumable&&!ammo;
      const fill=waiting?1-cool/spec.delay:ammo/spec.mag;
      const progress=Math.round(Math.max(0,Math.min(1,fill))*1000);
      if(g.item!==item){
        g.item=item;
        g.dial.setAttribute('aria-label',spec.name);
      }
      if(g.active!==(index===w.index)){
        g.active=index===w.index;
        g.el.classList.toggle('active',g.active);
      }
      if(g.progress!==progress){
        g.progress=progress;
        g.arc.setAttribute('stroke-dashoffset',(1000-progress)/10);
        g.dial.setAttribute('aria-valuenow',progress/10);
      }
      const seconds=waiting?Math.max(1,Math.ceil(cool-1e-8)):0;
      if(g.seconds===seconds&&g.ammo===ammo&&g.mag===spec.mag)continue;
      g.seconds=seconds;g.ammo=ammo;g.mag=spec.mag;
      g.dial.classList.toggle('ready',!!consumable&&!!ammo);
      g.dial.classList.toggle('waiting',!!waiting);
      g.dial.classList.toggle('empty',!consumable&&!ammo);
      g.value.textContent=waiting?seconds+' с':consumable?'':ammo;
      g.dial.setAttribute('aria-valuetext',waiting?'Готовность через '+seconds+' с':
        consumable?'Готово':ammo+' из '+spec.mag);
    }
  }
}
