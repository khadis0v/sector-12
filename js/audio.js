import {loadSpeech} from './radio.js';
// Separate dry reports, a short stereo room response and independent collision transients.
const rnd=(lo,hi)=>lo+Math.random()*(hi-lo);
const mechanism={'fore-end':.32,lock:.29,shell:.21,'brass-fall':.136,'hull-fall':.105};
export class Sound {
  enabled=true;
  constructor(){
    this.samples={};this.speech={};
    this.sampleData=['rifle','carbine','precision','compact','sidearm','sidearm-reload','pump',
      'precision-reload',...Object.keys(mechanism)].map(name=>({
      name,data:fetch(new URL('../audio/'+name+'.wav',import.meta.url))
        .then(resp=>resp.ok?resp.arrayBuffer():null).catch(()=>null)
    }));
    this.voices=new Set();
  }
  unlock(){
    this.tail=null;
    if(!this.enabled||!window.AudioContext)return;
    try{
      if(!this.ctx){
        const c=this.ctx=new AudioContext({latencyHint:'interactive'});
        this.master=c.createGain();this.master.gain.value=.67;
        const limiter=c.createDynamicsCompressor();
        limiter.threshold.value=-12;limiter.ratio.value=5;limiter.attack.value=.002;limiter.release.value=.15;
        this.master.connect(limiter).connect(c.destination);
        const delay=c.createDelay(.3);delay.delayTime.value=.083;
        const echo=c.createGain();echo.gain.value=.18;
        const damp=c.createBiquadFilter();damp.frequency.value=2650;
        this.master.connect(delay).connect(damp).connect(echo).connect(limiter);
        echo.connect(delay);
        this.noise=c.createBuffer(1,c.sampleRate*.45,c.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        this.speechReady=loadSpeech(c,this.speech);
        for(const {name,data} of this.sampleData){
          data.then(bytes=>bytes?c.decodeAudioData(bytes):null)
            .then(buf=>{this.samples[name]=buf}).catch(()=>{});
        }
      }
      this.ctx.resume().catch(()=>{});
    }catch{this.enabled=false}
  }
  // These stereo clips already contain their attack and decay. The synth envelope
  // would mute the wall reflections and the last two stages of the reload.
  playClip(buffer,level,rate,pan=0){
    if(this.voices.size>=48)return;
    const c=this.ctx,src=c.createBufferSource(),gain=c.createGain();
    src.buffer=buffer;src.playbackRate.value=rate;
    gain.gain.value=level;
    const stereo=pan?c.createStereoPanner():null;
    src.connect(gain);
    if(stereo){stereo.pan.value=pan;gain.connect(stereo).connect(this.master)}
    else gain.connect(this.master);
    this.voices.add(src);
    src.onended=()=>{this.voices.delete(src);src.disconnect();gain.disconnect();stereo?.disconnect()};
    src.start();
    return ()=>{
      if(!this.voices.has(src))return;
      const now=c.currentTime;
      gain.gain.setValueAtTime(level,now);
      gain.gain.linearRampToValueAtTime(0,now+.006);
      src.stop(now+.006);
    };
  }
  // Every line owns its spatial controls. A different robot can answer from
  // the other side of the room without inheriting the caller's gain or pan.
  speak(key,position,delay=0,speakerId=3){
    const c=this.ctx,buffer=this.speech[key];
    if(!this.enabled||c?.state!=='running'||!buffer||this.voices.size>=48)return;
    const source=c.createBufferSource(),filter=c.createBiquadFilter();
    const volume=c.createGain(),stereo=c.createStereoPanner();
    filter.type='lowpass';filter.Q.value=-3;
    source.buffer=buffer;
    // A small, consistent pitch offset per robot helps separate simultaneous lines.
    const rate=1+(speakerId-3)*.024;
    source.playbackRate.value=rate;
    source.connect(filter).connect(volume).connect(stereo).connect(this.master);
    const update=({level,pan,hz},start=false)=>{
      for(const [param,value] of [[volume.gain,level],[stereo.pan,pan],[filter.frequency,hz]]){
        if(start)param.value=value;
        else param.setTargetAtTime(value,c.currentTime,.037);
      }
    };
    update(position,true);
    this.voices.add(source);
    source.onended=()=>{
      this.voices.delete(source);
      source.disconnect();filter.disconnect();volume.disconnect();stereo.disconnect();
      if(this.tail===source)this.pause();
    };
    source.start(c.currentTime+delay);
    return {source,update,end:c.currentTime+delay+buffer.duration/rate,stop:()=>{
      if(!this.voices.has(source))return;
      const t=c.currentTime;
      volume.gain.cancelScheduledValues(t);
      volume.gain.setTargetAtTime(0,t,.004);
      source.stop(t+.022);
    }};
  }
  play(type,pan=0,volume=1,sampleName="rifle"){
    const c=this.ctx;
    if(!this.enabled||!c||c.state!=='running')return;
    if(type==='shot'&&sampleName==='carbine'&&this.samples.carbine){
      // Play the full stereo report, including the action and early reflections.
      // The room bus supplies the quieter, shared warehouse echo.
      return this.playClip(this.samples.carbine,volume*.76,rnd(.977,1.023));
    }
    if(mechanism[type]){
      if(this.samples[type])return this.playClip(this.samples[type],volume*mechanism[type],rnd(.965,1.035),pan);
      type=type.endsWith('-fall')?'brass':'reload';
    }
    if(type==='shot'&&(sampleName==='pump'||sampleName==='precision')&&this.samples[sampleName]){
      const gain=sampleName==='pump'?.47:.79;
      return this.playClip(this.samples[sampleName],volume*gain,rnd(.984,1.016));
    }
    if(type==='reload'&&sampleName==='precision'&&this.samples['precision-reload']){
      return this.playClip(this.samples['precision-reload'],volume*.32,1);
    }
    if(sampleName==='sidearm'){
      const clip=this.samples[type==='reload'?'sidearm-reload':'sidearm'];
      // Match the single-shot loudness between the carbine and the scoped rifle.
      if(clip&&type==='shot')return this.playClip(clip,volume*.23,rnd(.988,1.012));
      if(clip&&type==='reload')return this.playClip(clip,volume*.52,1);
    }
    const time=c.currentTime;
    const layer=(buffer,hz,endHz,level,life,delay=0,filter='lowpass',q=.75,stereo=pan)=>{
      if(this.voices.size>=48)return;
      const n=c.createBufferSource(),f=c.createBiquadFilter(),v=c.createGain(),p=c.createStereoPanner();
      const start=time+delay;
      n.buffer=buffer;n.playbackRate.value=rnd(.975,1.025)*(type==='bot'?.88:1);
      f.type=filter;f.Q.value=q;
      f.frequency.setValueAtTime(hz,start);f.frequency.exponentialRampToValueAtTime(endHz,start+life);
      v.gain.setValueAtTime(volume*level,start);
      v.gain.exponentialRampToValueAtTime(.0001,start+life);
      p.pan.value=stereo;
      if(type==='bot'&&filter==='bandpass')p.pan.linearRampToValueAtTime(-stereo,start+life*.84);
      n.connect(f).connect(v).connect(p).connect(this.master);
      this.voices.add(n);n.onended=()=>{this.voices.delete(n);n.disconnect();f.disconnect();v.disconnect();p.disconnect()};
      n.start(start);n.stop(start+life);
    };
    if(type==='shot'||type==='bot'){
      const clip=this.samples[sampleName]||this.samples.rifle;
      const level=type==='bot'&&sampleName==='sidearm'?.27:1.28;
      if(clip)layer(clip,type==='shot'?16400:7100,4850,level,clip.duration);
      const heavy=sampleName==='precision'||sampleName==='pump';
      layer(this.noise,heavy?500:810,89,clip?(heavy?.72:.32):.94,heavy?.36:.18);
      layer(this.noise,6320,510,clip?.12:.31,.06);
      if(type==='bot')layer(this.noise,5230,432,.15,.152,.013,'bandpass',6,pan||.46);
      else layer(this.noise,4200,1650,.066,.06,.062,'bandpass',3);
      return;
    }
    if(['step','sprint','land','sneak','slide','boot','mag'].includes(type)){
      const robot=type==='boot',hard=type==='land',skid=type==='slide',mag=type==='mag';
      const weight=type==='sneak'?.19:hard?1.7:type==='sprint'?1.1:.76;
      const pitch=rnd(.89,1.12);
      if(!mag)layer(this.noise,(robot?255:180)*pitch,65,weight,hard?.29:.16,0,'lowpass',1.45);
      layer(this.noise,(robot||mag?4100:1330)*pitch,skid?370:810,mag?.38:weight*.11,
        skid?.32:.095,.009,'bandpass',robot?3.7:1.1);
      if(robot||mag)layer(this.noise,mag?1850:980,495,.18,.12,mag?.12:.03,'bandpass',6);
      return;
    }
    if(type==='empty'){
      // Sharp trigger snap followed by the lower, metallic stop.
      layer(this.noise,6200,2200,.47,.026);
      layer(this.noise,2650,1370,.66,.052,.008,'bandpass',4);
      layer(this.noise,1050,530,.73,.078,.01,'bandpass',2.4);
      return;
    }
    if(type==='fall'){
      // Body weight, clothing against the floor, then the equipment settling.
      layer(this.noise,198,70,3.8,.45,0,'lowpass',1.8);
      layer(this.noise,105,55,5.6,.45,.012,'bandpass',1.8,0);
      layer(this.noise,960,230,.38,.28,.009);
      layer(this.noise,1900,520,.19,.4,.03,'bandpass',.8);
      layer(this.noise,320,84,2.1,.38,.082,'lowpass',1.2);
      layer(this.noise,3100,1200,.23,.085,.097,'bandpass',3);
      layer(this.noise,745,300,.49,.35,.152);
      layer(this.noise,1850,440,.19,.31,.173,'bandpass',1.2);
      layer(this.noise,1400,270,.14,.4,.246,'bandpass',.8);
      return;
    }
    if(type==='uncap'){
      layer(this.noise,6400,2700,.19,.021);
      layer(this.noise,1850,640,.38,.058,.009,'bandpass',3);
      return;
    }
    if(type==='inject'){
      layer(this.noise,3400,780,.42,.056);
      layer(this.noise,5100,1600,.19,.41,.026,'bandpass',1.8);
      return;
    }
    if(type==='splash'){
      layer(this.noise,930,160,.86,.27);
      layer(this.noise,3800,760,.38,.4,.014,'bandpass',1.2);
      for(let i=0;i<5;i++)layer(this.noise,rnd(700,1600),3400,.26,.09,.028*i,'bandpass',9);
      return;
    }
    if(type==='discharge'){
      for(let i=0;i<6;i++)layer(this.noise,7900,540,.43,.075,i*.042,'bandpass',2.4);
      layer(this.noise,1950,170,.68,.39,.01,'bandpass',4);
      return;
    }
    if(type==='servo'){
      layer(this.noise,640,2780,.72,.39,0,'bandpass',6);
      layer(this.noise,5500,1370,.26,.12,.04);
      layer(this.noise,2260,880,.53,.2,.24,'bandpass',8);
      return;
    }
    if(type==='slam'){
      layer(this.noise,835,78,2.1,.42);
      layer(this.noise,3900,475,.7,.21,0,'bandpass',2);
      layer(this.noise,1830,130,.83,.3,.04);
      return;
    }
    const parameters={
      swing:[440,3600,.32,.21],reload:[4550,1480,.21,.091],impact:[7850,1460,.28,.117],down:[1750,122,.53,.42],
      hurt:[386,90,.39,.2],metal:[8780,2052,.22,.187],wood:[2010,220,.31,.16],
      concrete:[4790,912,.19,.139],brass:[7600,3900,.083,.111]
    };
    const [a,b,gain,len]=parameters[type];
    layer(this.noise,a,b,gain,len);
    if(type==='metal'||type==='brass'||type==='impact'){
      layer(this.noise,a*.72,b*.87,gain*.95,len*1.6,.005,'bandpass',14);
    }
    if(type==='reload')layer(this.noise,2120,532,.16,.135,.11);
  }
  pause(tail=null){
    // Let a late victory line finish across the results transition.
    // An ordinary pause still freezes all audio.
    this.tail=null;
    if(this.enabled&&tail&&this.voices.has(tail)){
      this.tail=tail;
      for(const source of this.voices)if(source!==tail)source.stop();
      return;
    }
    if(!this.enabled||tail)this.clear();
    this.ctx?.suspend().catch(()=>{});
  }
  clear(){this.tail=null;for(const src of this.voices)src.stop();this.voices.clear()}
}
