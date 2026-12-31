// Browser verification helper for the mine traversal model.
// Run in the browser console: import('/tools/mine-traversal.js').then(m => m.validateMineTraversal(window.dranlandia))
export function validateMineTraversal(D) {
  const { w, me: p } = D, m = w.mine, dt = 1 / 60, route = [
    [0,32,20],[39,32,40],[39,36,40],[0,36,40],[0,64,40],[39,64,60],[39,68,60],[0,68,60],
    [0,96,60],[39,96,80],[39,100,80],[0,100,80],[0,92,80],[39,92,80],[39,96,80],[5,96,60],
    [5,92,60],[5,68,60],[39,68,60],[39,64,60],[5,64,40],[0,64,40],[0,36,40],[39,36,40],
    [39,32,40],[5,32,20],[0,32,20],[0,-40,0,true]
  ];
  const saved = { pos:p.pos.clone(),vel:p.vel.clone(),yaw:p.yaw,mode:p.mode,air:p.air,speed:p.speed,act:p.act,ph:p.ph,tilt:p.tilt,
    camYaw:p.cam.yaw,camPitch:p.cam.pitch,camAt:{...p.cam.at},fade:p.mineFade,cooldown:p.mineTransitionCooldown,
    inp:{x:p.inp.x,y:p.inp.y,up:p.inp.up,run:p.inp.run,jump:p.inp.jump} };
  const walk=[]; let time=performance.now()/1000;
  try {
    for (const run of [false,true]) for (const entryU of [-4,0,4]) {
      const [sx,,sz]=m.toWorld(entryU,-40,0); p.pos.set(sx,w.heightAt(sx,sz)+.1,sz); p.vel.set(0,0,0); p.mode='walk'; p.air=0; p.mineTransitionCooldown=0; p.cam.pitch=0;
      p.inp.x=0; p.inp.y=0; p.inp.run=run; p.inp.up=0; p.inp.jump=false;
      let reached=0, failed=null;
      for (const [u,v,depth,out] of route) {
        let ok=false;
        for(let frame=0;frame<3600;frame++,time+=dt) {
          const q=m.toLocal(p.pos.x,p.pos.z,p.pos.y),du=u-q.u,dv=v-q.v,
            dx=du*Math.cos(m.yaw)-dv*Math.sin(m.yaw),dz=-du*Math.sin(m.yaw)-dv*Math.cos(m.yaw),dist=Math.hypot(dx,dz);
          if(out ? q.v < -35 && Math.abs(p.pos.y-w.heightAt(p.pos.x,p.pos.z))<1.6 : dist<.8 && Math.abs(q.depth-depth)<1.2) { ok=true; break; }
          p.cam.yaw=Math.atan2(dx,dz); p.inp.y=1; p.update(dt,time);
        }
        p.inp.y=0;
        if(!ok) { const q=m.toLocal(p.pos.x,p.pos.z,p.pos.y); failed={goal:[u,v,depth],at:[q.u,q.v,q.depth]}; break; }
        reached++; for(let frame=0;frame<24;frame++,time+=dt) p.update(dt,time);
      }
      walk.push({style:run?'run':'walk',portalU:entryU,reached,of:route.length,failed});
    }
    const fly=[];
    const flight=(u,v,depth,startY,yaw,pitch,direction,frames) => {
      const [x,,z]=m.toWorld(u,v,depth); p.pos.set(x,startY,z); p.vel.set(0,0,0); p.mode='fly'; p.air=0; p.mineTransitionCooldown=0;
      p.cam.yaw=yaw; p.cam.pitch=pitch; p.inp.x=0; p.inp.y=direction; p.inp.up=0; p.inp.run=false; p.inp.jump=false;
      for(let i=0;i<frames;i++,time+=dt) p.update(dt,time);
      p.inp.y=0; return m.toLocal(p.pos.x,p.pos.z,p.pos.y);
    };
    const [entryX,,entryZ]=m.toWorld(0,-15,0), inbound=flight(0,-15,0,w.heightAt(entryX,entryZ)+1.3,m.yaw-Math.PI,Math.atan2(20,30),1,100);
    fly.push({direction:'in',u:inbound.u,v:inbound.v,depth:inbound.depth,passed:inbound.v>30&&inbound.depth>17});
    const rampDepth=25*20/30, exit=flight(0,25,rampDepth,m.y-rampDepth+1,m.yaw,-Math.atan2(20,30),1,100);
    fly.push({direction:'out',u:exit.u,v:exit.v,depth:exit.depth,passed:exit.v < -20});
    return {walk,fly,passed:walk.every(x=>!x.failed&&x.reached===x.of)&&fly.every(x=>x.passed)};
  } finally {
    p.pos.copy(saved.pos); p.vel.copy(saved.vel); p.yaw=saved.yaw; p.mode=saved.mode; p.air=saved.air; p.speed=saved.speed; p.act=saved.act; p.ph=saved.ph; p.tilt=saved.tilt;
    p.cam.yaw=saved.camYaw; p.cam.pitch=saved.camPitch; Object.assign(p.cam.at,saved.camAt); p.mineFade=saved.fade; p.mineTransitionCooldown=saved.cooldown;
    Object.assign(p.inp,saved.inp); p.update(0,time);
  }
}
