// You: walking, running, jumping, climbing, swimming, flying, driving; and the camera
import * as THREE from 'three';
import * as w from './world.js';
import { turn, settle, vehicleGround } from './life.js';
import { isSand } from './sand.js';
const { clamp, lerp } = w, V = () => new THREE.Vector3();
const CART_GRAVITY = 16;
// Car handling. Speeds are m/s; grip is how fast (1/s) the tyres kill sideways motion.
const CAR = {
  axle: 1.2,                 // wheels sit this far in front of and behind the centre
  lock: .3,                  // turn per metre driven at full steering, so a 3.3 m turning circle
  corner: 30,                // hardest cornering, m/s2
  grip: 25, sandGrip: 15,    // rolling tyres hold the road
  skid: 2.4, sandSkid: 1.3, fastSandSkid: 1.6, // locked tyres let go
  skidSpeed: 8,              // no drifting below this speed
  droop: .15                 // suspension travel: closer to the ground than this, the wheels still touch
};
const WORLD_RADIUS = 6400;
const BARRIER_MARGIN = 200;
const BARRIER_RADIUS = WORLD_RADIUS - BARRIER_MARGIN;
export function makePlayer(crowd, cam, vehicles, life, mineCarts = []) {
  const p = { pos: V(), vel: V(), yaw: 0, mode: 'walk', act: 'idle', ph: 0, air: 0, ride: null, near: null, speed: 0, tilt: 0 }, c = { yaw: 0, pitch: .22, dist: 5.6, d: 5.6, at: V(), first: false }, inp = { x: 0, y: 0, up: 0, run: false, jump: false }; p.cam = c; p.inp = inp;
  crowd.look(0, '#f0c4a0', '#2f86c8', '#4a5468', '#4a2f22', 1); const fwd = V(), tmp = V(); let lastDrag = -9, T = 0;
  const groundRotation = new THREE.Quaternion(), airRotation = new THREE.Quaternion(), airAngles = new THREE.Euler(0, 0, 0, 'YXZ');
  let cartAirborne = false, cartVy = 0;
  function sandBlend(v, x, z, y, dt) {
    const ground = w.heightAt(x, z), water = w.waterAt(x, z);
    if (v.submerged || water > -90) { v.onSand = 0; return 0; }
    const target = isSand(x, z) && y - ground < 1.2 ? 1 : 0;
    v.onSand = lerp(v.onSand || 0, target, clamp(dt / .4));
    return v.onSand;
  }
  p.dragged = () => lastDrag = T;
  function dismountCart() {
    const ride = p.mineRide;
    if (!ride) return;
    const exit = ride.motion.exitSide((x, y, z) => w.mine.containsBody(x, y, z));
    if (!exit) return;
    ride.motion.setState({ v: 0 });
    p.pos.copy(exit.position);
    p.mineRide = null;
    p.near = null;
    p.speed = 0;
    p.vel.set(0, 0, 0);
  }
  p.goto = (x, z, yaw) => { dismountCart(); if (p.ride) leave(); p.pos.set(x, Math.max(w.groundAt(x, z), w.waterAt(x, z)) + .1, z); p.vel.set(0, 0, 0); if (yaw !== undefined) { p.yaw = yaw; c.yaw = yaw; } c.at.copy(p.pos); };
  p.fly = v => { dismountCart(); if (p.ride) leave(); p.mode = v ? 'fly' : 'walk'; if (v) { p.vel.set(0, 5, 0); p.pos.y += .5; } else p.vel.set(0, 0, 0); };
  function leave() {
    const v = p.ride, o = v.g.position, s = Math.sin(v.yaw), k = Math.cos(v.yaw);
    if (cartAirborne) settle(v, o.x, o.z, v.yaw, o.y);
    v.exhaust?.forEach(plume => plume.visible = false);
    cartAirborne = false; cartVy = 0;
    p.ride = null; p.mode = 'walk'; p.vel.set(0, 0, 0); v.v = v.slide = v.drift = 0;
    for (const [a, b] of [[1.9, 0], [-1.9, 0], [0, -3], [0, 3], [3.4, 0], [-3.4, 0]]) { const x = o.x + k * a + s * b, z = o.z - s * a + k * b, g = w.groundAt(x, z, o.y + 2.2, 0), wa = w.waterAt(x, z); if (v.type !== 'boat' || g > wa - .6) { p.pos.set(x, Math.max(g, v.type === 'boat' ? wa : g), z); return; } }
    p.pos.copy(o); p.pos.x += k * 2; p.pos.z -= s * 2;
  }
  p.use = () => {
    if (p.mineRide) return dismountCart();
    if (p.near?.motion) {
      if (p.mode !== 'walk' || !p.near.motion.canEnter(p.pos)) return;
      p.mineRide = p.near;
      const motion = p.mineRide.motion;
      motion.setState({ v: motion.getState().s > motion.track.length / 2 ? -4 : 4 });
      p.vel.set(0, 0, 0);
      c.yaw = w.mine.yaw + Math.PI;
      c.pitch = .08;
      return;
    }
    if (p.ride) return leave(); const n = p.near; if (!n) return; if (n.g) { p.vel.set(0, 0, 0); p.ride = n; p.mode = 'ride'; n.v = n.st = n.slide = n.drift = 0; c.yaw = n.yaw; } else return n; };
  p.nearest = () => {
    if (p.ride || p.mineRide) return p.near = null;
    if (p.mode === 'walk') {
      const cart = mineCarts.find(item => item.motion.canEnter(p.pos));
      if (cart) return p.near = cart;
    }
    let b = null, d = p.mode === 'fly' ? 6 : 3.4; for (const r of life.list) if (!r.hidden) { const q = Math.hypot(r.x - p.pos.x, r.z - p.pos.z) + Math.abs(r.y - p.pos.y) * .5 - .5; if (q < d) { d = q; b = r; } } for (const v of vehicles) { const q = Math.hypot(v.g.position.x - p.pos.x, v.g.position.z - p.pos.z) + Math.abs(v.g.position.y - p.pos.y) * .4 - (v.type === 'boat' ? 2.6 : v.type === 'car' ? .8 : 0); if (q < d) { d = q; b = v; } } return p.near = b; };
  function cartInput(v, dt, sand, onGround) {
    const throttle = inp.jump ? 0 : inp.y;
    if (v.fast) {
      if (throttle <= 0) v.hold = 0;
      else if (v.v > 68 * lerp(1, .825, sand) && onGround) v.hold = (v.hold || 0) + dt;
      if (v.hold > 3) v.open = true;
      if (v.v < 40) v.open = false;
    }
    if (onGround) {
      const top = (v.fast ? (v.open ? 139 : 69) : inp.run ? 35.1 : 26) * lerp(1, .825, sand);
      const braking = inp.jump || throttle * v.v < 0;
      if (braking) {
        // Tyres that are sliding sideways brake far less than tyres that roll.
        const brake = lerp((v.fast ? 115 : 38) * lerp(1, .6, sand), lerp(v.fast ? 20 : 9, v.fast ? 13 : 6.5, sand), v.drift);
        const left = Math.abs(v.v) - brake * dt;
        if (left > 0 || inp.jump) v.v = Math.sign(v.v) * Math.max(0, left);
        else v.v = throttle * (v.fast ? 40 : 17) * dt;
      } else if (throttle) {
        v.v += (throttle * (v.fast ? 40 : 17) * lerp(1, .88, sand) - .12 * v.v) * dt;
        v.v = clamp(v.v, -top * .3, top);
      } else {
        v.v = Math.sign(v.v) * Math.max(0, Math.abs(v.v) * Math.exp(-lerp(.9, .6, sand) * dt) - lerp(2, .8, sand) * dt);
      }
    }
    const speed = Math.abs(v.v), hard = inp.jump || throttle * v.v < 0 && Math.abs(throttle) > .5;
    v.st = lerp(v.st || 0, inp.x, 1 - Math.exp(-(inp.x * v.st > 0 ? 14 : 20) * dt));
    // The tail only steps out when braking hard in a turn. Let go of the brake and it grips again.
    if (onGround) {
      const skidding = hard && speed > CAR.skidSpeed && (Math.abs(v.st) > .35 || v.drift > .5);
      v.drift = clamp(v.drift + (skidding ? 8 : -lerp(3, 2, sand)) * dt);
    }
    // Low speed: the front wheels set the turning circle. High speed: tyre grip limits it.
    const lock = speed * CAR.lock, hold = (CAR.corner + (v.fast ? speed * .5 : 0)) / Math.max(speed, 1);
    let rate = lock / Math.hypot(1, lock / hold) * (1 + v.drift * .5);
    const dir = -Math.sign(v.st) * Math.sign(v.v);
    // Past about 30 degrees of slip, turning in further would spin the car round.
    const slip = Math.atan2(-v.slide * dir, Math.max(speed, .1));
    if (v.drift > 0) rate *= 1 - w.smooth(.45, .85, slip);
    v.yr = onGround ? dir * Math.abs(v.st) * rate : 0;
    // Turning the car does not turn its momentum: the tyres have to do that.
    const a = v.yr * dt, ca = Math.cos(a), sa = Math.sin(a), f = v.v, l = v.slide;
    v.yaw += a;
    v.v = f * ca + l * sa;
    v.slide = l * ca - f * sa;
    if (onGround) {
      const sandSkid = v.fast ? CAR.fastSandSkid : CAR.sandSkid;
      const grip = lerp(lerp(CAR.grip, CAR.sandGrip, sand), lerp(CAR.skid, sandSkid, sand), v.drift);
      const track = v.yr * CAR.axle * (1 - v.drift);       // the rear wheels follow, the nose swings
      v.slide = track + (v.slide - track) * Math.exp(-grip * dt);
    }
  }
  function driveCart(v, dt, t) {
    if (dt <= 0) return;
    const steps = Math.ceil(Math.max(dt * 60, Math.abs(v.v) * dt / .8)), o = v.g.position;
    dt /= steps;
    for (let i = 0; i < steps; i++) {
      const sand = sandBlend(v, o.x, o.z, o.y, dt);
      const onGround = !cartAirborne || v.gap < CAR.droop;
      const gravity = onGround ? CART_GRAVITY * 2.5 : CART_GRAVITY;      // springs push the wheels back down
      cartInput(v, dt, sand, onGround);
      const speed = v.v, dy = (cartVy - gravity * dt / 2) * dt; let predictedY = o.y + dy;
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      const n = { x: o.x + Math.sin(v.yaw) * speed * dt + rx * v.slide * dt, y: (cartAirborne ? predictedY : o.y) + .1, z: o.z + Math.cos(v.yaw) * speed * dt + rz * v.slide * dt };
      const hit = w.collide(n, v.r, 1.6);
      if (hit) { v.v *= 1 - dt * 5; v.slide *= 1 - dt * 5; }
      const sampleY = cartAirborne ? Math.max(o.y, predictedY) : o.y, step = cartAirborne ? 0 : 1.4;
      let center = w.groundAt(n.x, n.z, sampleY, step);
      const waterLevel = w.waterAt(n.x, n.z);
      const shore = waterLevel > -90 || v.submerged ? vehicleGround(v, n.x, n.z, v.yaw, sampleY, 1.4, center, groundRotation).height : 0;
      const floatY = waterLevel - .3;
      let inWater;
      if (waterLevel > -90) {
        v.waterDryFrames = 0;
        inWater = v.submerged
          ? shore < floatY + .15
          : n.y < waterLevel + .05 && shore < floatY - .15;
      } else {
        v.waterDryFrames = v.submerged ? (v.waterDryFrames || 0) + 1 : 0;
        inWater = v.submerged && v.waterDryFrames <= 1;
      }
      const blocked = w.walkOnly(n.x, n.z) && !w.walkOnly(o.x, o.z) || center > sampleY + (cartAirborne ? .55 : 1.3 + Math.abs(speed) * dt * 1.4);
      if (blocked) {
        v.v *= cartAirborne ? 0 : -.3;
        v.slide *= -.2;
        n.x = o.x; n.z = o.z;
        center = w.groundAt(n.x, n.z, sampleY, step);
      }
      const wasInWater = v.submerged;
      v.submerged = inWater;
      if (!inWater) v.waterDryFrames = 0;

      if (inWater && !wasInWater) {
        v.v *= .3; v.slide = v.drift = 0;
        cartAirborne = false;
      } else if (!inWater && wasInWater) {
        cartAirborne = false;
        cartVy = 0;
        predictedY = o.y;
        n.y = o.y + .1;
      }

      if (inWater) {
        const wave = Math.sin(T * 1.2 + n.x * 0.5) * 0.035 + Math.cos(T * 0.9 + n.z * 0.7) * 0.025;
        const targetY = Math.max(floatY + wave, shore);

        const buoyancyK = 36;
        const buoyancyD = 10;

        const dy = targetY - o.y;
        cartVy += dy * buoyancyK * dt;
        cartVy *= Math.exp(-buoyancyD * dt);
        cartVy = clamp(cartVy, -2, 5);

        const forward = new THREE.Vector3(Math.sin(v.yaw), 0, Math.cos(v.yaw));
        const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));

        const WATER_SPEED = 12;
        const WATER_TURN = 1.8;
        const WATER_DRAG = 1.5;

        let accel = 0;
        if (inp.y > 0) accel = 1;
        else if (inp.y < 0) accel = -1;

        if (accel !== 0) {
          v.v = lerp(v.v, accel * WATER_SPEED, 1 - Math.exp(-dt * 4));
        } else {
          v.v *= Math.exp(-dt * WATER_DRAG);
        }
        v.v = clamp(v.v, -WATER_SPEED, WATER_SPEED);

        if (inp.x !== 0) {
          v.yaw -= inp.x * WATER_TURN * dt * Math.sign(v.v || 1);
        }

        n.x = o.x + Math.sin(v.yaw) * v.v * dt;
        n.z = o.z + Math.cos(v.yaw) * v.v * dt;
        n.y = Math.max(o.y + cartVy * dt, shore);

        vehicleGround(v, n.x, n.z, v.yaw, n.y, 1.4, targetY, groundRotation);
        const pitch = clamp(Math.atan2(cartVy, Math.max(0.5, Math.abs(v.v))) * 0.3, -0.15, 0.15);
        const roll = clamp(-v.st * 0.15, -0.1, 0.1);

        const waterQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, v.yaw, roll));
        v.g.quaternion.slerp(waterQuat, 1 - Math.exp(-dt * 6));

        o.set(n.x, n.y, n.z);

        const dist = Math.hypot(o.x, o.z);
        if (dist > BARRIER_RADIUS) { const scale = BARRIER_RADIUS / dist; o.x *= scale; o.z *= scale; v.v = 0; }
      } else {
        const ground = vehicleGround(v, n.x, n.z, v.yaw, sampleY, step, center, groundRotation);
        const height = ground.height - .035 * v.onSand, rise = ground.rise;
        const sandSupports = !inWater && waterLevel <= -90 && isSand(n.x, n.z);
        if (!sandSupports && predictedY > height + (cartAirborne ? 0 : .35 * dt) && (cartAirborne || (!hit && !blocked))) {
          cartAirborne = true;
          cartVy -= gravity * dt;
          o.set(n.x, predictedY, n.z);
          v.gap = predictedY - height;
          const pitch = clamp(Math.atan2(cartVy * Math.sign(v.v), Math.max(1, Math.abs(v.v))), -.45, .45);
          airRotation.setFromEuler(airAngles.set(-pitch, v.yaw, 0));
          airRotation.slerp(groundRotation, 1 - clamp((o.y - height) / .65));
          v.g.quaternion.slerp(airRotation, 1 - Math.exp(-dt * 9));
        } else {
          const grade = rise / (2 * v.len), limit = Math.abs(speed) * .8;
          cartVy = hit || blocked ? 0 : clamp(cartAirborne ? speed * grade : (height - o.y) / dt, -limit, limit);
          cartAirborne = false; v.gap = 0;
          o.set(n.x, height, n.z);
          if (v.onSand > 0) v.g.quaternion.slerp(groundRotation, 1 - Math.exp(-dt * lerp(24, 8, v.onSand)));
          else v.g.quaternion.copy(groundRotation);
          if (!inp.jump) v.v -= grade * 7 * dt;
        }
        const dist = Math.hypot(o.x, o.z);
        if (dist > BARRIER_RADIUS) { const scale = BARRIER_RADIUS / dist; o.x *= scale; o.z *= scale; v.v = 0; }
      }
      for (const [j, wheel] of v.wheels.entries()) {
        if (!inWater && !(inp.jump && onGround)) wheel.children[0].rotation.x += speed * dt / .43;
        if (j < 2) wheel.rotation.y = -v.st * .45;
      }
    }
  }
  function rideOther(v, dt, t) {
    const o = v.g.position, boat = v.type === 'boat'; let x = o.x, z = o.z;
    const sand = boat ? 0 : sandBlend(v, o.x, o.z, o.y, dt);
    const max = (boat ? 17 : 13) * (inp.run ? 1.35 : 1) * (v.type === 'bike' ? lerp(1, .9, sand) : 1);
    v.v += inp.y * 7 * (v.type === 'bike' ? lerp(1, .9, sand) : 1) * dt * (inp.y * v.v < 0 ? 2.2 : 1);
    v.v *= 1 - dt * (inp.y ? .12 : boat ? .5 : .9);
    v.v = clamp(v.v, -max * .3, max);
    const rate = clamp(Math.abs(v.v) / 5) * Math.sign(v.v) * (boat ? .9 : 1.6 - Math.abs(v.v) * .026);
    v.st = lerp(v.st || 0, inp.x, Math.min(1, dt * 7));
    v.yaw -= v.st * rate * dt;
    const n = { x: x + Math.sin(v.yaw) * v.v * dt, y: o.y + .1, z: z + Math.cos(v.yaw) * v.v * dt }; if (w.collide(n, v.r, 1.6)) v.v *= 1 - dt * 5;
    if (boat) { const ok = (a, b) => { const l = w.waterAt(a, b); return l > -90 && w.heightAt(a, b) < l - .7; }; const s = Math.sin(v.yaw) * 2.4 * Math.sign(v.v || 1), k = Math.cos(v.yaw) * 2.4 * Math.sign(v.v || 1); if (ok(n.x, n.z) && ok(n.x + s, n.z + k)) { x = n.x; z = n.z; } else v.v *= -.35; float(v, x, z, t); }
    else { const g = w.groundAt(n.x, n.z, o.y, 1.4), wl = w.waterAt(n.x, n.z); if (w.walkOnly(n.x, n.z) && !w.walkOnly(o.x, o.z) || wl > g + .55 || g - o.y > 1.3 + Math.abs(v.v) * dt * 1.4) v.v *= -.3; else { x = n.x; z = n.z; } const y0 = o.y, rise = settle(v, x, z, v.yaw, o.y); v.fall = v.fall || 0; if (o.y < y0 - .25 - Math.abs(v.v) * dt) { v.fall += 16 * dt; o.y = Math.max(o.y, y0 - v.fall * dt); } else v.fall = 0; v.v -= rise / (2 * v.len) * 7 * dt; v.g.rotateZ(v.st * clamp(v.v / 12, -1, 1) * .32); p.ph += v.v * dt * 1.1; }

    // Barrier check for boat/bike
    const dist = Math.hypot(o.x, o.z);
    if (dist > BARRIER_RADIUS) {
      const scale = BARRIER_RADIUS / dist;
      o.x *= scale;
      o.z *= scale;
      v.v = 0;
    }
  }
  function ride(dt, t) {
    const v = p.ride, o = v.g.position;
    if (v.type === 'car') driveCart(v, dt, t);
    else rideOther(v, dt, t);
    if (v.fast && dt > 0) for (const [i, plume] of v.exhaust.entries()) {
      plume.visible = !cartAirborne && !inp.jump && inp.y > 0;
      if (plume.visible) plume.scale.z = (v.open ? 2.4 : 1.2) * inp.y * (.9 + Math.sin(t * 61 + i) * .1);
    }
    p.pos.set(...v.seat).applyQuaternion(v.g.quaternion).add(o); p.yaw = v.yaw; { const l = v.type === 'car' ? v.slide : 0, s = Math.sin(v.yaw), k = Math.cos(v.yaw); p.speed = Math.hypot(v.v, l); p.vel.set(s * v.v + k * l, 0, k * v.v - s * l); } if (T - lastDrag > 1.4 && Math.abs(v.v) > 1.5) {
      const follow = v.type === 'car' ? 1 - Math.exp(-dt * 10) : dt * 2.4;
      c.yaw = turn(c.yaw, v.yaw + (v.type !== 'car' && v.v < -1 ? Math.PI : 0), follow);
    }
  }
  const float = p.float = (v, x, z, t) => { v.g.position.set(x, v.level + Math.sin(t * 1.1 + x) * .06, z); v.g.rotation.set(Math.sin(t * .9 + z) * .02 - clamp(v.v || 0, 0, 17) * .006, v.yaw, Math.sin(t * .8 + x) * .03 + (v.st || 0) * clamp((v.v || 0) / 17, 0, 1) * .16, 'YXZ'); };
  p.update = (dt, t) => {
    T = t; const o = p.pos; let act = 'idle', amt = 1, h = 1.55; const mv = Math.min(1, Math.hypot(inp.x, inp.y)), dir = Math.atan2(-inp.x, inp.y) + c.yaw;
    if (p.mineRide) {
      const { motion, cart } = p.mineRide;
      motion.update(dt, { throttle: inp.y, brake: inp.jump });
      const { position } = motion.pose();
      cart.position.z = -w.mine.depth(position.x, position.z);
      o.copy(position);
      o.y += .55;
      p.speed = Math.abs(motion.getState().v);
      p.yaw = w.mine.yaw + Math.PI;
      act = 'sit';
    } else if (p.ride) { ride(dt, t); act = p.ride.type === 'bike' ? 'bike' : 'drive'; }
    else if (p.mode === 'fly') {
      const sp = inp.run ? 130 : 42; fwd.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)).multiplyScalar(inp.y); fwd.x -= Math.cos(c.yaw) * inp.x; fwd.z += Math.sin(c.yaw) * inp.x; fwd.y += inp.up; if (fwd.lengthSq() > 1) fwd.normalize(); p.vel.lerp(fwd.multiplyScalar(sp), 1 - Math.exp(-dt * 3.2)); const steps=Math.max(1,Math.ceil(p.vel.length()*dt/.35)), dx=p.vel.x*dt/steps, dy=p.vel.y*dt/steps, dz=p.vel.z*dt/steps; for(let i=0;i<steps;i++){ const prev={x:o.x,y:o.y,z:o.z}; o.x+=dx; o.y+=dy; o.z+=dz; w.mineCollision(o,prev,.4,1.8); w.collide(o,.4,1.8); } const g = Math.max(w.groundAt(o.x, o.z, o.y), w.waterAt(o.x, o.z)); if (o.y < g + .5) { o.y = g + .5; if (p.vel.y < 0) p.vel.y = 0; } o.y = Math.min(o.y, 2200);

      // Barrier check for flying
      const dist = Math.hypot(o.x, o.z);
      if (dist > BARRIER_RADIUS) {
        const scale = BARRIER_RADIUS / dist;
        o.x *= scale;
        o.z *= scale;
        p.vel.x = 0;
        p.vel.z = 0;
      }
      p.speed = p.vel.length(); if (Math.hypot(p.vel.x, p.vel.z) > 2) p.yaw = turn(p.yaw, Math.atan2(p.vel.x, p.vel.z), dt * 6); act = 'fly'; amt = clamp(p.speed / 40, 0, 1) * clamp(1 - Math.abs(p.vel.y) / (p.speed + 5), 0, 1); p.ph += dt * 3;
    } else {
      const wl = w.waterAt(o.x, o.z), g0 = w.groundAt(o.x, o.z, o.y), deep = wl - g0 > 1.15 && o.y < wl - .7; let sp = deep ? (inp.run ? 4.6 : 2.8) : inp.run ? 10.5 : 4.4, n = w.mineFloor(o.x,o.z,o.y) === null ? w.normalAt(o.x,o.z,tmp,1.2) : tmp.set(0,1,0); const steep = !deep && p.air < .1 && g0 - w.heightAt(o.x, o.z) < .1 && n.y < .66, up = steep && Math.sin(dir) * n.x + Math.cos(dir) * n.z < -.2;       if (up) sp = 1.9; else if (n.y < .85 && !deep && !p.air) sp *= .75;
      // Loose beach sand: feet sink and slide, so grip is low and slopes carry you down.
      const sand = !deep && isSand(o.x, o.z);
      if (sand) sp *= .86;
      const grip = p.air > .1 ? 2.5 : sand ? (mv > .1 ? 4.4 : 2.0) : 11;
      const k = 1 - Math.exp(-dt * grip); p.vel.x = lerp(p.vel.x, Math.sin(dir) * sp * mv, k); p.vel.z = lerp(p.vel.z, Math.cos(dir) * sp * mv, k);
      if (sand && p.air < .1 && mv > .01) { p.vel.x += n.x * 9.5 * dt; p.vel.z += n.z * 9.5 * dt; const n2 = Math.hypot(p.vel.x, p.vel.z); if (n2 > 11.5) { p.vel.x *= 11.5 / n2; p.vel.z *= 11.5 / n2; } }
      const steps = Math.max(1, Math.ceil(Math.hypot(p.vel.x, p.vel.z) * dt / .3));
      const dx = p.vel.x * dt / steps, dz = p.vel.z * dt / steps;
      for (let i = 0; i < steps; i++) {
        const prev = { x: o.x, y: o.y, z: o.z };
        o.x += dx;
        o.z += dz;
        // On a steep ramp the next floor can already be above the player's
        // feet. Follow each short step before checking the body against rock.
        if (!p.air && w.mineFloor(prev.x, prev.z, prev.y) !== null) {
          const next = w.mineFloor(o.x, o.z, o.y);
          if (next !== null && Math.abs(next - o.y) <= .24) o.y = next;
        }
        w.mineCollision(o, prev, .38, 1.8);
        w.collide(o, .38, 1.8);
      }

      // Barrier check for walking/swimming
      const dist = Math.hypot(o.x, o.z);
      if (dist > BARRIER_RADIUS) {
        const scale = BARRIER_RADIUS / dist;
        o.x *= scale;
        o.z *= scale;
        p.vel.x = 0;
        p.vel.z = 0;
      }
      const g = w.groundAt(o.x, o.z, o.y); p.speed = Math.hypot(p.vel.x, p.vel.z);
      if (deep) { p.vel.y = 0; p.air = 0; o.y = lerp(o.y, wl - 1.18 + Math.sin(t * 1.6) * .05, Math.min(1, dt * 5)); act = 'swim'; amt = clamp(p.speed / 2, 0, 1); p.ph += dt * (2 + p.speed * 1.6); if (inp.jump && g > wl - 1.6) p.vel.y = 6; h = 1.1; }
      else { const prevY={x:o.x,y:o.y,z:o.z}; if (p.air < .12 && inp.jump) { p.vel.y = 7.4; p.air = .2; o.y += .05; } p.vel.y -= 21 * dt; o.y += p.vel.y * dt; if (w.mineCollision(o,prevY,.38,1.8)) p.vel.y=0; if (o.y <= g || (p.air < .1 && p.vel.y <= 0 && o.y - g < .75)) { o.y = p.vel.y > 0 ? Math.max(o.y, g) : g; if (p.vel.y < 0) p.vel.y = 0; if (o.y === g) p.air = 0; } else p.air += dt; act = up && mv ? 'climb' : p.air > .16 ? 'jump' : p.speed > 6 ? 'run' : p.speed > .3 ? 'walk' : 'idle'; if (act === 'walk') amt = clamp(p.speed / 4, .3, 1); p.ph += dt * (act === 'run' ? 5 + p.speed * .75 : act === 'climb' ? 5 : 2 + p.speed * 1.7); }
      if (mv > .1) p.yaw = turn(p.yaw, dir, dt * 11);
    }
    p.act = act; crowd.pose(0, act, p.ph, amt, t, 0); if (p.ride) { p.ride.g.getWorldQuaternion(crowd.q); crowd.m.compose(o, crowd.q, crowd.s.set(1, 1, 1)); if (c.first) crowd.m.makeScale(0, 0, 0); crowd.mesh.setMatrixAt(0, crowd.m); } else crowd.place(0, o.x, o.y, o.z, p.yaw, c.first ? 0 : 1);
    const tunnel = w.mineFloor(o.x,o.z,o.y);
    if (tunnel !== null && o.y>tunnel+2.25) { o.y=tunnel+2.25; p.vel.y=Math.min(0,p.vel.y); }
    // The mouse owns pitch. On a slope, lift the camera pivot just enough to
    // clear the rising ground behind the player without rotating the view.
    c.at.x = o.x;
    c.at.z = o.z;
    c.at.y = Math.abs(c.at.y - o.y) > 20 ? o.y : clamp(lerp(c.at.y, o.y, 1 - Math.exp(-dt * 14)), o.y - .35, o.y + .35);
    const far = c.first ? .01 : c.dist * (p.ride ? p.ride.type === 'bike' ? 1.15 : 1.7 : p.mode === 'fly' ? 1.4 : 1);
    c.d = lerp(c.d, far, 1 - Math.exp(-dt * 7));
    const cy = Math.cos(c.pitch), sy = Math.sin(c.pitch);
    const forwardX = Math.sin(c.yaw), forwardZ = Math.cos(c.yaw);
    const hx = c.at.x, hz = c.at.z;
    let hy = c.at.y + (c.first ? 1.66 : h) - (p.ride && !c.first ? .3 : 0);
    let d = c.d;
    if (tunnel !== null && !c.first) {
      const probe = Math.min(3.2, c.d);
      const backX = hx - forwardX * cy * probe, backZ = hz - forwardZ * cy * probe;
      const backFloor = w.mineFloor(backX, backZ, tunnel + 2.5);
      const lift = backFloor === null ? 0 : clamp(backFloor + .55 - hy - sy * probe, 0, 1.05);
      c.clearance = lerp(c.clearance || 0, lift, 1 - Math.exp(-dt * 10));
      hy = Math.min(hy + c.clearance, tunnel + 3.85);
    } else c.clearance = 0;
    const blockedInMine = distance => {
      const x = hx - forwardX * cy * distance, z = hz - forwardZ * cy * distance;
      const y = hy + sy * distance, ground = w.mineFloor(x, z, y);
      if (ground === null) return w.mine.depth(x, z) > 0 || w.heightAt(x, z) > y - .25;
      return y > ground + 3.85 || y < ground + .4 || w.inside(x, y, z);
    };
    for (let i = 1; i <= 12; i++) {
      const q = c.d * i / 12;
      if (tunnel !== null) {
        if (!blockedInMine(q)) continue;
        let clear = c.d * (i - 1) / 12, blocked = q;
        for (let j = 0; j < 5; j++) {
          const mid = (clear + blocked) / 2;
          if (blockedInMine(mid)) blocked = mid;
          else clear = mid;
        }
        d = Math.max(.01, clear);
        break;
      }
      const x = hx - forwardX * cy * q, z = hz - forwardZ * cy * q, y = hy + sy * q;
      if (w.mineFloor(x, z, y) === null && w.heightAt(x, z) > y - .25) {
        d = Math.max(Math.min(c.d, 2.6), c.d * (i - 1) / 12);
        break;
      }
      if (!p.ride && w.inside(x, y, z)) {
        d = Math.max(1.1, c.d * (i - 1) / 12);
        break;
      }
    }
    cam.position.set(hx - forwardX * cy * d, hy + sy * d, hz - forwardZ * cy * d);
    const wl = w.waterAt(cam.position.x, cam.position.z);
    const low = Math.max(w.mineFloor(cam.position.x, cam.position.z, cam.position.y) ?? w.heightAt(cam.position.x, cam.position.z), wl) + .35;
    if (!c.first && cam.position.y < low) cam.position.y = low;
    if (tunnel !== null) cam.rotation.set(-c.pitch, c.yaw + Math.PI, 0, 'YXZ');
    else cam.lookAt(hx + forwardX * (c.first ? 5 : .1), hy - (c.first ? sy * 5 / Math.max(.2, cy) : 0), hz + forwardZ * (c.first ? 5 : .1));
    const fov = 58 + clamp(p.speed / 130, 0, 1) * 16; if (Math.abs(cam.fov - fov) > .1) { cam.fov = lerp(cam.fov, fov, dt * 3); cam.updateProjectionMatrix(); }
  };
  return p;
}
