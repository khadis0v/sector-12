import {FnInput} from './fn.js';
import {Routes} from './navigation.js';
import {placePlayer} from './spawn.js';
import {Particles} from './particles.js';
import { CFG } from './config.js';
import { createView } from './view.js';
import { Player } from './player.js';
import { Weapon } from './weapon.js';
import {Sound} from './audio.js';
import { Effects } from './effects.js';
import { UI } from './ui.js';
import { Robots } from './robots.js';

const gameplayKeys=['Space','KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','KeyR','KeyQ','KeyF','KeyG'];

class Game{
  constructor(){
    this.canvas=document.getElementById('world');
    this.view=createView(this.canvas);
    this.previousEye=this.view.camera.position.clone();
    this.simulatedEye=this.previousEye.clone();
    this.sound=new Sound();
    this.player=new Player(this.view.camera,this.view.obstacles);
    this.weapon=new Weapon(this.view.materials,this.view.environment,this.view.scene);
    this.effects=new Effects(this.view.scene,this.view.materials,this.view.flash);
    this.fx=new Particles(this.view.scene,this.view.obstacles,this.sound);
    this.enemies=new Robots(this.view,this.weapon.slots);
    this.prepareGraphics();
    this.kills=0;this.headshots=0;this.deaths=0;
    this.mode='menu';this.score=0;this.best=0;this.fps=0;
    try{this.best=Math.max(0,Number(localStorage.getItem(CFG.recordKey))||0)}
    catch{this.storageFailed=true}
    this.ui=new UI(this);
    this.ui.mode(this);
    this.fn=new FnInput(this);
    this.bind();
    this.loop=this.loop.bind(this);
  }
  prepareGraphics(){
    // Trigger shader linking and buffer uploads under the loading poster.
    // Use the real HDR and weapon passes, but only a tiny drawing buffer.
    const {view,weapon,enemies,effects,fx}=this;
    view.renderer.setDrawingBufferSize(64,32,1);
    const [regular,ghost]=enemies.pool;
    regular.root.visible=ghost.root.visible=true;
    enemies.phase(ghost,1);
    const {flare,ray}=effects.flashes[0];
    effects.marks[0].visible=flare.visible=ray.visible=fx.arc.visible=true;
    for(const {mesh,items} of fx.batches){
      mesh.setColorAt(0,items[0].c);
      mesh.count=1;
    }
    weapon.grenade.shell.visible=true;
    view.renderer.shadowMap.needsUpdate=false;
    view.draw();
    for(let i=0;i<weapon.slots.length;i++){
      weapon.select(i);
      weapon.flash=.04;
      weapon.draw(view,this.player);
      // The first pass creates the shadow map. The next one uses it.
      if(weapon.model.userData.warehouseSteel)weapon.draw(view,this.player);
    }
    weapon.reset();effects.reset();fx.reset();enemies.reset();
    view.renderer.shadowMap.needsUpdate=true;
    view.resize(true);this.drawMenu();
  }
  drawMenu(){
    // Keep the 3D scene as a fallback if the panorama hasn't loaded.
    if(!document.querySelector('#poster img').naturalWidth)this.view.menu();
  }
  bind(){
    const playing=()=>this.mode==='playing'&&!this.revive;
    window.addEventListener('keydown',e=>{
      if(e.code==='Escape'){this.pause();return}
      if(!playing())return;
      this.fn.keyboard(e);
      if(/^(Digit|Numpad)[1234]$/.test(e.code)&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
        e.preventDefault();
        if(!e.repeat)this.weapon.equip(Number(e.code.slice(-1)),this);
        return;
      }
      if(!gameplayKeys.includes(e.code)&&(this.player.crouchKey==='Fn'||e.code!==this.player.crouchKey))return;
      const modified=e.metaKey||e.altKey||e.ctrlKey;
      if(!modified||document.fullscreenElement)e.preventDefault();
      if(modified||e.repeat)return;
      if(e.code===(this.player.crouchKey==='KeyF'?'KeyG':'KeyF')){
        this.weapon.inspect(this.player);return;
      }
      if(e.code==='KeyQ'){
        this.weapon.equip(this.weapon.number===1?2:1,this);
        return;
      }
      this.player.keys.add(e.code);
      if(e.code==='Space')this.player.jumpQueued=true;
      if(e.code==='KeyR')this.weapon.startReload(this);
    });
    window.addEventListener('keyup',e=>{this.player.keys.delete(e.code);this.fn.keyboard(e)});
    document.addEventListener('mousemove',e=>{
      if(playing())this.player.look(e.movementX,e.movementY);
    });
    document.addEventListener('mousedown',e=>{
      if(!playing())return;
      if(e.button===0){
        const {ammo,spec,reload,injection}=this.weapon;
        if(injection||(!ammo&&(!spec.reload||reload)))return;
        // A grenade already queued during equip must only leave the hand once.
        if(spec.grenade&&this.player.trigger)return;
        this.player.firing=ammo>0;
        this.player.trigger=!spec.grenade;
      }
      if(e.button===2){
        e.preventDefault();
        if(!this.weapon.reload&&this.weapon.spec.zoom!=null)this.player.aiming=!this.player.aiming;
      }
    });
    document.addEventListener('mouseup',e=>{
      if(e.button!==0)return;
      // Only a matching release throws. Pause, death and switching weapons
      // clear firing, so releasing the button afterwards does nothing.
      const p=this.player;
      if(playing()&&p.hp>0&&p.firing&&this.weapon.spec.grenade)p.trigger=true;
      p.firing=false;
    });
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    document.addEventListener('pointerlockchange',()=>{
      if(document.pointerLockElement===this.canvas){
        if(!this.pending||document.hidden||!document.hasFocus()){document.exitPointerLock();return}
        this.pending=false;this.begin();
      }else this.pause();
    });
    document.addEventListener('pointerlockerror',()=>this.denied());
    document.addEventListener('fullscreenchange',()=>this.syncKeyboard());
    window.addEventListener('pagehide',()=>this.pause());
    window.addEventListener('blur',()=>this.pause());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause()});
    window.addEventListener('resize',()=>{
      this.view.resize(this.mode==='menu');
      if(this.mode==='menu')this.drawMenu();
      else this.draw();
    });
  }
  syncKeyboard(){
    const keyboard=navigator.keyboard;
    if(!keyboard?.lock||!keyboard.unlock)return;
    const active=this.mode==='playing'&&document.fullscreenElement&&
      document.pointerLockElement===this.canvas&&document.hasFocus()&&!document.hidden;
    if(!active){
      if(this.keyboardRequest){
        this.keyboardRequest=null;
        keyboard.unlock();
      }
      return;
    }
    if(this.keyboardRequest)return;
    // Leave Escape and OS modifiers free. Permission denial must not block gameplay.
    const codes=[...gameplayKeys];
    if(this.player.crouchKey!=='Fn')codes.push(this.player.crouchKey);
    const request=this.keyboardRequest={};
    try{
      keyboard.lock(codes).then(()=>{
        if(!this.keyboardRequest)keyboard.unlock();
      }).catch(()=>{
        if(this.keyboardRequest===request)this.keyboardRequest=null;
      });
    }catch{this.keyboardRequest=null}
  }
  request(){
    if(this.pending||this.mode==='playing'||document.hidden||!document.hasFocus())return;
    if(!this.canvas.requestPointerLock){
      this.ui.notice('Для игры откройте страницу в настольном браузере с мышью.');return;
    }
    this.pending=true;this.sound.unlock();
    try{this.canvas.requestPointerLock()?.catch(()=>this.denied())}
    catch{this.denied()}
  }
  denied(){
    if(!this.pending)return;
    this.pending=false;
    this.ui.notice('Браузер не захватил мышь. Нажмите кнопку ещё раз и разрешите управление мышью.');
  }
  begin(){
    if(this.mode==='playing')return;
    if(this.mode!=='pause'){
      this.view.resize();
      this.sound.clear();this.score=0;this.time=0;this.acc=0;
      this.revive=0;this.shield=0;this.deaths=0;this.kills=0;this.headshots=0;
      document.getElementById('feed').replaceChildren();
      this.weapon.reset();this.effects.reset();this.fx.reset();this.view.dust.value=0;
      if(this.mode==='over'){
        this.view.shuffleCargo();
        this.enemies.routes=new Routes(this.view.obstacles);
      }
      placePlayer(this.player,[]);
      this.previousEye.copy(this.view.camera.position);
      this.view.camera.fov=65;this.view.camera.updateProjectionMatrix();
      this.enemies.reset(this);
    }
    this.mode='playing';this.last=0;this.frames=0;this.elapsed=0;this.fps=0;
    if(!this.revive)this.fn.connect();
    this.syncKeyboard();this.ui.mode(this);
    this.frame=requestAnimationFrame(this.loop);
  }
  pause(){
    this.weapon.buffered=false;this.weapon.raiseTime=0;
    this.player.release();this.pending=false;
    if(this.mode==='playing')this.stop('pause');
    else if(this.sound.tail&&(document.hidden||!document.hasFocus()))this.sound.pause();
  }
  stop(mode){
    cancelAnimationFrame(this.frame);this.fn.disconnect();this.mode=mode;this.player.release();
    this.syncKeyboard();
    if(mode==='over'){
      this.saveBest();
      this.ui.ranking.finish(this.score,this.kills);
    }
    if(document.pointerLockElement===this.canvas)document.exitPointerLock();
    const radio=this.enemies.radio;
    this.sound.pause(mode==='over'?radio.victor?.voice.source:null);
    this.ui.mode(this);
  }
  saveBest(){
    this.best=Math.max(this.score,this.best);
    try{localStorage.setItem(CFG.recordKey,String(this.best))}catch{this.storageFailed=true}
  }
  respawn(){
    const previous=this.player.feet.clone();
    const exposed=placePlayer(this.player,this.enemies.list,previous);
    this.previousEye.copy(this.view.camera.position);
    this.weapon.reset();
    this.view.camera.fov=65;this.view.camera.updateProjectionMatrix();
    this.revive=0;this.shield=CFG.protection;this.fn.connect();
    this.enemies.resumeSearch(this,exposed);
  }
  step(dt){
    if(this.mode!=='playing')return;
    this.time+=dt;this.view.dust.value=this.time;
    this.effects.tick(dt);this.fx.tick(dt);
    if(this.revive>0){
      const final=this.deaths>=CFG.lives;
      if(!final)this.weapon.grenade.tick(dt,this);
      this.revive=Math.max(0,this.revive-dt);
      this.enemies.afterKnockout(dt,this.player.killer);
      const impact=this.player.fallView(this.revive-(final?CFG.finalHold:0));
      if(impact)this.sound.play('fall',impact.back?0:impact.sign*.26,impact.level);
      this.enemies.radio.update(dt,this.player);
      if(this.revive<1e-8){
        this.revive=0;
        if(final)this.stop('over');
        else this.respawn();
      }
      return;
    }
    this.shield=Math.max(0,this.shield-dt);
    this.previousEye.copy(this.view.camera.position);
    this.player.tick(dt,this.weapon.reload>0,this.weapon.spec.zoom,this.enemies.list,this.weapon.spec);
    const step=this.player.stepSound;
    if(step){
      this.sound.play(step);
      this.enemies.hearNoise(this.player.camera.position,step);
    }
    this.weapon.tick(dt,this);this.enemies.tick(dt,this);
    if(this.score>this.best)this.saveBest();
    if(this.player.hp<=0){
      this.deaths++;
      this.player.zoom=0;this.weapon.flash=0;this.weapon.cancelReload();
      this.weapon.injection=null;
      const final=this.deaths>=CFG.lives;
      if(final)this.weapon.grenade.reset();
      this.player.startFall(this.deaths);
      this.revive=CFG.respawn+(final?CFG.finalHold:0);
      this.fn.disconnect();this.player.release();
    }
  }
  advance(delta){
    this.acc+=Math.max(0,Math.min(CFG.maxFrame,delta));
    while(this.acc+1e-10>=CFG.step&&this.mode==='playing'){
      this.acc-=CFG.step;this.step(CFG.step);
    }
  }
  loop(now){
    if(this.mode!=='playing')return;
    if(document.hidden||!document.hasFocus()){this.pause();return}
    const delta=this.last?(now-this.last)/1000:0;
    this.last=now;this.elapsed+=delta;if(delta>0)this.frames++;
    if(this.elapsed>=1){this.fps=Math.round(this.frames/this.elapsed);this.frames=0;this.elapsed=0}
    this.advance(delta);
    this.draw(delta);
    if(this.mode==='playing')this.frame=requestAnimationFrame(this.loop);
  }
  draw(delta){
    // Interpolate translation between fixed physics ticks. Mouse rotation
    // stays immediate and the next shot uses the exact simulation position.
    const {camera}=this.view;
    const blend=delta>0&&this.player.hp>0&&this.mode==='playing';
    if(blend){
      this.simulatedEye.copy(camera.position);
      camera.position.lerpVectors(this.previousEye,this.simulatedEye,Math.max(0,this.acc/CFG.step));
    }
    this.fx.upload(camera);
    this.view.quality.blur=this.revive?Math.min(1,Math.max(0,(CFG.respawn+(this.deaths>=CFG.lives?CFG.finalHold:0)-this.revive)*.88)):0;
    this.view.draw(Math.min(delta||0,CFG.maxFrame),!delta);
    if(this.player.hp>0)this.weapon.draw(this.view,this.player);
    if(blend){
      camera.position.copy(this.simulatedEye);
      camera.updateMatrixWorld();
    }
    this.ui.render(this);
  }
}
export const game=new Game();
