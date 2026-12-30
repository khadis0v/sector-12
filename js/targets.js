// The three-target development range is available to the isolated browser test.
import * as T from 'three';
import {group,box,cyl,bake} from './mesh.js';
import {rayBox} from './physics.js';
export class Range{
  constructor(scene){
    this.list=[];
    for(const x of [-4,0,4]){
      const root=group(scene,x,0,5),mat=new T.MeshBasicMaterial({color:0xff6327});
      box(root,0x313e4a,0,.65,0,.1,1.3,.1);
      cyl(root,mat,0,1.59,0,.55,.09,Math.PI/2,0,0,32);
      cyl(root,0xf5ebce,0,1.59,.05,.33,.02,Math.PI/2,0,0,32);
      cyl(root,mat,0,1.59,.074,.17,.04,Math.PI/2,0,0,32);
      this.list.push({root:bake(root),mat,x,down:0});
    }
  }
  closest(p,d,limit){
    let result=null;
    for(const bot of this.list){
      const t=rayBox(p,d,bot.x-.55,bot.x+.55,4.95,5.095,2.14,1.04);
      if(!bot.down&&t<limit&&Math.hypot(p.x+t*d.x-bot.x,p.y+t*d.y-1.59)<.55){
        result={bot,dist:t};limit=t;
      }
    }
    return result;
  }
  damage(bot){bot.down=3;bot.mat.color.set(0xffffff)}
  tick(dt){
    for(const t of this.list){
      t.down=Math.max(0,t.down-dt);
      t.root.rotation.x=-Math.PI*.5*Math.min(1,(3-t.down)*5,t.down*5);
      if(t.down<2.87)t.mat.color.set(0xff6327);
    }
  }
  reset(){for(const t of this.list)t.down=0;this.tick(0)}
}
