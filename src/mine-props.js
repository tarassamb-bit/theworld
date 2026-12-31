// Mine props: timber set, lantern, rails, mine cart
// Units: metres, y up, origin on floor in middle, forward +z
// Each function returns [{geometry, materialKey}] with geometry merged per material

import * as THREE from '../vendor/three.module.js';

const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;

// ----- geometry cache ---------------------------------------------------------
const cache = new Map();
function getGeom(key, factory) {
  if (!cache.has(key)) {
    let g = factory();
    if (g.index) g = g.toNonIndexed();
    g.computeBoundingBox();
    cache.set(key, g);
  }
  return cache.get(key);
}

// ----- shared constants -------------------------------------------------------
const POST_R = 0.12;          // post radius
const BRACE_R = 0.035;        // brace radius
const BEAM_H = 0.18;          // beam height
const BEAM_D = 0.22;          // beam depth (into screen)
const BRACKET_T = 0.02;       // bracket thickness
const BOLT_R = 0.018;         // bolt radius
const CHAIN_LINK_R = 0.012;   // chain link tube radius
const CHAIN_LINK_W = 0.045;   // chain link width
const CHAIN_LINK_H = 0.065;   // chain link height
const CAGE_R = 0.11;          // cage radius
const CAGE_H = 0.22;          // cage height
const GLASS_T = 0.008;        // glass thickness
const FLAME_H = 0.12;         // flame height
const RAIL_H = 0.14;          // rail height (I-profile total)
const RAIL_W = 0.065;         // rail width (flange)
const RAIL_WEB = 0.018;       // rail web thickness
const SLEEPER_W = 0.24;       // sleeper width
const SLEEPER_D = 0.11;       // sleeper depth (along rail)
const SLEEPER_H = 0.07;       // sleeper height
const GAUGE = 0.9;            // rail gauge (centre to centre)
const SLEEPER_SPACING = 0.7;  // sleeper spacing
const CART_W = 0.72;          // cart body width (at top)
const CART_D = 1.05;          // cart body depth
const CART_H = 0.48;          // cart body height
const CART_RIM = 0.035;       // rim thickness
const WHEEL_R = 0.28;         // wheel radius
const WHEEL_W = 0.055;        // wheel width
const SPOKE_R = 0.014;        // spoke radius
const RIVET_R = 0.008;        // rivet radius
const HANDLE_R = 0.012;       // handle radius

// exported cart constants
export const CART = {
  width: CART_W,
  depth: CART_D,
  height: CART_H,
  wheelRadius: WHEEL_R,
  seatY: CART_H + 0.02,       // seat on top of rim
  seatZ: -CART_D * 0.35,      // seat position from center
  gauge: GAUGE,
  floorY: WHEEL_R,            // cart floor rests on wheel centers at rail top
};

// flame light height from ceiling (y=0)
export function LANTERN_LIGHT_Y(drop) {
  return -drop - CHAIN_LINK_H * 6 - CAGE_H - FLAME_H * 0.45;
}

// ----- materials --------------------------------------------------------------
export function materials() {
  const m = {};
  // wood - warm brown
  m.wood = new THREE.MeshStandardMaterial({
    color: 0x7b5b3a,
    roughness: 0.85,
    metalness: 0.0,
  });
  // iron - dark grey
  m.iron = new THREE.MeshStandardMaterial({
    color: 0x3a3a3c,
    roughness: 0.55,
    metalness: 0.9,
  });
  // rust - reddish brown
  m.rust = new THREE.MeshStandardMaterial({
    color: 0x8b4513,
    roughness: 0.9,
    metalness: 0.3,
  });
  // glass - transparent
  m.glass = new THREE.MeshPhysicalMaterial({
    color: 0x88ccff,
    roughness: 0.05,
    metalness: 0.0,
    transmission: 0.92,
    thickness: 0.5,
    ior: 1.5,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });
  // flame - emissive
  m.flame = new THREE.MeshBasicMaterial({
    color: 0xff6600,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  // coal - very dark
  m.coal = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    roughness: 0.95,
    metalness: 0.05,
  });
  // gold - shiny yellow
  m.gold = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    roughness: 0.2,
    metalness: 1.0,
  });
  return m;
}

// ----- timberSet --------------------------------------------------------------
export function timberSet({ width, height }) {
  const parts = [];
  const postGeoms = [];
  const beamGeoms = [];
  const braceGeoms = [];
  const bracketGeoms = [];
  const boltGeoms = [];

  const halfW = width / 2;
  const postH = height - BEAM_H; // posts meet underside of beam exactly

  // two posts at x = ±halfW, z = 0, bottom at y=0, top at y=postH
  const postGeo = getGeom(`post_${postH}`, () =>
    new THREE.CylinderGeometry(POST_R, POST_R, postH, 12)
  );
  postGeo.translate(0, postH / 2, 0); // bottom at y=0
  postGeoms.push(postGeo.clone().translate(-halfW, 0, 0));
  postGeoms.push(postGeo.clone().translate(halfW, 0, 0));

  // cap beam spanning between posts, underside at y=height
  const beamLen = width + POST_R * 2; // beam extends to post outer faces
  const beamGeo = getGeom(`beam_${beamLen}`, () =>
    new THREE.BoxGeometry(beamLen, BEAM_H, BEAM_D)
  );
  beamGeo.translate(0, height - BEAM_H / 2, 0);
  beamGeoms.push(beamGeo);

  // diagonal braces: from post bottom (y=0) to beam underside (y=height)
  // brace runs from (x=±halfW, y=0, z=0) to (x=0, y=height, z=0)
  const braceLen = Math.sqrt(halfW * halfW + height * height);
  const braceAngle = Math.atan2(height, halfW);
  const braceGeo = getGeom(`brace_${braceLen}`, () =>
    new THREE.CylinderGeometry(BRACE_R, BRACE_R, braceLen, 8)
  );
  // left brace: from left post bottom to beam center
  const leftBrace = braceGeo.clone();
  leftBrace.rotateZ(-braceAngle);
  leftBrace.translate(-halfW / 2, height / 2, 0);
  braceGeoms.push(leftBrace);
  // right brace
  const rightBrace = braceGeo.clone();
  rightBrace.rotateZ(braceAngle);
  rightBrace.translate(halfW / 2, height / 2, 0);
  braceGeoms.push(rightBrace);

  // iron brackets at four post-beam joints (top of each post, both sides of beam)
  const bracketGeo = getGeom('bracket', () => {
    const g = new THREE.BoxGeometry(POST_R * 2 + BRACKET_T * 2, BEAM_H, BRACKET_T);
    return g;
  });
  // left post, front and back of beam
  bracketGeoms.push(bracketGeo.clone().translate(-halfW, height - BEAM_H / 2, BEAM_D / 2 + BRACKET_T / 2));
  bracketGeoms.push(bracketGeo.clone().translate(-halfW, height - BEAM_H / 2, -BEAM_D / 2 - BRACKET_T / 2));
  // right post
  bracketGeoms.push(bracketGeo.clone().translate(halfW, height - BEAM_H / 2, BEAM_D / 2 + BRACKET_T / 2));
  bracketGeoms.push(bracketGeo.clone().translate(halfW, height - BEAM_H / 2, -BEAM_D / 2 - BRACKET_T / 2));

  // bolts through brackets (4 per bracket = 16 total)
  const boltGeo = getGeom('bolt', () =>
    new THREE.CylinderGeometry(BOLT_R, BOLT_R, BEAM_H + BRACKET_T * 2, 6)
  );
  const boltZs = [BEAM_D / 2 + BRACKET_T / 2, -BEAM_D / 2 - BRACKET_T / 2];
  for (const x of [-halfW, halfW]) {
    for (const z of boltZs) {
      // two bolts per bracket (through post)
      boltGeoms.push(boltGeo.clone().translate(x, height - BEAM_H / 2, z));
      boltGeoms.push(boltGeo.clone().translate(x + POST_R * 0.6, height - BEAM_H / 2, z));
    }
  }

  // merge per material
  if (postGeoms.length) parts.push({ geometry: mergeGeoms(postGeoms), materialKey: 'wood' });
  if (beamGeoms.length) parts.push({ geometry: mergeGeoms(beamGeoms), materialKey: 'wood' });
  if (braceGeoms.length) parts.push({ geometry: mergeGeoms(braceGeoms), materialKey: 'wood' });
  if (bracketGeoms.length) parts.push({ geometry: mergeGeoms(bracketGeoms), materialKey: 'iron' });
  if (boltGeoms.length) parts.push({ geometry: mergeGeoms(boltGeoms), materialKey: 'rust' });

  return parts;
}

// ----- lantern ----------------------------------------------------------------
export function lantern({ drop }) {
  const parts = [];
  const chainGeoms = [];
  const cageGeoms = [];
  const glassGeoms = [];
  const flameGeoms = [];
  const hookGeoms = [];

  // hook at y=0 (ceiling): simple bent cylinder, top at y=0
  const hookGeo = getGeom('hook', () => {
    const g = new THREE.CylinderGeometry(0.01, 0.01, 0.07, 4, 1, true); // open tube
    g.rotateX(PI / 2);
    g.translate(0, -0.01, 0.035); // shift down so top of tube is at y=0
    return g;
  });
  hookGeoms.push(hookGeo);

  // chain: 4 links hanging down from hook (reduced for triangle budget)
  const linkGeo = getGeom('chainLink', () => {
    // oval link: torus with fewer segments
    const g = new THREE.TorusGeometry(CHAIN_LINK_W / 2, CHAIN_LINK_R, 4, 6);
    g.scale(1, CHAIN_LINK_H / CHAIN_LINK_W, 1);
    return g;
  });
  let y = -CHAIN_LINK_H / 2;
  for (let i = 0; i < 4; i++) {
    const link = linkGeo.clone();
    if (i % 2 === 1) link.rotateZ(PI / 2); // alternate orientation
    link.translate(0, y, 0);
    chainGeoms.push(link);
    y -= CHAIN_LINK_H * 0.85; // slight overlap
  }

  // cage: iron frame at bottom of chain (wireframe - lines, low triangle count)
  const cageBottom = y + CHAIN_LINK_H * 0.4;
  const cageGeo = getGeom('cage', () => {
    const g = new THREE.BufferGeometry();
    const positions = [];
    // vertical bars (6 instead of 8)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const x = Math.cos(a) * CAGE_R;
      const z = Math.sin(a) * CAGE_R;
      positions.push(x, cageBottom, z, x, cageBottom + CAGE_H, z);
    }
    // top and bottom rings (6 segments)
    for (const yy of [cageBottom, cageBottom + CAGE_H]) {
      for (let i = 0; i < 6; i++) {
        const a1 = (i / 6) * TAU;
        const a2 = ((i + 1) / 6) * TAU;
        positions.push(Math.cos(a1) * CAGE_R, yy, Math.sin(a1) * CAGE_R);
        positions.push(Math.cos(a2) * CAGE_R, yy, Math.sin(a2) * CAGE_R);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return g;
  });
  cageGeoms.push(cageGeo);

  // glass panes (4 sides instead of 8)
  const glassGeo = getGeom('glassPane', () => {
    const g = new THREE.BoxGeometry(CAGE_R * 1.1, CAGE_H - 0.02, GLASS_T);
    return g;
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const pane = glassGeo.clone();
    pane.rotateY(a);
    pane.translate(Math.cos(a) * CAGE_R, cageBottom + CAGE_H / 2, Math.sin(a) * CAGE_R);
    glassGeoms.push(pane);
  }

  // flame: small cone at center of cage (inside the cage)
  const flameY = cageBottom + CAGE_H / 2;
  const flameGeo = getGeom('flame', () =>
    new THREE.ConeGeometry(0.035, FLAME_H, 6)
  );
  flameGeoms.push(flameGeo.clone().translate(0, flameY, 0));

  if (hookGeoms.length) parts.push({ geometry: mergeGeoms(hookGeoms), materialKey: 'iron' });
  if (chainGeoms.length) parts.push({ geometry: mergeGeoms(chainGeoms), materialKey: 'iron' });
  if (cageGeoms.length) parts.push({ geometry: mergeGeoms(cageGeoms), materialKey: 'iron' });
  if (glassGeoms.length) parts.push({ geometry: mergeGeoms(glassGeoms), materialKey: 'glass' });
  if (flameGeoms.length) parts.push({ geometry: mergeGeoms(flameGeoms), materialKey: 'flame' });

  return parts;
}

// ----- rails ------------------------------------------------------------------
export function rails({ length }) {
  const parts = [];
  const railGeoms = [];
  const sleeperGeoms = [];

  const halfL = length / 2;
  const railZ = GAUGE / 2; // rail centers at ±0.45

  // rail profile: I-beam (simplified as box for web + two flanges)
  const railGeo = getGeom(`rail_${length}`, () => {
    const g = new THREE.BufferGeometry();
    const positions = [];
    const indices = [];
    let vi = 0;

    // bottom flange (base)
    const bfW = RAIL_W;
    const bfH = 0.02;
    const bfD = length;
    // top flange (head)
    const tfW = RAIL_W;
    const tfH = 0.025;
    // web
    const webH = RAIL_H - bfH - tfH;
    const webW = RAIL_WEB;

    // Build as three boxes merged
    const flangeGeo = new THREE.BoxGeometry(tfW, tfH, length);
    const baseGeo = new THREE.BoxGeometry(bfW, bfH, length);
    const webGeo = new THREE.BoxGeometry(webW, webH, length);

    const merged = new THREE.BufferGeometry();
    const pos = [];
    // top flange at y = RAIL_H - tfH/2
    flangeGeo.translate(0, RAIL_H - tfH / 2, 0);
    pos.push(...flangeGeo.attributes.position.array);
    // web centered
    webGeo.translate(0, bfH + webH / 2, 0);
    pos.push(...webGeo.attributes.position.array);
    // bottom flange at y = bfH/2
    baseGeo.translate(0, bfH / 2, 0);
    pos.push(...baseGeo.attributes.position.array);
    merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    merged.computeVertexNormals();
    return merged;
  });

  // two rails at x = ±railZ
  railGeoms.push(railGeo.clone().translate(-railZ, 0, 0));
  railGeoms.push(railGeo.clone().translate(railZ, 0, 0));

  // sleepers every SLEEPER_SPACING
  const sleeperGeo = getGeom('sleeper', () =>
    new THREE.BoxGeometry(SLEEPER_W, SLEEPER_H, SLEEPER_D)
  );
  sleeperGeo.translate(0, SLEEPER_H / 2, 0); // bottom at y=0

  const nSleepers = Math.floor(length / SLEEPER_SPACING) + 1;
  for (let i = 0; i < nSleepers; i++) {
    const z = -halfL + i * SLEEPER_SPACING;
    if (z > halfL) break;
    sleeperGeoms.push(sleeperGeo.clone().translate(0, 0, z));
  }

  if (railGeoms.length) parts.push({ geometry: mergeGeoms(railGeoms), materialKey: 'rust' });
  if (sleeperGeoms.length) parts.push({ geometry: mergeGeoms(sleeperGeoms), materialKey: 'wood' });

  return parts;
}

// ----- mineCart ---------------------------------------------------------------
export function mineCart({ load }) {
  const parts = [];
  const bodyGeoms = [];
  const rimGeoms = [];
  const rivetGeoms = [];
  const handleGeoms = [];
  const wheelGeoms = [];
  const spokeGeoms = [];
  const loadGeoms = [];

  // body: tapered tub (frustum) open at top
  const bodyGeo = getGeom('cartBody', () => {
    const g = new THREE.CylinderGeometry(CART_W / 2, CART_W * 0.42, CART_H, 12, 1, true);
    g.translate(0, CART_H / 2, 0);
    return g;
  });
  bodyGeoms.push(bodyGeo);

  // rim: simple cylinder ring at top
  const rimGeo = getGeom('cartRim', () => {
    const g = new THREE.CylinderGeometry(CART_W / 2 + CART_RIM, CART_W / 2 + CART_RIM, CART_RIM, 8, 1, true);
    g.translate(0, CART_H + CART_RIM / 2, 0);
    return g;
  });
  rimGeoms.push(rimGeo);

  // rivets: 12 total (4 rows x 3 around), simple cylinders
  const rivetGeo = getGeom('rivet', () => {
    const g = new THREE.CylinderGeometry(RIVET_R, RIVET_R, 0.012, 6);
    g.translate(0, 0.006, 0);
    return g;
  });
  for (let h = 0; h < 4; h++) {
    const y = CART_H * (0.15 + h * 0.22);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const r = CART_W / 2 * (1 - 0.58 * y / CART_H);
      rivetGeoms.push(rivetGeo.clone().translate(Math.cos(a) * r, y, Math.sin(a) * r));
    }
  }

  // handle at back: simple cylinder
  const handleGeo = getGeom('handle', () => {
    const g = new THREE.CylinderGeometry(HANDLE_R, HANDLE_R, CART_W * 0.5, 8);
    g.rotateZ(PI / 2);
    g.translate(0, CART_H + 0.1, -CART_D / 2);
    return g;
  });
  handleGeoms.push(handleGeo);

  // wheels: 4 wheels at gauge positions, simple cylinders with flange
  const wheelX = GAUGE / 2;
  const wheelZ = CART_D / 2 * 0.7;
  const wheelGeo = getGeom('wheel', () => {
    // wheel with integrated flange (wider cylinder)
    const g = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W + 0.02, 8);
    g.rotateX(PI / 2);
    return g;
  });
  const spokeGeo = getGeom('spoke', () => {
    // simple box for spoke
    const g = new THREE.BoxGeometry(WHEEL_R * 0.8, 0.01, 0.01);
    g.translate(WHEEL_R * 0.4, 0, 0);
    return g;
  });

  for (const x of [-wheelX, wheelX]) {
    for (const z of [-wheelZ, wheelZ]) {
      const wy = RAIL_H + WHEEL_R;
      wheelGeoms.push(wheelGeo.clone().translate(x, wy, z));
      // 4 spokes per wheel
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const s = spokeGeo.clone();
        s.rotateZ(a);
        s.translate(x, wy, z);
        spokeGeoms.push(s);
      }
    }
  }

  // load heap
  if (load !== 'empty') {
    const loadGeo = getGeom(`load_${load}`, () => {
      const g = new THREE.IcosahedronGeometry(CART_W * 0.38, 1);
      const pos = g.attributes.position;
      const newPos = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const noise = (Math.sin(x * 12.9898 + y * 78.233 + z * 45.164) * 43758.5453) % 1;
        const r = 1 + noise * 0.25 - 0.12;
        newPos[i * 3] = x * r;
        newPos[i * 3 + 1] = y * r + 0.15;
        newPos[i * 3 + 2] = z * r;
      }
      g.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
      g.computeVertexNormals();
      return g;
    });
    loadGeo.translate(0, CART_H + CART_W * 0.2, 0);
    loadGeoms.push(loadGeo);
  }

  if (bodyGeoms.length) parts.push({ geometry: mergeGeoms(bodyGeoms), materialKey: 'iron' });
  if (rimGeoms.length) parts.push({ geometry: mergeGeoms(rimGeoms), materialKey: 'iron' });
  if (rivetGeoms.length) parts.push({ geometry: mergeGeoms(rivetGeoms), materialKey: 'rust' });
  if (handleGeoms.length) parts.push({ geometry: mergeGeoms(handleGeoms), materialKey: 'iron' });
  if (wheelGeoms.length) parts.push({ geometry: mergeGeoms(wheelGeoms), materialKey: 'iron' });
  if (spokeGeoms.length) parts.push({ geometry: mergeGeoms(spokeGeoms), materialKey: 'iron' });
  if (loadGeoms.length) {
    const key = load === 'gold' ? 'gold' : 'coal';
    parts.push({ geometry: mergeGeoms(loadGeoms), materialKey: key });
  }

  return parts;
}

// ----- helper: merge geometries ----------------------------------------------
function mergeGeoms(geoms) {
  if (geoms.length === 1) return geoms[0];
  const merged = new THREE.BufferGeometry();
  const pos = [];
  const nor = [];
  const uv = [];
  let idxOffset = 0;
  const indices = [];
  for (const g of geoms) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (u) uv.push(u.getX(i), u.getY(i));
    }
    if (g.index) {
      const ind = g.index.array;
      for (let i = 0; i < ind.length; i++) {
        indices.push(ind[i] + idxOffset);
      }
    } else {
      for (let i = 0; i < p.count; i++) {
        indices.push(idxOffset + i);
      }
    }
    idxOffset += p.count;
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor.length) merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (uv.length) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (indices.length) merged.setIndex(indices);
  merged.computeBoundingBox();
  merged.computeVertexNormals();
  return merged;
}

function countTriangles(geom) {
  if (geom.index) return geom.index.count / 3;
  return geom.attributes.position.count / 3;
}

// export triangle counter for test
export function _triangleCounts({ width = 2, height = 2.5, drop = 1.5, length = 10, load = 'coal' }) {
  const timber = timberSet({ width, height });
  const lan = lantern({ drop });
  const r = rails({ length });
  const cart = mineCart({ load });
  return {
    timberSet: timber.reduce((s, p) => s + countTriangles(p.geometry), 0),
    lantern: lan.reduce((s, p) => s + countTriangles(p.geometry), 0),
    rails: r.reduce((s, p) => s + countTriangles(p.geometry), 0),
    mineCart: cart.reduce((s, p) => s + countTriangles(p.geometry), 0),
  };
}