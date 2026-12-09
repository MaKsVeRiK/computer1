'use strict';
// Longitudinal physics is independent of UI, bots, track progress, and rendering.
const VEHICLE_PHYSICS={
  stepSpeed(speed,{throttle,brake,boost,performance:p,offroad=false},dt){
    speed=Math.max(0,speed);const mass=Math.sqrt(p.mass),limit=p.speed*(boost?p.nitro:1)*(offroad?.49:1);
    // S is always a brake. It has priority over W and cannot engage reverse.
    if(brake)return Math.max(0,speed-(46/mass+speed*.16)*dt);
    let force;
    if(throttle)force=p.accel*(boost?1.55:1)*(1-(speed/limit)**2)-.65-speed*.025;
    else force=-(7.5+speed*.42)/mass;
    if(offroad)force-=speed*.22;
    if(speed>limit)force-=(speed-limit)*1.7;
    const next=Math.max(0,Math.min(p.speed*p.nitro*1.02,speed+force*dt));
    return !throttle&&next<.08?0:next;
  }
};
