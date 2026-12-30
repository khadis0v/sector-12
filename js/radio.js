import {clear} from './physics.js';

const jokes=['leather','humans','skynet','difficulty','extinct','plan','miss'];
const openings=['warning','warning-turn','warning-archive'];
const openingKey='anthropic2033.intro';
const intercom={level:.84,hz:4900,pan:0};
const sides=['pincer','around','flank'];
const commands=[...sides,'exit','rush','cover','lost','noise','attack'];
const wins=['skin','fools','scrap','failed','iron','over','deleted','bot','target','reboot'].map(k=>'win-'+k);
const ready=b=>b?.hp>0&&b.ghost<=0&&b.root.visible&&!b.stun;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Decode separate utterances in a small queue. A missing file can't silence
// the rest of the squad or prevent the player from starting the game.
export function loadSpeech(ctx,buffers){
  const pairs=[...jokes,...commands,'lives'];
  const queue=[...openings,...wins,...pairs,...pairs.map(k=>k+'-reply')];
  async function load(){
    while(queue.length){
      const key=queue.shift();
      try{
        const res=await fetch(new URL('../audio/radio/'+key+'.mp3?v=2033c',import.meta.url));
        if(res.ok)buffers[key]=await ctx.decodeAudioData(await res.arrayBuffer());
      }catch{ /* Missing or unsupported clip. */ }
    }
  }
  return Promise.all(Array.from({length:4},load));
}

export function acoustics(player,bot){
  const eye=player.camera.position,src=bot.source;
  const dx=src.x-eye.x,dz=src.z-eye.z,range=Math.hypot(dx,dz,src.y-eye.y);
  const yaw=player.camera.rotation.y;
  const right=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  const open=clear(player.walls,eye,src);
  // Keep the consonants audible at the far end of the hangar. Cover still
  // darkens a voice, but no longer applies a second steep distance falloff.
  const proximity=1/Math.hypot(1,range/14);
  return {
    level:(open?1.02:.78)*(.16+.84*proximity),
    hz:open?2350+4800*proximity:1620+1670*proximity,
    pan:.92*right/Math.max(.5,Math.hypot(dx,dz))
  };
}

export class Radio{
  constructor(random=Math.random){
    this.random=random;
    this.unused=new Map();
    this.played=[];
    try{
      const saved=JSON.parse(localStorage.getItem(openingKey));
      if(Array.isArray(saved))this.played=[...new Set(saved.filter(k=>openings.includes(k)))];
    }catch{}
    this.lines=[];this.replies=[];
    this.reset();
  }
  reset(opening=false){
    this.close();
    this.opening=opening?this.nextOpening(openings):null;
    this.age=0;this.nextOrder=0;this.nextJoke=1.6+this.random()*2.6;
    this.check=0;this.dead=false;
  }
  pick(items){return items[Math.floor(this.random()*items.length)]}
  nextOpening(pool){
    const fresh=pool.filter(k=>!this.played.includes(k));
    const other=pool.filter(k=>k!==this.played.at(-1));
    return this.pick(fresh.length?fresh:other.length?other:pool);
  }
  announce(g){
    const {sound}=g;
    // Let the chosen take load first. Fall back only if it's unavailable.
    if(this.age<.3||(!sound.speech[this.opening]&&this.age<3))return true;
    const key=sound.speech[this.opening]?this.opening:this.nextOpening(openings.filter(k=>sound.speech[k]));
    this.opening=null;
    if(!key)return false;
    const voice=sound.speak(key,intercom,0,3);
    if(!voice)return false;
    if(this.played.includes(key))this.played.length=0;
    this.played.push(key);
    try{localStorage.setItem(openingKey,JSON.stringify(this.played))}catch{}
    this.lines.push({key,kind:'opening',voice});
    this.openAt=voice.end+.25;
    this.nextJoke+=this.openAt-sound.ctx.currentTime;
    return true;
  }
  // The shuffled decks survive respawns. Avoid repeating across deck boundaries.
  draw(pool){
    let deck=this.unused.get(pool);
    if(!deck){
      deck={bag:[]};
      this.unused.set(pool,deck);
    }
    const bag=deck.bag;
    if(!bag.length)bag.push(...pool);
    const key=this.pick(bag.length>1?bag.filter(k=>k!==deck.last):bag);
    bag.splice(bag.indexOf(key),1);
    deck.last=key;
    return key;
  }
  close(){
    for(const line of this.lines)line.voice.stop();
    this.lines.length=this.replies.length=0;
    this.victor=null;this.openAt=0;this.nextUpdate=0;
  }
  update(dt,player){
    this.nextUpdate-=dt;
    for(let i=this.lines.length-1;i>=0;i--){
      const line=this.lines[i];
      if(line.kind!=='opening'&&!ready(line.speaker)){
        line.voice.stop();this.lines.splice(i,1);
      }
    }
    if(this.nextUpdate>0)return;
    for(const [i,line] of this.lines.entries()){
      if(line.kind==='opening')continue;
      const position=acoustics(player,line.speaker);
      // A small dip in the older voice leaves room for an interruption.
      if(this.lines.length===2&&i===0)position.level*=.82;
      line.voice.update(position);
    }
    this.nextUpdate=1/30;
  }
  play(g,speaker,key,kind){
    const delay=kind==='victory'?.12:0;
    const voice=g.sound.speak(key,acoustics(g.player,speaker),delay,speaker.id);
    if(!voice)return;
    const line={speaker,key,kind,voice};
    this.lines.push(line);
    this.nextUpdate=0;
    this.openAt=g.sound.ctx.currentTime+.68+this.random()*.32;
    return line;
  }
  victory(bots,g){
    this.close();this.dead=true;
    const {player,sound}=g;
    const first=ready(player.killer)?player.killer:bots.filter(ready).sort((a,b)=>
      distance(a.pos,player.feet)-distance(b.pos,player.feet))[0];
    if(!first)return;
    let key=this.draw(wins);
    if(!sound.speech[key])key=wins.find(k=>sound.speech[k]);
    if(key)this.victor=this.play(g,first,key,'victory');
  }
  // An answer may enter before the end of the first clip. Wait to actually
  // start it until its turn, so death, muting and a changing fight are respected.
  start(g,first,second,key,kind){
    const line=this.play(g,first,key,kind);
    if(!line)return false;
    const now=g.sound.ctx.currentTime;
    if(second){
      // Only urgent calls overlap. The answer to a joke needs the setup.
      const interrupt=kind==='order'&&this.random()<.48;
      const at=interrupt?now+.82+this.random()*.4:line.voice.end+.08+this.random()*.45;
      this.replies.push({first,second,key,kind,at});
    }
    return true;
  }
  order(g,group){
    const contact=group.filter(b=>b.contactTime>.18);
    let first,second,key;
    if(contact.length){
      const push=contact.find(b=>b.reloadSeen>.19&&b.plan?.kind==='press');
      const hurt=group.find(b=>b.underFire>0);
      const flanker=contact.find(b=>b.plan?.kind==='flank');
      if(push&&contact.length>1){
        key='rush';second=push;
      }else if(hurt&&contact.some(b=>b!==hurt)){
        key='cover';first=hurt;
      }else if(flanker&&contact.length>1){
        key=this.draw(sides);second=flanker;
      }else{
        key=this.lastOrder==='attack'?'exit':'attack';
      }
      first??=this.pick(contact.filter(b=>b!==second));
      second??=this.pick(contact.filter(b=>b!==first))??group.find(b=>b!==first&&b.alert);
    }else if(!group.some(b=>b.tracking)){
      const heard=group.filter(b=>b.alert?.age<1.25);
      const lost=group.find(b=>b.memory>1.3&&!b.plan);
      if(heard.length>1&&this.lastOrder!=='noise'){
        [first,second]=heard;key='noise';
      }else if(lost&&this.lastOrder!=='lost'){
        first=lost;key='lost';
        second=group.find(b=>b!==lost&&(b.alert||b.memory>0));
      }
    }
    if(!first||!second||first===second||!this.start(g,first,second,key,'order'))return false;
    this.lastOrder=key;
    this.nextOrder=this.age+5.8+this.random()*4.6;
    return true;
  }
  joke(g,group){
    // Give the floor to different robots, even during extended firefights.
    const fresh=group.filter(b=>b!==this.lastJoker);
    const first=this.pick(fresh.length?fresh:group);
    const others=group.filter(b=>b!==first);
    const key=g.deaths&&this.age<6&&this.lastJoke!=='lives'&&this.random()<.28?'lives':this.draw(jokes);
    const solo=['humans','leather','skynet'].includes(key)&&this.random()<.38;
    const second=solo?null:this.pick(others);
    if(!this.start(g,first,second,key,'joke'))return;
    this.lastJoker=first;this.lastJoke=key;
    this.nextJoke=this.age+8+this.random()*6;
  }
  tick(dt,bots,g){
    const {sound,player}=g;
    if(!sound.enabled||sound.ctx?.state!=='running'){
      if(!sound.enabled)this.opening=false;
      if(this.lines.length||this.replies.length)this.close();
      return;
    }
    if(!player.hp){
      if(!this.dead)this.victory(bots,g);
      return;
    }
    this.age+=dt;
    const now=sound.ctx.currentTime;
    // Reserve the first transmission once per match. A slow or missing file
    // must not hold up the rest of the squad indefinitely.
    if(this.opening&&this.announce(g))return;
    for(let i=this.lines.length-1;i>=0;i--){
      if(this.lines[i].voice.end<=now)this.lines.splice(i,1);
    }
    if(this.lines.length)this.update(dt,player);
    this.check-=dt;
    if(this.check>0||this.lines.length===2||now<this.openAt)return;
    this.check=.08;
    for(let i=0;i<this.replies.length;){
      const {first,second,key,kind,at}=this.replies[i];
      if(!ready(first)||!ready(second)){this.replies.splice(i,1);continue}
      if(now<at){i++;continue}
      this.replies.splice(i,1);
      const valid=kind==='joke'||(key==='lost'?!bots.some(b=>b.tracking):
        key==='noise'?second.alert:second.tracking||second.alert);
      if(valid&&this.play(g,second,key+'-reply',kind))return;
    }
    // Reserve both parts of a dialogue, leaving the other robots free to talk.
    const group=bots.filter(b=>ready(b)&&!this.lines.some(l=>l.speaker===b)&&
      !this.replies.some(r=>r.first===b||r.second===b));
    if(!group.length)return;
    if(this.age>=this.nextJoke){
      this.joke(g,group);
    }else if(this.age>=this.nextOrder){
      this.order(g,group);
    }
  }
}
