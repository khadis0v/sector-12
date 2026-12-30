import {CFG,clamp} from './config.js';
import {clear} from './physics.js';

// Feet are used here so even waist-high cover stops the swing.
export function withinReach(bot,player,dist,walls){
  return dist<=CFG.punchRange && Math.abs(player.feet.y-bot.pos.y)<.68 &&
    clear(walls,bot.pos,player.feet,.08);
}

export function endPunch(bot){
  bot.melee=null;
}

// Keep the initial facing through contact. Strafing past the arm can dodge a blow.
export function punch(bot,g,dt,dist,visible,walls){
  const {player}=g;
  if(g.shield>0||g.revive||!player.hp||bot.ghost>0||!bot.root.visible||
     bot.blind>0||bot.stun>0||bot.clawFault>0||bot.reload>0||bot.plan?.kind==='evade'){
    if(bot.melee!=null)endPunch(bot);
    return false;
  }
  if(bot.melee==null){
    if(!visible||bot.duck>.08||!withinReach(bot,player,dist,walls))return false;
    // Let the feet catch up before locking the direction of a swing.
    const yaw=bot.root.rotation.y;
    const forward=(player.feet.x-bot.pos.x)*Math.sin(yaw)+(player.feet.z-bot.pos.z)*Math.cos(yaw);
    if(forward<dist*.96)return false;
    bot.startTwist=bot.body.rotation.y;
    bot.reach=clamp((dist-.85)/.65,0,1);
    bot.turnRate=0;
    bot.melee=0;
    bot.crouchAim=player.crouch;
    bot.pan=Math.sin(Math.atan2(bot.pos.x-player.feet.x,player.feet.z-bot.pos.z)+player.yaw);
    g.sound.play('servo',bot.pan);
  }
  const t=bot.melee, next=t+dt;
  const contact=CFG.punchWindup;
  if(t<contact-.145&&next>=contact-.145)g.sound.play('swing',bot.pan,1.25);
  if(t<contact&&next>=contact){
    const yaw=bot.root.rotation.y;
    const forward=(player.feet.x-bot.pos.x)*Math.sin(yaw)+(player.feet.z-bot.pos.z)*Math.cos(yaw);
    if(visible&&forward>=dist*.74&&withinReach(bot,player,dist,walls)){
      const damage=Math.min(player.hp,CFG.hp*CFG.botDamageScale);
      player.takeDamage(damage,bot,g.time);
      g.sound.play('slam',bot.pan);
      g.ui.record(g.time,bot.id,false,-damage,'Удар рукой');
    }
  }
  if(next>=contact+CFG.punchRecovery){
    endPunch(bot);
    bot.cool=Math.max(bot.cool,.4);
    return false;
  }
  bot.melee=next;
  return true;
}

function ease(t){
  const x=clamp(t,0,1);
  return x*x*(3-2*x);
}

// The hips start the drive, then the shoulder uncoils and the elbow opens
// at contact. Recover the hand first, leaving weight on the leading foot.
export function posePunch(bot,pose){
  const t=bot.melee-CFG.punchWindup,reach=bot.reach;
  const fade=(a,b)=>ease((t-a)/(b-a));
  const weight=fade(-CFG.punchWindup,-.32)*(1-fade(.23,CFG.punchRecovery));
  const load=fade(-CFG.punchWindup,-.24)*(1-fade(-.26,-.04));
  const push=fade(-.27,-.015)*(1-fade(.09,.68));
  const shoulder=fade(-.2,.015)*(1-fade(.075,.52));
  const extend=fade(-.137,.018)*(1-fade(.04,.33));
  const recoil=fade(0,.09)*(1-fade(.09,.4));
  const aim=bot.crouchAim;
  pose.z+=-.082*load+(.098+.26*reach+.212*aim)*push;
  pose.x+=.048*load-.064*push;
  pose.y-=.088*load+(.095+.16*aim)*push;
  pose.pitch+=-.075*load+(.07+.14*reach+.12*aim)*push+.025*recoil;
  pose.roll+=-.09*load+.066*push;
  pose.yaw=bot.startTwist*(1-weight)+.38*load-.227*push-.055*recoil;
  // A close target needs a bent elbow and a lower shoulder. At full
  // reach most of the extra distance comes from straightening the arm.
  pose.armX+=.23*load-(.665+1.084*reach-(.53-.152*reach)*aim)*shoulder;
  pose.armY+=.22*load+.034*shoulder-.1*recoil;
  pose.armZ+=.8*load+.13*weight-.2*shoulder;
  pose.elbow+=-1.35*weight+(1.28*reach+.105+.235*aim)*extend;
  pose.wrist+=-.14*load+.19*extend+.13*recoil;
  pose.grip+=1.38*weight;
  pose.tuck=.6*load+.35*push;
}
