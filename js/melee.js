import {CFG,clamp} from './config.js';
import {clear} from './physics.js';

// Feet are used here so even waist-high cover stops the swing.
export function withinReach(bot,player,dist,walls){
  return dist<=CFG.punchRange && Math.abs(player.feet.y-bot.pos.y)<.68 &&
    clear(walls,bot.pos,player.feet,.08);
}

export function endPunch(bot){
  bot.melee=null;
  bot.arm.rotation.set(0,0,0,'YXZ');
  bot.arm.position.set(.358,1.636,.006);
  bot.body.rotation.y=0;
  bot.head.position.z=.022;
}

// Keep the initial facing through contact. Strafing past the arm can dodge a blow.
export function punch(bot,g,dt,dist,visible,walls){
  const {player}=g;
  if(g.shield>0||g.revive||!player.hp||bot.ghost>0||!bot.root.visible){
    if(bot.melee!=null)endPunch(bot);
    return false;
  }
  if(bot.melee==null){
    if(!visible||!withinReach(bot,player,dist,walls))return false;
    // Let the feet catch up before locking the direction of a swing.
    const yaw=bot.root.rotation.y;
    const forward=(player.feet.x-bot.pos.x)*Math.sin(yaw)+(player.feet.z-bot.pos.z)*Math.cos(yaw);
    if(forward<dist*.96)return false;
    bot.startTwist=bot.body.rotation.y;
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
      const damage=player.hp;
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

// Swing around the free shoulder, twisting the torso about the waist.
// The movement and damage share the same contact time.
export function posePunch(bot){
  const t=bot.melee,hit=CFG.punchWindup;
  const raised=ease(t/(hit-.22));
  const strike=ease((t-hit+.17)/.17);
  const follow=ease((t-hit)/.12);
  const weight=1-ease((t-hit-.12)/(CFG.punchRecovery-.12));
  const wind=raised*(1-strike)*weight;
  const drive=strike*weight;
  const twist=bot.startTwist*(1-raised)+.22*wind-.62*drive;
  const lean=(.26+.2*bot.crouchAim)*drive;
  const {arm,body,head}=bot;
  body.rotation.y=twist;
  body.rotation.x+=lean;
  body.position.z-=.94*Math.sin(lean);
  arm.position.x=.358*Math.cos(twist);
  arm.position.y-=(1-Math.cos(lean))*.7;
  arm.position.z=.006-.358*Math.sin(twist)+.696*Math.sin(lean);
  arm.rotation.x=arm.rotation.x*(1-wind-drive)-2.48*wind
    +(-1.51+.65*bot.crouchAim+.41*follow)*drive;
  arm.rotation.y=bot.startTwist*(1-raised)+.54*wind-(.5+.2*follow)*drive;
  head.position.z=.022+Math.sin(lean);
}
