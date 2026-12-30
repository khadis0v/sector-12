import { fits,clear } from './physics.js';
import {CFG} from './config.js';
export const botRadius=CFG.botRadius;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>({x,y:.1,z});
// Visibility graph of the expanded crate corners. Costs are reused between route queries.
export class Routes{
  constructor(walls){
    this.walls=walls;
    const pad=botRadius+.12;
    this.nodes=[];
    for(const o of walls){
      for(const x of [o.l-pad,o.r+pad])for(const z of [o.b-pad,o.t+pad]){
        if(fits(walls,x,z,pad-.01))this.nodes.push({...point(x,z),edges:[]});
      }
    }
    for(const a of this.nodes)for(const b of this.nodes){
      if(a!==b&&this.walkable(a,b))a.edges.push({node:b,length:dist(a,b)});
    }
  }
  walkable(a,b){return clear(this.walls,a,b,botRadius-.001)}
  rebuild(target){
    // For a player on a crate, lead enemies to the nearest free ground instead.
    const dest=this.destination=point(target.x,target.z);
    const r=botRadius+.02;
    for(const o of this.walls){
      if(dest.x<=o.l-r||dest.x>=o.r+r||dest.z<=o.b-r||dest.z>=o.t+r)continue;
      const candidates=[point(o.l-r,dest.z),point(o.r+r,dest.z),point(dest.x,o.b-r),point(dest.x,o.t+r)];
      const target=candidates.filter(p=>fits(this.walls,p.x,p.z,r)).sort((a,b)=>dist(a,dest)-dist(b,dest))[0];
      if(target)Object.assign(dest,target);
    }
    for(const a of this.nodes){
      a.cost=this.walkable(a,dest)?dist(a,dest):Infinity;
      a.done=false;a.next=dest;
    }
    while(true){
      let best;
      for(const a of this.nodes)if(!a.done && a.cost<(best?.cost??Infinity))best=a;
      if(!best)break;
      best.done=true;
      for(const {node,length} of best.edges){
        if(best.cost+length<node.cost){node.cost=best.cost+length;node.next=best}
      }
    }
  }
  next(pos){
    if(this.walkable(pos,this.destination))return this.destination;
    let cost=Infinity,target;
    for(const a of this.nodes){
      const length=dist(pos,a);
      if(a.cost+length>=cost||!this.walkable(pos,a))continue;
      cost=a.cost+length;
      target=length<.14&&this.walkable(pos,a.next)?a.next:a;
    }
    return target??pos;
  }
}
