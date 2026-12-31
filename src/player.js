// You: walking, running, jumping, climbing, swimming, flying, driving; and the camera
import * as THREE from 'three';
import * as w from './world.js';
import { turn, settle, vehicleGround } from './life.js';
import { isSand } from './sand.js';
const { clamp, lerp } = w, V = () => new THREE.Vector3();
const CART_GRAVITY = 16;
const WORLD_RADIUS = 6400;
const BARRIER_MARGIN = 200;
const BARRIER_RADIUS = WORLD_RADIUS - BARRIER_MARGIN;
export function makePlayer(crowd, cam, vehicles, life) {
  const p = { pos: V(), vel: V(), yaw: 0, mode: 'walk', act: 'idle', ph: 0, air: 0, ride: null, near: null, speed: 0, tilt: 0 }, c = { yaw: 0, pitch: .22, dist: 5.6, d: 5.6, at: V(), first: false }, inp = { x: 0, y: 0, up: 0, run: false, jump: false }; p.cam = c; p.inp = inp;
  crowd.look(0, '#f0c4a0', '#2f86c8', '#4a5468', '#4a2f22', 1); const fwd = V(), tmp = V(); let lastDrag = -9, T = 0;
  const groundRotation = new THREE.Quaternion(), airRotation = new THREE.Quaternion(), airAngles = new THREE.Euler(0, 0, 0, 'YXZ');
  let cartAirborne = false, cartVy = 0;
  p.dragged = () => lastDrag = T;
  p.goto = (x, z, yaw) => { if (p.ride) leave(); p.pos.set(x, Math.max(w.groundAt(x, z), w.waterAt(x, z)) + .1, z); p.vel.set(0, 0, 0); if (yaw !== undefined) { p.yaw = yaw; c.yaw = yaw; } c.at.copy(p.pos); };
  p.fly = v => { if (p.ride) leave(); p.mode = v ? 'fly' : 'walk'; if (v) { p.vel.set(0, 5, 0); p.pos.y += .5; } };
  function leave() {
    const v = p.ride, o = v.g.position, s = Math.sin(v.yaw), k = Math.cos(v.yaw);
    if (cartAirborne) settle(v, o.x, o.z, v.yaw, o.y);
    v.exhaust?.forEach(plume => plume.visible = false);
    cartAirborne = false; cartVy = 0;
    p.ride = null; p.mode = 'walk'; v.v = 0; v.slide = 0;
    for (const [a, b] of [[1.9, 0], [-1.9, 0], [0, -3], [0, 3], [3.4, 0], [-3.4, 0]]) { const x = o.x + k * a + s * b, z = o.z - s * a + k * b, g = w.groundAt(x, z, o.y + 2.2, 0), wa = w.waterAt(x, z); if (v.type !== 'boat' || g > wa - .6) { p.pos.set(x, Math.max(g, v.type === 'boat' ? wa : g), z); return; } }
    p.pos.copy(o); p.pos.x += k * 2; p.pos.z -= s * 2;
  }
  p.use = () => { if (p.ride) return leave(); const n = p.near; if (!n) return; if (n.g) { p.ride = n; p.mode = 'ride'; n.v = n.st = 0; c.yaw = n.yaw; } else return n; };
  p.nearest = () => { if (p.ride) return p.near = null; let b = null, d = p.mode === 'fly' ? 6 : 3.4; for (const r of life.list) if (!r.hidden) { const q = Math.hypot(r.x - p.pos.x, r.z - p.pos.z) + Math.abs(r.y - p.pos.y) * .5 - .5; if (q < d) { d = q; b = r; } } for (const v of vehicles) { const q = Math.hypot(v.g.position.x - p.pos.x, v.g.position.z - p.pos.z) + Math.abs(v.g.position.y - p.pos.y) * .4 - (v.type === 'boat' ? 2.6 : v.type === 'car' ? .8 : 0); if (q < d) { d = q; b = v; } } return p.near = b; };
  function cartInput(v, dt, sandC) {
    const throttle = inp.jump ? 0 : inp.y;
    if (v.fast) {
      // Hold top speed for three seconds to unlock the rocket boost.
      if (throttle <= 0) v.hold = 0;
      else if (v.v > 68 && !cartAirborne) v.hold = (v.hold || 0) + dt;
      if (v.hold > 3) v.open = true;
      if (v.v < 40) v.open = false;
    }
    if (!cartAirborne) {
      const top = v.fast ? (v.open ? 139 : 69) : inp.run ? 35.1 : 26;
      if (inp.jump || throttle * v.v < 0) {
        const brake = (v.fast ? 115 : 38) * (sandC ? .72 : 1);
        const left = Math.abs(v.v) - brake * dt;
        // Once stopped, pull away at once. Resting at zero lets the slope roll
        // the cart again, and the pedal would brake forever.
        if (left > 0 || inp.jump) v.v = Math.sign(v.v) * Math.max(0, left);
        else v.v = throttle * (v.fast ? 40 : 17) * dt;
      } else if (throttle) {
        v.v += (throttle * (v.fast ? 40 : 17) * (sandC ? .9 : 1) - .12 * v.v) * dt;
        v.v = clamp(v.v, -top * .3, top);
      } else {
        // Sand is soft, loose ground: the cart rolls on and on.
        v.v = Math.sign(v.v) * Math.max(0, Math.abs(v.v) * Math.exp(-(sandC ? .42 : .9) * dt) - (sandC ? .7 : 2) * dt);
      }
    }
    // Return to centre and counter-steer faster than entering a turn.
    const response = inp.x * v.st > 0 ? 23 : 38;
    v.st = lerp(v.st || 0, inp.x, 1 - Math.exp(-response * dt));
    const speed = Math.abs(v.v);
    const rate = Math.min(speed * .48, 2.85 / (1 + speed * .026));
    v.yr = -v.st * Math.sign(v.v) * rate * (cartAirborne ? .28 : 1);
    v.yaw += v.yr * dt;
  }
  function driveCart(v, dt) {
    if (dt <= 0) return;
    // Keep terrain and obstacle samples close together even at rocket-car speed.
    const steps = Math.ceil(Math.max(dt * 60, Math.abs(v.v) * dt / .8)), o = v.g.position;
    dt /= steps;
    for (let i = 0; i < steps; i++) {
      const sandC = isSand(o.x, o.z) && o.y - w.heightAt(o.x, o.z) < 1.2;
      cartInput(v, dt, sandC);
      const speed = v.v, dy = (cartVy - CART_GRAVITY * dt / 2) * dt, predictedY = o.y + dy;
      // Loose sand lets the tail step out: lateral velocity along the cart's right side.
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      v.slide = (v.slide || 0) + (-(v.yr || 0) * speed * (sandC ? 5.5 : 1.2) + (inp.jump && sandC ? v.st * speed * 2.2 : 0)) * dt;
      v.slide *= Math.exp(-(sandC ? (inp.jump ? .75 : 1.45) : (inp.jump ? 4 : 8)) * dt);
      const lim = (sandC ? .82 : .55) * Math.abs(speed);
      v.slide = clamp(v.slide, -lim, lim);
      const n = { x: o.x + Math.sin(v.yaw) * speed * dt + rx * v.slide * dt, y: (cartAirborne ? predictedY : o.y) + .1, z: o.z + Math.cos(v.yaw) * speed * dt + rz * v.slide * dt };
      const hit = w.collide(n, v.r, 1.6);
      if (hit) { v.v *= 1 - dt * 5; v.slide *= 1 - dt * 5; }
      const sampleY = cartAirborne ? Math.max(o.y, predictedY) : o.y, step = cartAirborne ? 0 : 1.4;
      let center = w.groundAt(n.x, n.z, sampleY, step);
      const waterLevel = w.waterAt(n.x, n.z);
      const inWater = waterLevel > -90 && n.y < waterLevel - .5;
      // Allow driving into water - only block on walk-only areas and steep terrain
      const blocked = w.walkOnly(n.x, n.z) && !w.walkOnly(o.x, o.z) || center > sampleY + (cartAirborne ? .55 : 1.3 + Math.abs(speed) * dt * 1.4);
      if (blocked) {
        v.v *= cartAirborne ? 0 : -.3;
        v.slide *= -.2;
        n.x = o.x; n.z = o.z;
        center = w.groundAt(n.x, n.z, sampleY, step);
      }
      const wasInWater = v.submerged;
      v.submerged = inWater;

      if (inWater && !wasInWater) {
        v.v *= .3;
        v.slide = 0;
      }

      if (inWater) {
        // Submarine mode
        const forward = new THREE.Vector3(Math.sin(v.yaw), 0, Math.cos(v.yaw));
        const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
        const SUB_SPEED = 15;
        const SUB_TURN = 2.5;
        const SUB_VERTICAL = 8;

        let accel = new THREE.Vector3();
        let turnInput = 0;
        let verticalInput = 0;

        if (inp.y > 0) accel.add(forward);
        if (inp.y < 0) accel.sub(forward);
        if (inp.x !== 0) turnInput = -inp.x;
        if (inp.jump) verticalInput = 1;
        if (inp.up < 0) verticalInput = -1;

        if (accel.length() > 0) {
          accel.normalize().multiplyScalar(SUB_SPEED);
        }
        v.v = lerp(v.v, accel.length() * Math.sign(accel.dot(forward)), 1 - Math.exp(-dt * 6));
        v.v *= Math.exp(-dt * 2);

        if (turnInput !== 0) {
          v.yaw += turnInput * SUB_TURN * dt;
        }

        cartVy += verticalInput * SUB_VERTICAL * dt;
        cartVy *= Math.exp(-dt * 3);
        cartVy = clamp(cartVy, -SUB_VERTICAL, SUB_VERTICAL);

        o.set(n.x, n.y + cartVy * dt, n.z);
        v.g.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, v.yaw, 0)), 1 - Math.exp(-dt * 8));

        // Barrier check
        const dist = Math.hypot(o.x, o.z);
        if (dist > BARRIER_RADIUS) {
          const scale = BARRIER_RADIUS / dist;
          o.x *= scale;
          o.z *= scale;
          v.v = 0;
        }
      } else {
        // Normal land driving
        const { height, rise } = vehicleGround(v, n.x, n.z, v.yaw, sampleY, step, center, groundRotation);
        // The ground can push the cart up. A crest or lip cannot pull it down.
        if (predictedY > height + (cartAirborne ? 0 : .35 * dt) && (cartAirborne || (!hit && !blocked))) {
          cartAirborne = true;
          cartVy -= CART_GRAVITY * dt;
          o.set(n.x, predictedY, n.z);
          const pitch = clamp(Math.atan2(cartVy * Math.sign(v.v), Math.max(1, Math.abs(v.v))), -.45, .45);
          airRotation.setFromEuler(airAngles.set(-pitch, v.yaw, 0));
          airRotation.slerp(groundRotation, 1 - clamp((o.y - height) / .65));
          v.g.quaternion.slerp(airRotation, 1 - Math.exp(-dt * 9));
        } else {
          const grade = rise / (2 * v.len), limit = Math.abs(speed) * .8;
          cartVy = hit || blocked ? 0 : clamp(cartAirborne ? speed * grade : (height - o.y) / dt, -limit, limit);
          cartAirborne = false;
          o.set(n.x, height, n.z);
          v.g.quaternion.copy(groundRotation);
          if (!inp.jump) v.v -= grade * 7 * dt;
        }

        // Barrier check for land
        const dist = Math.hypot(o.x, o.z);
        if (dist > BARRIER_RADIUS) {
          const scale = BARRIER_RADIUS / dist;
          o.x *= scale;
          o.z *= scale;
          v.v = 0;
        }
      }
      for (const [j, wheel] of v.wheels.entries()) {
        wheel.children[0].rotation.x += speed * dt / .43;
        if (j < 2) wheel.rotation.y = -v.st * .45;
      }
    }
  }
  function rideOther(v, dt, t) {
    const o = v.g.position, boat = v.type === 'boat'; let x = o.x, z = o.z;
    const max = (boat ? 17 : 13) * (inp.run ? 1.35 : 1);
    v.v += inp.y * 7 * dt * (inp.y * v.v < 0 ? 2.2 : 1);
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
    if (v.type === 'car') driveCart(v, dt);
    else rideOther(v, dt, t);
    if (v.fast && dt > 0) for (const [i, plume] of v.exhaust.entries()) {
      plume.visible = !cartAirborne && !inp.jump && inp.y > 0;
      if (plume.visible) plume.scale.z = (v.open ? 2.4 : 1.2) * inp.y * (.9 + Math.sin(t * 61 + i) * .1);
    }
    p.pos.set(...v.seat).applyQuaternion(v.g.quaternion).add(o); p.yaw = v.yaw; p.speed = Math.abs(v.v); p.vel.set(Math.sin(v.yaw) * v.v, 0, Math.cos(v.yaw) * v.v); if (T - lastDrag > 1.4 && Math.abs(v.v) > 1.5) {
      const follow = v.type === 'car' ? 1 - Math.exp(-dt * 10) : dt * 2.4;
      c.yaw = turn(c.yaw, v.yaw + (v.type !== 'car' && v.v < -1 ? Math.PI : 0), follow);
    }
  }
  const float = p.float = (v, x, z, t) => { v.g.position.set(x, v.level + Math.sin(t * 1.1 + x) * .06, z); v.g.rotation.set(Math.sin(t * .9 + z) * .02 - clamp(v.v || 0, 0, 17) * .006, v.yaw, Math.sin(t * .8 + x) * .03 + (v.st || 0) * clamp((v.v || 0) / 17, 0, 1) * .16, 'YXZ'); };
  p.update = (dt, t) => {
    T = t; const o = p.pos; let act = 'idle', amt = 1, h = 1.55; const mv = Math.min(1, Math.hypot(inp.x, inp.y)), dir = Math.atan2(-inp.x, inp.y) + c.yaw;
    if (p.ride) { ride(dt, t); act = p.ride.type === 'bike' ? 'bike' : 'drive'; }
    else if (p.mode === 'fly') {
      const sp = inp.run ? 130 : 42; fwd.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)).multiplyScalar(inp.y); fwd.x -= Math.cos(c.yaw) * inp.x; fwd.z += Math.sin(c.yaw) * inp.x; fwd.y += inp.up; if (fwd.lengthSq() > 1) fwd.normalize(); p.vel.lerp(fwd.multiplyScalar(sp), 1 - Math.exp(-dt * 3.2)); o.addScaledVector(p.vel, dt); w.collide(o, .4); const g = Math.max(w.groundAt(o.x, o.z, o.y), w.waterAt(o.x, o.z)); if (o.y < g + .5) { o.y = g + .5; if (p.vel.y < 0) p.vel.y = 0; } o.y = Math.min(o.y, 2200);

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
      if (sand && p.air < .1) { p.vel.x += n.x * 9.5 * dt; p.vel.z += n.z * 9.5 * dt; const n2 = Math.hypot(p.vel.x, p.vel.z); if (n2 > 11.5) { p.vel.x *= 11.5 / n2; p.vel.z *= 11.5 / n2; } }
      const y0 = o.y; o.x += p.vel.x * dt; o.z += p.vel.z * dt; w.collide(o, .38);

      // Barrier check for walking/swimming
      const dist = Math.hypot(o.x, o.z);
      if (dist > BARRIER_RADIUS) {
        const scale = BARRIER_RADIUS / dist;
        o.x *= scale;
        o.z *= scale;
        p.vel.x = 0;
        p.vel.z = 0;
      }
      const g = w.groundAt(o.x, o.z, y0); p.speed = Math.hypot(p.vel.x, p.vel.z);
      if (deep) { p.vel.y = 0; p.air = 0; o.y = lerp(o.y, wl - 1.18 + Math.sin(t * 1.6) * .05, Math.min(1, dt * 5)); act = 'swim'; amt = clamp(p.speed / 2, 0, 1); p.ph += dt * (2 + p.speed * 1.6); if (inp.jump && g > wl - 1.6) p.vel.y = 6; h = 1.1; }
      else { if (p.air < .12 && inp.jump) { p.vel.y = 7.4; p.air = .2; o.y += .05; } p.vel.y -= 21 * dt; o.y += p.vel.y * dt; if (o.y <= g || (p.air < .1 && p.vel.y <= 0 && o.y - g < .75)) { o.y = p.vel.y > 0 ? Math.max(o.y, g) : g; if (p.vel.y < 0) p.vel.y = 0; if (o.y === g) p.air = 0; } else p.air += dt; act = up && mv ? 'climb' : p.air > .16 ? 'jump' : p.speed > 6 ? 'run' : p.speed > .3 ? 'walk' : 'idle'; if (act === 'walk') amt = clamp(p.speed / 4, .3, 1); p.ph += dt * (act === 'run' ? 5 + p.speed * .75 : act === 'climb' ? 5 : 2 + p.speed * 1.7); }
      if (mv > .1) p.yaw = turn(p.yaw, dir, dt * 11);
    }
    p.act = act; crowd.pose(0, act, p.ph, amt, t, 0); if (p.ride) { p.ride.g.getWorldQuaternion(crowd.q); crowd.m.compose(o, crowd.q, crowd.s.set(1, 1, 1)); if (c.first) crowd.m.makeScale(0, 0, 0); crowd.mesh.setMatrixAt(0, crowd.m); } else crowd.place(0, o.x, o.y, o.z, p.yaw, c.first ? 0 : 1);
    const tunnel = w.mineFloor(o.x,o.z,o.y);
    if (tunnel !== null && o.y>tunnel+2.25) { o.y=tunnel+2.25; p.vel.y=Math.min(0,p.vel.y); }
    // camera
    c.at.x = o.x; c.at.z = o.z; c.at.y = Math.abs(c.at.y - o.y) > 20 ? o.y : clamp(lerp(c.at.y, o.y, 1 - Math.exp(-dt * 14)), o.y - .35, o.y + .35); const far = c.first ? .01 : c.dist * (p.ride ? p.ride.type === 'bike' ? 1.15 : 1.7 : p.mode === 'fly' ? 1.4 : 1); c.d = lerp(c.d, far, 1 - Math.exp(-dt * 7)); const cy = Math.cos(c.pitch), hx = c.at.x, hy = c.at.y + (c.first ? 1.66 : h) - (p.ride && !c.first ? .3 : 0), hz = c.at.z; let d = c.d;
    for (let i = 1; i <= 12; i++) { const q = c.d * i / 12, x = hx - Math.sin(c.yaw) * cy * q, z = hz - Math.cos(c.yaw) * cy * q, y = hy + Math.sin(c.pitch) * q; const floor=w.mineFloor(x,z,y);
      if (tunnel !== null && ((floor===null && w.mine.depth(x,z)>0) || (floor!==null && (y>floor+3.85 || y<floor+.4)) || w.inside(x,y,z))) { d=Math.max(.01,c.d*(i-1)/12); break; }
      if (floor===null && w.heightAt(x, z) > y - .25) { d = Math.max(Math.min(c.d, 2.6), c.d * (i - 1) / 12); break; } if (!p.ride && w.inside(x, y, z)) { d = Math.max(1.1, c.d * (i - 1) / 12); break; } }
    cam.position.set(hx - Math.sin(c.yaw) * cy * d, hy + Math.sin(c.pitch) * d, hz - Math.cos(c.yaw) * cy * d); const wl = w.waterAt(cam.position.x, cam.position.z), low = Math.max(w.mineFloor(cam.position.x,cam.position.z,cam.position.y) ?? w.heightAt(cam.position.x, cam.position.z), wl) + .35; if (!c.first && cam.position.y < low) cam.position.y = low; cam.lookAt(hx + Math.sin(c.yaw) * (c.first ? 5 : .1), hy - (c.first ? Math.sin(c.pitch) * 5 / Math.max(.2, cy) : 0), hz + Math.cos(c.yaw) * (c.first ? 5 : .1)); const fov = 58 + clamp(p.speed / 130, 0, 1) * 16; if (Math.abs(cam.fov - fov) > .1) { cam.fov = lerp(cam.fov, fov, dt * 3); cam.updateProjectionMatrix(); }
  };
  return p;
}
