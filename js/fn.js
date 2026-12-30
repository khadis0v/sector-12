// Some Mac keyboards expose Fn only through CoreGraphics. Ordinary static hosting
// still supports browsers that supply the key directly.
export class FnInput {
  constructor(game){
    this.game=game;
    if(['127.0.0.1','localhost'].includes(location.hostname)&&window.EventSource){
      fetch(location.pathname,{method:'HEAD'}).then(response=>{
        this.supported=response.headers.get('X-Sector12-Fn')==='1';
        this.connect();
      }).catch(()=>{});
    }
  }
  active(){
    const g=this.game;
    return g.player.crouchKey==='Fn'&&g.mode==='playing'&&!g.revive&&document.hasFocus()&&document.pointerLockElement===g.canvas;
  }
  keyboard(event){
    if(!this.active())return;
    if(event.key==='Fn'||event.code==='Fn'||event.key==='Globe'){
      event.preventDefault();
      this.direct=event.type==='keydown';
      this.modifier=false;
    }else if(this.native===undefined){
      this.modifier=!!event.getModifierState?.('Fn');
    }
    this.apply();
  }
  apply(){
    const keys=this.game.player.keys;
    if(this.direct||this.modifier||this.native)keys.add('Fn');
    else keys.delete('Fn');
  }
  connect(){
    if(!this.supported||this.stream||!this.active())return;
    const stream=this.stream=new EventSource('/__fn');
    stream.onmessage=event=>{
      if(stream!==this.stream||!this.active())return;
      this.native=event.data==='1';this.modifier=false;this.apply();
    };
    stream.onerror=()=>{
      if(stream===this.stream){this.native=undefined;this.apply()}
    };
  }
  disconnect(){
    this.stream?.close();this.stream=null;
    this.direct=this.modifier=false;this.native=undefined;this.apply();
  }
}
