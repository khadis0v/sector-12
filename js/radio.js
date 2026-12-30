// One local audio sprite. Each pair is [call start, length, reply start, length]
// in seconds. Leave a gap between speakers and skip obsolete replies.
const clips={
  pincer:[.16,1.758,2.168,1.45],
  exit:[3.868,1.471,5.59,1.532],
  rush:[7.372,1.859,9.481,1.722],
  cover:[11.454,1.492,13.196,1.698],
  lost:[15.144,1.584,16.978,1.746],
  noise:[18.975,1.26,20.485,1.652],
  around:[22.387,1.492,24.129,1.822],
  attack:[26.201,1.725,28.175,1.632],
  flank:[30.057,1.969,32.276,1.862],
  leather:[34.388,1.941,36.579,3.212],
  humans:[40.041,1.912,42.203,3.072],
  skynet:[45.524,2.913,48.687,3.028],
  difficulty:[51.965,2.93,55.145,2.582],
  lives:[57.977,1.819,60.046,2.779],
  extinct:[63.075,2.279,65.604,2.551],
  plan:[68.405,1.634,70.289,2.635],
  miss:[73.174,2.24,75.665,2.47]
};
const jokes=['leather','humans','skynet','difficulty','extinct','plan','miss'];
const sides=['pincer','around','flank'];
const ready=b=>b.hp>0&&b.ghost<=0&&b.root.visible;
const noisy=b=>b.tracking||b.underFire>0||b.alert?.age<1.6;
const distance=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z);

export class Radio{
  constructor(){
    this.joke=this.side=this.calls=0;
    this.reset();
  }
  reset(){
    this.close();
    this.wait=0;this.quiet=0;this.nextJoke=.65;
    this.check=0;this.last=null;
  }
  close(){
    this.stop?.();
    this.stop=this.channel=null;
  }
  speak(sound,exchange,reply){
    const row=clips[exchange.key],i=reply?2:0;
    this.stop=sound.playClip(sound.samples.radio,.88,1,row[i],row[i+1]);
    if(!this.stop)return false;
    exchange.end=sound.ctx.currentTime+row[i+1]+.2;
    exchange.reply=reply;
    return true;
  }
  tick(dt,bots,g){
    const {sound}=g;
    if(!sound.enabled||!g.player.hp||!sound.samples?.radio||sound.ctx?.state!=='running'){
      if(this.channel)this.close();
      return;
    }
    this.wait-=dt;
    const busy=bots.some(noisy);
    this.quiet=busy?0:this.quiet+dt;
    const current=this.channel;
    if(current){
      // Contact cancels the next joke, never half a spoken word.
      if(current.joke&&busy)current.interrupted=true;
      if(!ready(current.reply?current.second:current.first)){
        this.close();
        this.wait=.35;
      }else if(sound.ctx.currentTime>=current.end){
        const {key,first,second}=current;
        const valid=current.joke?!current.interrupted:
          key==='lost'?!bots.some(b=>b.tracking):
          key==='noise'?second.alert:second.tracking||second.alert;
        if(!current.reply&&valid&&ready(first)&&ready(second)&&this.speak(sound,current,true))return;
        this.close();
      }
      return;
    }
    this.check-=dt;
    if(this.wait>0||this.check>0)return;
    this.check=.13;
    const group=bots.filter(ready);
    if(group.length<2)return;
    const contact=group.filter(b=>b.contactTime>.18);
    let first,second,key,joke=false;
    if(contact.length){
      const push=contact.find(b=>b.reloadSeen>.19&&b.plan?.kind==='press');
      const hurt=group.find(b=>b.underFire>0);
      const flanker=contact.find(b=>b.plan?.kind==='flank');
      if(push&&contact.length>1){
        key='rush';second=push;
      }else if(hurt&&contact.some(b=>b!==hurt)){
        key='cover';first=hurt;
      }else if(flanker&&contact.length>1){
        key=sides[this.side++%sides.length];second=flanker;
      }else{
        key=this.last==='attack'?'exit':'attack';
      }
      first??=contact.find(b=>b!==second);
      second??=contact.find(b=>b!==first)??group.find(b=>b!==first&&b.alert);
    }else if(!group.some(b=>b.tracking)){
      const heard=group.filter(b=>b.alert?.age<1.25);
      const lost=group.find(b=>b.memory>1.3&&!b.plan);
      if(heard.length>1&&this.last!=='noise'){
        [first,second]=heard;key='noise';
      }else if(lost&&this.last!=='lost'){
        first=lost;key='lost';
        second=group.find(b=>b!==lost&&(b.alert||b.memory>0));
      }else if(this.quiet>=this.nextJoke){
        first=group[this.calls%group.length];
        second=group.filter(b=>b!==first).sort((a,b)=>distance(first,a)-distance(first,b))[0];
        joke=true;
        key=g.deaths===1&&this.nextJoke<1?'lives':jokes[this.joke++%jokes.length];
      }
    }
    if(!first||!second||first===second)return;
    const exchange={first,second,key,joke};
    if(!this.speak(sound,exchange,false))return;
    this.calls++;this.last=key;this.channel=exchange;
    this.nextJoke=joke?this.quiet+14+this.calls%5:6;
    this.wait=joke?0:6.4+this.calls%3;
  }
}
