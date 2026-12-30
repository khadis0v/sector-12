import {Equipment} from './equipment.js';
import {CFG} from './config.js';
import {ranking} from './ranking.js';
const $=id=>document.getElementById(id);
function text(el,value){
  if(el.textContent!==String(value))el.textContent=value;
}
function icon(button,id,label){
  button.querySelector('use').setAttribute('href','#'+id);
  button.title=label;button.setAttribute('aria-label',label);
}
export class UI{
  constructor(g){
    this.equipment=new Equipment($('equipment'));
    this.ranking=ranking;
    this.minimal=matchMedia('(prefers-reduced-motion: reduce)');
    const quality=$('quality');
    quality.value=g.view.quality.mode;
    quality.onchange=()=>{
      g.view.setQuality(quality.value);
      try{localStorage.setItem('a33.graphics',quality.value)}catch{
        this.notice('Режим графики выбран до закрытия страницы.');
      }
      if(g.mode==='pause'){g.view.resize();g.draw()}
    };
    $('bindings').onclick=()=>this.showKeys($('bindings-map').hidden);
    this.damageRing=$('hurt');
    const arc=this.damageRing.querySelector('g');
    this.damageArcs=Array.from({length:CFG.botCount},(_,i)=>
      i?arc.parentNode.appendChild(arc.cloneNode(true)):arc);
    this.gameTitle=document.querySelector('h1').getAttribute('aria-label');
    this.briefing=$('subtitle').textContent;
    const choices=Array.from($('loadout').querySelectorAll('button'));
    const choose=index=>{
      if(g.mode==='playing')return;
      $('primary-name').textContent=g.weapon.slots[index].spec.name;
      g.weapon.primary=index;
      g.weapon.switchTo(index,g);
      this.aimHint(g.weapon.spec);
      choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      try{localStorage.setItem('sector12.weapon',String(index))}catch{}
    };
    choices.forEach((button,index)=>{
      const spec=g.weapon.slots[index].spec;
      button.title=button.getAttribute('aria-label')+' / '+(spec.auto?'очередь':'одиночные')+' / магазин '+spec.mag;
      button.onclick=()=>choose(index);
    });
    let selected=0;
    try{selected=Number(localStorage.getItem('sector12.weapon'))}catch{}
    if(choices[selected])choose(selected);
    $('loadout').hidden=false;
    this.showFPS=new URLSearchParams(location.search).has('fps');
    $('fps').hidden=!this.showFPS;
    const key=$('crouchKey'),pref='sector12.crouch.v1';
    try{
      const saved=localStorage.getItem(pref);
      if(Array.from(key.options).some(option=>option.value===saved))key.value=saved;
    }catch{}
    const selectCrouch=()=>{
      g.player.crouchKey=key.value;
      text($('inspectKey'),key.value==='KeyF'?'G':'F');
      key.title='Удерживайте '+key.selectedOptions[0].text+' для приседания. Отпустите, чтобы встать.';
    };
    key.onchange=()=>{
      selectCrouch();
      try{localStorage.setItem(pref,key.value)}catch{this.notice('Клавиша выбрана до закрытия страницы.')}
    };
    key.disabled=false;
    selectCrouch();
    this.bindSensitivity(g.player);
    $('start').disabled=false;
    $('start').onclick=()=>g.request();
    $('finish').onclick=()=>{if(g.mode==='pause')g.stop('over')};
    $('fullscreen').hidden=!document.fullscreenEnabled;
    $('fullscreen').onclick=async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen()}
      catch{this.notice('В этом окне полноэкранный режим недоступен.')}
    };
    document.addEventListener('fullscreenchange',()=>{
      if(document.fullscreenElement)icon($('fullscreen'),'contract','Выйти из полноэкранного режима');
      else icon($('fullscreen'),'expand','На весь экран');
    });
    $('sound').onclick=()=>{
      g.sound.enabled=!g.sound.enabled;
      if(g.sound.enabled){g.sound.unlock();icon($('sound'),'audio','Выключить звук')}
      else{g.sound.pause();icon($('sound'),'silent','Включить звук')}
    };
  }
  showKeys(open){
    $('bindings').setAttribute('aria-expanded',String(open));
    $('bindings-map').hidden=!open;
  }
  bindSensitivity(player){
    const slider=$('sensitivity'),reset=$('resetSensitivity'),pref='sector12.sensitivity';
    const apply=()=>{
      player.mouseScale=slider.valueAsNumber/100;
      text($('sensitivityValue'),slider.value+'%');
      slider.setAttribute('aria-valuetext',slider.value+'%');
      reset.disabled=slider.value===slider.defaultValue;
    };
    const save=()=>{
      try{localStorage.setItem(pref,slider.value)}
      catch{this.notice('Чувствительность сохранится только до закрытия страницы.')}
    };
    try{
      const saved=localStorage.getItem(pref);
      // Zero is a valid setting. A missing preference keeps the HTML default.
      if(saved!==null && /^\d+$/.test(saved)){
        slider.value=saved; // The range input clamps older values to its new maximum.
        if(slider.value!==saved)save();
      }
    }catch{}
    slider.disabled=false;
    slider.oninput=apply;
    slider.onchange=save;
    reset.onclick=()=>{slider.value=slider.defaultValue;apply();save();slider.focus()};
    apply();
  }
  confirmKill(time,head,amount){
    // All victims of one discharge are scored on the same simulation step.
    if(this.confirmation?.time!==time)this.confirmation={time,count:0,points:0,head:false};
    const result=this.confirmation,marker=$('elimination');
    result.points+=amount;
    result.count++;
    result.head||=head;
    result.duration=result.head||result.count>1?1.12:.84;
    marker.classList.toggle('headshot',result.head);
    const label=result.head?'В голову':'';
    text(marker.querySelector('span'),label+(result.count>1?' ×'+result.count:''));
    text(marker.querySelector('b'),'+'+result.points);
  }
  drawConfirmation(g){
    if(!this.confirmation)return;
    const {time,duration}=this.confirmation,age=g.time-time,marker=$('elimination');
    if(!g.kills||g.player.hp<=0||age<0||age>=duration){
      marker.hidden=true;
      this.confirmation=null;
      return;
    }
    marker.hidden=false;
    marker.style.opacity=Math.min(1,(duration-age)/.23);
    if(!this.minimal.matches)marker.style.scale=String(1+.12*Math.sin(Math.min(1,age/.2)*Math.PI));
  }
  record(time,id,head,amount,action=''){
    if(amount>0)this.confirmKill(time,head,amount);
    const row=document.createElement('div'),target=document.createElement('span');
    const robot='Робот '+String(id).padStart(2,'0');
    row.className=amount>0?'outgoing':'incoming';
    target.textContent=amount>0?'Вы → '+robot:robot+' → Вы';
    row.append(target);
    if(head||action){
      const label=document.createElement('strong');
      label.textContent=action||'В голову';row.append(label);
    }
    const value=document.createElement('b');
    value.textContent=(amount>0?'+':'−')+Math.abs(amount);
    row.append(value);
    row.dataset.until=time+5;
    const feed=$('feed');
    if(feed.childElementCount===4)feed.firstChild.remove();
    feed.append(row);
  }
  aimHint(spec){
    const hint=spec.sample==='sidearm'?'Без приближения':'Не используется';
    text($('aim-hint'),spec.zoom==null?hint:'Прицел по клику');
  }
  notice(str){text($('notice'),str)}
  mode(g){
    const paused=g.mode==='pause',start=g.mode==='menu',running=g.mode==='playing';
    document.body.dataset.mode=g.mode;
    if(!running)this.showKeys(paused);
    if(!g.deaths){
      g.canvas.style.opacity='';
      $('hud').style.opacity='';
    }
    $('finish').hidden=!paused;
    $('menu').hidden=running;$('hud').hidden=!running;
    this.ranking.show(g.mode);
    this.notice('');
    if(running){
      if(!g.time){
        this.lastSlot=this.lastScore=this.lastAmmo=undefined;
        this.ammoPulse=this.scorePulse=-1;
        $('score').style.transform=$('ammo').firstElementChild.style.transform='';
      }
      this.render(g);return;
    }
    this.aimHint(paused?g.weapon.spec:g.weapon.slots[g.weapon.primary].spec);
    document.querySelector('.title').toggleAttribute('hidden',!start);
    document.querySelector('h1').setAttribute('aria-label',start?this.gameTitle:paused?'Пауза':'Игра окончена');
    $('state').hidden=start;
    text($('state'),paused?'Пауза':'Игра окончена');
    const lives=CFG.lives-g.deaths;
    $('subtitle').hidden=g.mode==='over';
    $('round-result').hidden=g.mode!=='over';
    if(g.mode==='over'){
      text($('result-kills'),g.kills);
      text($('result-heads'),g.headshots);
      text($('result-score'),g.score);
    }else{
      text($('subtitle'),start?this.briefing:'Убито '+g.kills+' / Счёт '+g.score+' / Жизни '+lives);
    }
    const title=start?'Начать игру':paused?'Продолжить':'Ещё раз';
    text($('start').querySelector('span'),title);
    icon($('start'),start||paused?'play':'again',title);
    if(g.mode==='over'&&g.storageFailed)this.notice('Рекорд доступен только до закрытия страницы.');
    if(!start){document.activeElement?.blur();$('menu').scrollTop=0}
  }
  showDamage(player,time){
    if(!player.incoming.length&&this.damageRing.hidden)return;
    let active=false;
    for(let i=0;i<this.damageArcs.length;i++){
      const arc=this.damageArcs[i],hit=player.incoming[i];
      const age=hit?time-hit.time:Infinity;
      if(age>=1){
        arc.style.display='none';
        continue;
      }
      active=true;
      arc.style.display='';
      arc.style.opacity=player.damageOpacity(hit,time);
      const angle=hit.bearing+player.camera.rotation.y;
      arc.setAttribute('transform','rotate('+(angle*180/Math.PI)+')');
    }
    this.damageRing.hidden=!active;
    if(!active)player.incoming.length=0;
  }
  render(g){
    this.drawConfirmation(g);
    const {player:p,weapon:w}=g;
    const feed=$('feed');
    while(feed.firstChild&&Number(feed.firstChild.dataset.until)<=g.time)feed.firstChild.remove();
    text($('kills'),g.kills);text($('lives'),CFG.lives-g.deaths);text($('score'),g.score);
    text($('health').querySelector('b'),p.hp);
    const meter=$('health').querySelector('meter');
    if(meter.value!==p.hp)meter.value=p.hp;
    $('health').style.color=p.hp<=30?'#ff8b79':'';
    const final=g.deaths>=CFG.lives;
    if(final){
      // Drive the fade from game time so pausing also freezes the last fall.
      const t=Math.min(1,g.revive/(CFG.finalHold+.25));
      const visible=t*t*(3-2*t);
      g.canvas.style.opacity=.32+.68*visible;
      $('hud').style.opacity=visible;
    }
    const landed=!final&&g.revive>0&&g.revive<=.3;
    $('revive').hidden=!landed;
    if(landed){
      text($('revive'),'Возрождение');
      $('revive').style.opacity=Math.min(1,(.3-g.revive)*10);
    }
    $('shield').hidden=!g.shield;
    if(g.shield)text($('shield'),'Защита '+g.shield.toFixed(1)+' с');
    this.showDamage(p,g.time);
    $('hit').hidden=w.hit<=0||p.hp<=0;
    const scoped=!!w.spec.scope&&p.zoom>.72;
    const cross=$('cross');
    cross.classList.toggle('reflex',!!w.spec.reflex&&p.zoom>=.9&&!w.drawTime);
    $('scope').hidden=!scoped;cross.hidden=scoped||!!g.revive||!!w.spec.syringe||w.inspection.weight>.15;
    // Project the same cone used by the shot, including changes in FOV while zooming.
    const cone=w.spread(p)*g.view.camera.projectionMatrix.elements[5]*50;
    const radius=w.spec.pellets?cone:0;
    const gap=Math.round(cone*50)/50;
    if(gap!==this.crossGap){
      this.crossGap=gap;
      cross.style.setProperty('--gap',gap+'vh');
    }
    if(radius!==this.crossRadius){
      this.crossRadius=radius;
      cross.classList.toggle('shotgun',radius>0);
      cross.style.setProperty('--radius',radius?radius+'vh':'');
      this.damageRing.style.setProperty('--clearance',radius?(radius*2.7+2)+'vh':'');
    }
    $('stance').hidden=p.crouch<.66;
    const slot=w.number;
    if(!this.minimal.matches&&!g.revive&&g.time>0){
      if(this.lastScore!=null&&g.score>this.lastScore)this.scorePulse=g.time;
      if(slot===this.lastSlot&&w.ammo!==this.lastAmmo&&w.spec.reload)this.ammoPulse=g.time;
      const pulse=(el,start,power)=>{
        const t=(g.time-start)/.21;
        if(t>=0&&t<1)el.style.transform='scale('+(1+power*Math.sin(t*Math.PI)*(1-t))+')';
        else if(el.style.transform)el.style.transform='';
      };
      pulse($('ammo').firstElementChild,this.ammoPulse,-.137);
      pulse($('score'),this.scorePulse,.288);
    }
    this.lastScore=g.score;this.lastAmmo=w.ammo;
    $('ammo').hidden=!w.spec.reload;
    this.lastSlot=slot;
    this.equipment.render(w,!!g.revive);
    text($('ammo').querySelector('span'),'/ '+w.spec.mag);
    text($('ammo').querySelector('b'),w.ammo);
    $('ammo').style.color=w.ammo<=Math.ceil(w.spec.mag*.15)?'#ffca43':'';
    let prompt='';
    if(w.reload)prompt='Перезарядка  '+w.reload.toFixed(1)+' с';
    else if(!w.ammo&&!w.spec.reload&&!w.injection)prompt=(w.spec.syringe?'Шприц':'Заряд')+' через '+(Math.ceil(w.cool*10)/10).toFixed(1)+' с';
    else if(w.healNotice>0&&!w.injection)prompt='+'+w.healed+' HP';
    else if(scoped&&w.spec.sample==='precision'&&p.hold<.1&&!p.exhausted&&p.velocity.length()<.65)
      prompt='Shift  ·  Задержать дыхание';
    else if(w.spec.syringe&&!w.injection&&!w.drawTime){
      const gain=Math.min(CFG.hp-p.hp,Math.round(CFG.hp*w.spec.heal));
      prompt=gain>0?'ЛКМ  ·  Лечение +'+gain+' HP':'Здоровье полное';
    }
    text($('prompt'),g.revive?'':prompt);
    if(this.showFPS){
      $('fps').hidden=!g.fps;
      if(g.fps)text($('fps'),g.fps+' FPS');
    }
  }
}
