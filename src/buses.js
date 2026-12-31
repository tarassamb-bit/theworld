import * as THREE from 'three';
import { Kit, mesh, cyl } from './kit.js';
import { roadLoop, settle } from './life.js';
import * as w from './world.js';

const cream = '#fff2ce', dark = '#273343';
function coach(U, color) {
  const k = new Kit();
  k.box(dark, 0, .35, 0, 2.4, .21, 6);
  k.box(cream, 0, 2.94, 0, 2.48, .16, 6.1);
  for (const side of [-1, 1]) {
    const x = side * 1.16, length = side < 0 ? 4.7 : 6, z = (length - 6) / 2;
    k.box(color, x, .56, z, .1, .84, length);
    k.box(cream, x, 1.4, z, .1, .12, length);
    k.box(color, x, 2.73, 0, .1, .22, 6);
    for (const a of [-2.94, -1.45, .1, 1.7, 2.94]) k.box(dark, x, 1.52, a, .09, 1.22, .09);
    for (const a of [-2, 1.95]) {
      const o = { r: [0, 0, Math.PI / 2] };
      k.add(cyl(16), dark, x, .46, a, .46, .22, .46, o);
      k.add(cyl(12), cream, side * 1.28, .46, a, .23, .04, .23, o);
    }
    for (const a of [-2.25, -1.08, .09, 1.26]) {
      k.box(color, side * .81, .89, a, .57, .15, .55);
      k.box(dark, side * .81, .56, a - .26, .57, 1.06, .12);
    }
    k.box(color, 0, .56, side * 2.95, 2.32, .91, .1);
    k.box(dark, 0, 2.52, side * 2.95, 2.32, .42, .1);
    for (const a of [-.83, .83]) k.box(side > 0 ? cream : '#ff5341', a, .86, side * 3, .38, .19, .06);
  }
  return mesh(k, U);
}

function sign(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, 512, 128);
  c.fillStyle = 'white'; c.font = 'bold 61px sans-serif'; c.textAlign = 'center';
  c.fillText(text, 256, 85, 485);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
  label.scale.set(2.6, .65, 1);
  return label;
}

export function makeBuses(scene, U, me, cam, crowd, life) {
  const trunk = w.D.lines[0].p, harbor = w.D.lines[1].p;
  let split = 0;
  for (let i = 0; i < trunk.length; i += 2)
    if (Math.hypot(trunk[i], trunk[i+1]-182) < Math.hypot(trunk[split], trunk[split+1]-182)) split = i;
  const west = [];
  for (let i = split; i >= 0; i -= 2) west.push(trunk[i], trunk[i+1]);
  const lines = [
    ['1 West', '#a53828', west],
    ['2 East', '#156c87', trunk.slice(split)],
    ['3 Harbor', '#25734b', harbor]
  ];
  const buses = lines.map(([name, color, path]) => {
    const loop = roadLoop(path), g = coach(U, color);
    scene.add(g);
    const bus = { name, g, len: 1.95, loop, stops: [], index: 0, wait: 12, speed: 0 };
    const stop = (i, title) => {
      const [x,z] = loop[i], [a,b] = loop[i+2], yaw = Math.atan2(a-x,b-z);
      const sx = x - 3.65*Math.cos(yaw), sz = z + 3.65*Math.sin(yaw);
      const k = new Kit();
      k.box(dark, 0, -.3, 0, .11, 3.1, .11);
      k.box(color, -.48, .46, -1.55, .54, .12, 1.86);
      k.box(dark, -.72, .48, -1.55, .1, .57, 1.86);
      for (const t of [-2.24,-.86]) k.box(dark,-.48,-.35,t,.35,.82,.1);
      const stand = mesh(k,U);
      stand.position.set(sx,w.groundAt(sx,sz),sz); stand.rotation.y = yaw;
      const board = sign(name,color); board.position.y = 2.8;
      stand.add(board); scene.add(stand);
      bus.stops.push({ i, title, sx, sz, yaw });
    };
    stop(18,'South station');
    if (path === harbor) stop(loop.findIndex(([,z]) => z < -98),'North gate');
    const [tx,tz] = path.slice(-2);
    stop(loop.findIndex(([x,z]) => Math.hypot(x-tx,z-tz)<34),name.slice(2));
    if (path === harbor) stop(loop.findIndex(([,z],i) => i > loop.length/2 && z > -42),'North gate');
    bus.s = bus.stops[0].i;
    return bus;
  });
  let ride = null, aisle = 0, seat = 0, requested = false, previousYaw = 0, first, pitch0 = 0;
  const next = b => b.stops[(b.index+1)%b.stops.length];
  const distance = (x,z) => Math.hypot(me.pos.x-x,me.pos.z-z);
  const nearby = () => me.mode === 'walk' && buses.find(b => b.wait > 0 && distance(b.g.position.x,b.g.position.z)<5 && Math.abs(me.pos.y-b.g.position.y)<3);
  function leave() {
    const {sx,sz,yaw} = ride.stops[ride.index];
    me.goto(sx+Math.sin(yaw)*1.4,sz+Math.cos(yaw)*1.4,yaw);
    me.cam.first = first; me.cam.pitch = pitch0;
    ride = null;
  }
  function use() {
    if (ride) {
      if (ride.wait) leave();
      else requested = !requested;
      return true;
    }
    const b = nearby();
    if (!b) return false;
    ride = b; first = me.cam.first; me.cam.first = true; pitch0 = me.cam.pitch;
    me.vel.set(0,0,0); me.speed = 0; me.cam.pitch = .05;
    me.cam.yaw = previousYaw = b.yaw;
    aisle = 1.8; seat = 0; requested = false;
    return true;
  }
  function update(dt) {
    for (const b of buses) {
      const {loop,g} = b, n = loop.length;
      if (b.wait > 0) b.wait = Math.max(0,b.wait-dt);
      else {
        const remaining = (next(b).i-b.s+n)%n;
        const ahead = p => {
          const x = p.x-g.position.x, z = p.z-g.position.z;
          const d = x*Math.sin(b.yaw)+z*Math.cos(b.yaw);
          return d > 0 && d < 5+b.speed*.8 && Math.abs(x*Math.cos(b.yaw)-z*Math.sin(b.yaw)) < 1.55;
        };
        const blocked = (!ride && me.mode !== 'fly' && ahead(me.pos)) || life.list.some(p => !p.hidden && ahead(p)) || life.traffic.some(c => ahead(c.v.g.position));
        b.speed = blocked ? 0 : Math.min(15,b.speed+dt*4,Math.sqrt(10*remaining));
        const step = b.speed*dt;
        if (step >= remaining) {
          b.index = (b.index+1)%b.stops.length; b.s = b.stops[b.index].i;
          b.wait = 10; b.speed = 0;
          if (ride === b && requested) leave();
        } else b.s = (b.s+step)%n;
      }
      const i = Math.floor(b.s), f = b.s-i, a = loop[i], c = loop[(i+1)%n];
      const behind = loop[(i+n-2)%n], front = loop[(i+2)%n];
      b.yaw = Math.atan2(front[0]-behind[0],front[1]-behind[1]);
      settle(b,w.lerp(a[0],c[0],f),w.lerp(a[1],c[1],f),b.yaw,1e9);
    }
    if (!ride) return;
    me.cam.yaw += ride.yaw-previousYaw; previousYaw = ride.yaw;
    if (!seat) aisle = w.clamp(aisle+me.inp.y*dt*2.7,-2.36,2.1);
    me.pos.set(seat*.81,seat ? .62 : .56,aisle).applyQuaternion(ride.g.quaternion).add(ride.g.position);
    crowd.place(0,me.pos.x,me.pos.y,me.pos.z,ride.yaw,0);
    cam.position.copy(me.pos); cam.position.y += seat ? 1.27 : 1.66;
    cam.rotation.set(-me.cam.pitch,me.cam.yaw+Math.PI,0,'YXZ');
  }
  function prompt() {
    if (ride) return ride.name+' · '+(ride.wait ? 'Get off here' : (requested ? 'Cancel stop' : 'Get off at')+' — '+next(ride).title)+' · C '+(seat?'Stand':'Sit')+' · W/S aisle';
    const b = nearby();
    if (b) return 'Board '+b.name+' · '+Math.ceil(b.wait)+'s';
    if (me.mode === 'walk') for (const bus of buses) {
      for (const stop of bus.stops) {
        if (distance(stop.sx,stop.sz) > 6) continue;
        let seconds = bus.wait + ((stop.i-bus.s+bus.loop.length)%bus.loop.length)/15;
        if (bus.wait && stop === bus.stops[bus.index]) return 'Move closer to board '+bus.name;
        for (let i = (bus.index+1)%bus.stops.length; bus.stops[i] !== stop; i = (i+1)%bus.stops.length) seconds += 10;
        return bus.name+' · '+stop.title+' · At least '+Math.floor(seconds)+'s';
      }
    }
    return '';
  }
  function sit() {
    seat = seat ? 0 : 1;
    if (seat) aisle = -2.25+1.17*w.clamp(Math.round((aisle+2.25)/1.17),0,3);
  }
  return { buses, update, use, prompt, sit, leave, get riding() { return !!ride; } };
}
