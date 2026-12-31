// Mine props: timber set, lantern, rails, mine cart
// Units: metres, y up, origin on floor in middle, forward +z
// Each function returns [{geometry, materialKey}] with geometry merged per material

import * as THREE from '../vendor/three.module.js';

const PI = Math.PI;
const TAU = PI * 2;

// ----- geometry cache ---------------------------------------------------------
const cache = new Map();
function getGeom(key, factory) {
  if (!cache.has(key)) {
    let g = factory();
    if (g.index) g = g.toNonIndexed();
    g.computeBoundingBox();
    cache.set(key, g);
  }
  // Always return a clone so callers can transform without mutating cache
  return cache.get(key).clone();
}

// ----- shared constants -------------------------------------------------------
const POST_R = 0.16;          // post radius (thicker, slightly irregular)
const BRACE_R = 0.04;         // brace radius
const BEAM_H = 0.18;          // beam height
const BEAM_D = 0.22;          // beam depth (into screen)
const BRACKET_T = 0.025;      // bracket thickness
const BOLT_R = 0.018;         // bolt radius
const CHAIN_LINK_R = 0.01;    // chain link tube radius
const CHAIN_LINK_W = 0.04;    // chain link width
const CHAIN_LINK_H = 0.06;    // chain link height
const CAGE_R = 0.11;          // cage radius
const CAGE_H = 0.22;          // cage height
const GLASS_T = 0.008;        // glass thickness
const FLAME_H = 0.12;         // flame height
const RAIL_H = 0.16;          // rail height (top of rail head)
const RAIL_BASE_H = 0.03;     // rail base flange height
const RAIL_WEB_H = 0.10;      // rail web height
const RAIL_HEAD_H = 0.03;     // rail head height
const RAIL_W = 0.07;          // rail flange width
const RAIL_WEB = 0.016;       // rail web thickness
const SLEEPER_W = 1.5;        // sleeper width (across rails)
const SLEEPER_D = 0.22;       // sleeper depth (along rail)
const SLEEPER_H = 0.10;       // sleeper height
const GAUGE = 0.9;            // rail gauge (centre to centre)
const SLEEPER_SPACING = 0.7;  // sleeper spacing
const CART_W = 0.72;          // cart body width (at top)
const CART_D = 1.05;          // cart body depth
const CART_H = 0.42;          // cart body height
const CART_RIM = 0.04;        // rim thickness
const CART_WALL = 0.025;      // wall thickness
const WHEEL_R = 0.28;         // wheel radius
const WHEEL_W = 0.06;         // wheel width (tread)
const WHEEL_FLANGE_W = 0.02;  // flange extra width
const SPOKE_R = 0.012;        // spoke radius
const RIVET_R = 0.007;        // rivet radius
const HANDLE_R = 0.01;        // handle radius
const AXLE_R = 0.035;         // axle radius

// rail top (where wheel sits) = sleeper top + rail base + web + head
const RAIL_TOP = SLEEPER_H + RAIL_BASE_H + RAIL_WEB_H + RAIL_HEAD_H;

// exported cart constants
export const CART = {
  width: CART_W,
  depth: CART_D,
  height: CART_H,
  wheelRadius: WHEEL_R,
  seatY: RAIL_TOP + WHEEL_R + CART_H + CART_RIM + 0.05,  // seat on top of rim
  seatZ: -CART_D * 0.35,
  gauge: GAUGE,
  floorY: RAIL_TOP + WHEEL_R + CART_WALL,  // cart floor above axle
  axleY: RAIL_TOP + WHEEL_R,
};

// flame light height from ceiling (y=0)
export function LANTERN_LIGHT_Y(drop) {
  // links: n = ceil(drop / (CHAIN_LINK_H * 0.85))
  const n = Math.max(1, Math.ceil(drop / (CHAIN_LINK_H * 0.85)));
  const chainLen = n * CHAIN_LINK_H * 0.85;
  const hookTop = 0;  // hook top at y=0
  const cageBottom = hookTop - chainLen + CHAIN_LINK_H * 0.4;
  const flameCenter = cageBottom + CAGE_H * 0.5;
  return flameCenter;
}

// ----- materials (singletons) -------------------------------------------------
let _materials = null;
export function materials() {
  if (_materials) return _materials;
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
  // glass - transparent, no transmission (avoids extra render pass)
  m.glass = new THREE.MeshStandardMaterial({
    color: 0x88ccff,
    roughness: 0.1,
    metalness: 0.0,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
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
  _materials = m;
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
  // slightly irregular: 12 sides with radius variation
  const postGeo = getGeom(`post_${postH}`, () => {
    const g = new THREE.CylinderGeometry(POST_R, POST_R, postH, 12);
    // add slight irregularity to radius
    const pos = g.attributes.position;
    const newPos = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.sqrt(x * x + z * z);
      if (r > 0.001) {
        // deterministic variation based on angle and height
        const angle = Math.atan2(z, x);
        const hNorm = (y + postH / 2) / postH;
        const variation = 0.95 + 0.1 * Math.sin(angle * 7 + hNorm * 5);
        const scale = variation;
        newPos[i * 3] = x * scale;
        newPos[i * 3 + 1] = y;
        newPos[i * 3 + 2] = z * scale;
      } else {
        newPos[i * 3] = x;
        newPos[i * 3 + 1] = y;
        newPos[i * 3 + 2] = z;
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
    g.computeVertexNormals();
    return g;
  });
  // factory returns centered at origin, bottom at y=-postH/2, top at y=postH/2
  // we need bottom at y=0, so translate up by postH/2
  postGeoms.push(postGeo.clone().translate(-halfW, postH / 2, 0));
  postGeoms.push(postGeo.clone().translate(halfW, postH / 2, 0));

  // cap beam spanning between posts, underside at y=height
  const beamLen = width + POST_R * 2; // beam extends to post outer faces
  const beamGeo = getGeom(`beam_${beamLen}`, () =>
    new THREE.BoxGeometry(beamLen, BEAM_H, BEAM_D)
  );
  // beam center at y = height - BEAM_H/2
  beamGeoms.push(beamGeo.clone().translate(0, height - BEAM_H / 2, 0));

  // corner braces: from post at 70% height to beam 0.8m from post
  const braceStartY = postH * 0.7;
  const braceEndY = height - BEAM_H / 2; // beam center
  const braceEndX = halfW - 0.8; // 0.8m from post center toward center
  for (const side of [-1, 1]) {
    const x0 = side * halfW;
    const y0 = braceStartY;
    const x1 = side * braceEndX;
    const y1 = braceEndY;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx); // angle from x-axis
    const braceGeo = getGeom(`brace_${len.toFixed(3)}`, () =>
      new THREE.CylinderGeometry(BRACE_R, BRACE_R, len, 8)
    );
    // cylinder along y, rotate to align with brace
    // rotate around z to point from (x0,y0) to (x1,y1)
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const brace = braceGeo.clone();
    // cylinder is along y, we want it along the brace vector
    // rotate around z by (angle - PI/2) to align y-axis with brace
    brace.rotateZ(angle - PI / 2);
    brace.translate(midX, midY, 0);
    braceGeoms.push(brace);
  }

  // iron brackets at four post-beam joints (top of each post, both sides of beam)
  const bracketGeo = getGeom('bracket', () => {
    const g = new THREE.BoxGeometry(POST_R * 2 + BRACKET_T * 2, BEAM_H, BRACKET_T);
    return g;
  });
  const bracketY = height - BEAM_H / 2;
  const bracketZs = [BEAM_D / 2 + BRACKET_T / 2, -BEAM_D / 2 - BRACKET_T / 2];
  for (const x of [-halfW, halfW]) {
    for (const z of bracketZs) {
      bracketGeoms.push(bracketGeo.clone().translate(x, bracketY, z));
    }
  }

  // bolts through brackets (2 per bracket = 8 total)
  const boltGeo = getGeom('bolt', () =>
    new THREE.CylinderGeometry(BOLT_R, BOLT_R, BEAM_H + BRACKET_T * 2, 6)
  );
  for (const x of [-halfW, halfW]) {
    for (const z of bracketZs) {
      boltGeoms.push(boltGeo.clone().translate(x, bracketY, z));
      boltGeoms.push(boltGeo.clone().translate(x + POST_R * 0.7, bracketY, z));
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

  // hook at y=0 (ceiling): bent rod, top at y=0
  const hookGeo = getGeom('hook', () => {
    const g = new THREE.CylinderGeometry(0.01, 0.01, 0.07, 4, 1, true);
    g.rotateX(PI / 2);
    g.translate(0, -0.01, 0.035);
    return g;
  });
  hookGeoms.push(hookGeo);

  // chain: simple cylinder (fixed triangles, represents chain links)
  // number of links follows drop for LANTERN_LIGHT_Y calculation
  const nLinks = Math.max(1, Math.ceil(drop / (CHAIN_LINK_H * 0.85)));
  const chainLen = nLinks * CHAIN_LINK_H * 0.85;
  const chainGeo = getGeom('chain', () => {
    // thin cylinder for chain
    const g = new THREE.CylinderGeometry(CHAIN_LINK_R, CHAIN_LINK_R, chainLen, 4, 1, true);
    g.translate(0, -chainLen / 2, 0);
    return g;
  });
  chainGeoms.push(chainGeo);

  // cage: real bars and rings (boxes) - reduced to 4 bars and 4 ring segments
  const cageBottom = -chainLen + CHAIN_LINK_H * 0.4;
  const barW = 0.012;
  const barD = 0.012;
  // vertical bars (4)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const x = Math.cos(a) * CAGE_R;
    const z = Math.sin(a) * CAGE_R;
    const barGeo = getGeom(`cageBar_${i}`, () =>
      new THREE.BoxGeometry(barW, CAGE_H, barD)
    );
    cageGeoms.push(barGeo.clone().translate(x, cageBottom + CAGE_H / 2, z));
  }
  // top and bottom rings (4 segments each, as thin boxes)
  for (const yy of [cageBottom, cageBottom + CAGE_H]) {
    for (let i = 0; i < 4; i++) {
      const a1 = (i / 4) * TAU;
      const a2 = ((i + 1) / 4) * TAU;
      const x1 = Math.cos(a1) * CAGE_R;
      const z1 = Math.sin(a1) * CAGE_R;
      const x2 = Math.cos(a2) * CAGE_R;
      const z2 = Math.sin(a2) * CAGE_R;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const angle = Math.atan2(z2 - z1, x2 - x1);
      const ringGeo = getGeom(`cageRing_${yy}_${i}`, () =>
        new THREE.BoxGeometry(len, barW, barD)
      );
      const ring = ringGeo.clone();
      ring.rotateY(angle);
      ring.translate(cx, yy, cz);
      cageGeoms.push(ring);
    }
  }

  // glass panes (4 sides)
  const glassGeo = getGeom('glassPane', () => {
    const g = new THREE.BoxGeometry(CAGE_R * 1.15, CAGE_H - 0.02, GLASS_T);
    return g;
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const pane = glassGeo.clone();
    pane.rotateY(a);
    pane.translate(Math.cos(a) * CAGE_R, cageBottom + CAGE_H / 2, Math.sin(a) * CAGE_R);
    glassGeoms.push(pane);
  }

  // flame: small cone at center of cage
  const flameY = cageBottom + CAGE_H * 0.5;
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
  const railX = GAUGE / 2; // rail centers at ±0.45

  // rail profile: I-beam built from three boxes, properly indexed
  const railGeo = getGeom(`rail_${length}`, () => {
    const flangeGeo = new THREE.BoxGeometry(RAIL_W, RAIL_HEAD_H, length);
    const webGeo = new THREE.BoxGeometry(RAIL_WEB, RAIL_WEB_H, length);
    const baseGeo = new THREE.BoxGeometry(RAIL_W, RAIL_BASE_H, length);

    // position components
    flangeGeo.translate(0, RAIL_BASE_H + RAIL_WEB_H + RAIL_HEAD_H / 2, 0);
    webGeo.translate(0, RAIL_BASE_H + RAIL_WEB_H / 2, 0);
    baseGeo.translate(0, RAIL_BASE_H / 2, 0);

    // convert to non-indexed for proper merging
    const g = new THREE.BufferGeometry();
    const pos = [];
    const nor = [];
    for (const comp of [flangeGeo, webGeo, baseGeo]) {
      const np = comp.toNonIndexed();
      pos.push(...np.attributes.position.array);
      if (np.attributes.normal) nor.push(...np.attributes.normal.array);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.computeVertexNormals();
    return g;
  });

  // two rails at x = ±railX, sitting on sleepers (y = SLEEPER_H)
  railGeoms.push(railGeo.clone().translate(-railX, SLEEPER_H, 0));
  railGeoms.push(railGeo.clone().translate(railX, SLEEPER_H, 0));

  // sleepers every SLEEPER_SPACING
  const sleeperGeo = getGeom('sleeper', () =>
    new THREE.BoxGeometry(SLEEPER_W, SLEEPER_H, SLEEPER_D)
  );
  // sleeper bottom at y=0, so translate up by SLEEPER_H/2
  const nSleepers = Math.floor(length / SLEEPER_SPACING) + 1;
  for (let i = 0; i < nSleepers; i++) {
    const z = -halfL + i * SLEEPER_SPACING;
    if (z > halfL) break;
    sleeperGeoms.push(sleeperGeo.clone().translate(0, SLEEPER_H / 2, z));
  }

  if (railGeoms.length) parts.push({ geometry: mergeGeoms(railGeoms), materialKey: 'rust' });
  if (sleeperGeoms.length) parts.push({ geometry: mergeGeoms(sleeperGeoms), materialKey: 'wood' });

  return parts;
}

export { RAIL_TOP };

// ----- mineCart ---------------------------------------------------------------
export function mineCart({ load }) {
  const parts = [];
  const bodyGeoms = [];
  const rimGeoms = [];
  const rivetGeoms = [];
  const handleGeoms = [];
  const wheelGeoms = [];
  const spokeGeoms = [];
  const hubGeoms = [];
  const axleGeoms = [];
  const loadGeoms = [];

  // body: RECTANGULAR tub (closed bottom, visible wall thickness, thick rim)
  const bodyY = CART.floorY; // cart floor Y

  // floor (bottom plate)
  const floorGeo = getGeom('cartFloor', () =>
    new THREE.BoxGeometry(CART_W - CART_WALL * 2, CART_WALL, CART_D - CART_WALL * 2)
  );
  bodyGeoms.push(floorGeo.clone().translate(0, bodyY + CART_WALL / 2, 0));

  // four walls
  const wallH = CART_H - CART_WALL;
  const frontGeo = getGeom('cartFront', () =>
    new THREE.BoxGeometry(CART_W - CART_WALL * 2, wallH, CART_WALL)
  );
  bodyGeoms.push(frontGeo.clone().translate(0, bodyY + CART_WALL + wallH / 2, -CART_D / 2 + CART_WALL / 2));

  const backGeo = getGeom('cartBack', () =>
    new THREE.BoxGeometry(CART_W - CART_WALL * 2, wallH, CART_WALL)
  );
  bodyGeoms.push(backGeo.clone().translate(0, bodyY + CART_WALL + wallH / 2, CART_D / 2 - CART_WALL / 2));

  const leftGeo = getGeom('cartLeft', () =>
    new THREE.BoxGeometry(CART_WALL, wallH, CART_D - CART_WALL * 2)
  );
  bodyGeoms.push(leftGeo.clone().translate(-CART_W / 2 + CART_WALL / 2, bodyY + CART_WALL + wallH / 2, 0));

  const rightGeo = getGeom('cartRight', () =>
    new THREE.BoxGeometry(CART_WALL, wallH, CART_D - CART_WALL * 2)
  );
  bodyGeoms.push(rightGeo.clone().translate(CART_W / 2 - CART_WALL / 2, bodyY + CART_WALL + wallH / 2, 0));

  // rim: thick top frame around the tub
  const rimH = CART_RIM;
  const rimOuterW = CART_W + rimH * 2;
  const rimOuterD = CART_D + rimH * 2;
  const rimFrontGeo = getGeom('rimFront', () =>
    new THREE.BoxGeometry(rimOuterW, rimH, rimH)
  );
  rimGeoms.push(rimFrontGeo.clone().translate(0, bodyY + CART_H + rimH / 2, -CART_D / 2 - rimH / 2));
  const rimBackGeo = getGeom('rimBack', () =>
    new THREE.BoxGeometry(rimOuterW, rimH, rimH)
  );
  rimGeoms.push(rimBackGeo.clone().translate(0, bodyY + CART_H + rimH / 2, CART_D / 2 + rimH / 2));
  const rimLeftGeo = getGeom('rimLeft', () =>
    new THREE.BoxGeometry(rimH, rimH, rimOuterD - rimH * 2)
  );
  rimGeoms.push(rimLeftGeo.clone().translate(-CART_W / 2 - rimH / 2, bodyY + CART_H + rimH / 2, 0));
  const rimRightGeo = getGeom('rimRight', () =>
    new THREE.BoxGeometry(rimH, rimH, rimOuterD - rimH * 2)
  );
  rimGeoms.push(rimRightGeo.clone().translate(CART_W / 2 + rimH / 2, bodyY + CART_H + rimH / 2, 0));

  // rivets on walls: 2 rows x 3 per wall = 24 total (reduced)
  const rivetGeo = getGeom('rivet', () => {
    const g = new THREE.CylinderGeometry(RIVET_R, RIVET_R, CART_WALL + 0.002, 4);
    g.translate(0, (CART_WALL + 0.002) / 2, 0);
    return g;
  });
  const rivetRows = 2;
  const rivetCols = 3;
  for (let row = 0; row < rivetRows; row++) {
    const ry = bodyY + CART_WALL + wallH * (0.25 + row * 0.5);
    for (let i = 0; i < rivetCols; i++) {
      const rx = -CART_W / 2 + CART_WALL + (CART_W - CART_WALL * 2) * (i + 0.5) / rivetCols;
      rivetGeoms.push(rivetGeo.clone().translate(rx, ry, -CART_D / 2 + CART_WALL / 2));
      rivetGeoms.push(rivetGeo.clone().translate(rx, ry, CART_D / 2 - CART_WALL / 2));
    }
    for (let i = 0; i < rivetCols; i++) {
      const rz = -CART_D / 2 + CART_WALL + (CART_D - CART_WALL * 2) * (i + 0.5) / rivetCols;
      rivetGeoms.push(rivetGeo.clone().translate(-CART_W / 2 + CART_WALL / 2, ry, rz));
      rivetGeoms.push(rivetGeo.clone().translate(CART_W / 2 - CART_WALL / 2, ry, rz));
    }
  }

  // handle at back: simple cylinder
  const handleGeo = getGeom('handle', () => {
    const g = new THREE.CylinderGeometry(HANDLE_R, HANDLE_R, CART_W * 0.5, 6);
    g.rotateZ(PI / 2);
    g.translate(0, bodyY + CART_H + CART_RIM + 0.05, -CART_D / 2 - CART_RIM - HANDLE_R);
    return g;
  });
  handleGeoms.push(handleGeo);

  // axles: two axles along x at wheel positions
  const axleGeo = getGeom('axle', () =>
    new THREE.CylinderGeometry(AXLE_R, AXLE_R, GAUGE + 0.1, 6)
  );
  axleGeo.rotateZ(PI / 2);
  const wheelZs = [-CART_D / 2 * 0.7, CART_D / 2 * 0.7];
  for (const z of wheelZs) {
    axleGeoms.push(axleGeo.clone().translate(0, CART.axleY, z));
  }

  // wheels: 4 wheels at gauge positions - SIMPLIFIED
  // wheel: simple cylinder (tread) + 4 spokes + hub (no flange to save tris)
  const wheelSegs = 8;
  const wheelGeo = getGeom('wheel', () => {
    // simple cylinder for tread
    const g = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W, wheelSegs);
    g.rotateZ(PI / 2); // axle along x
    return g;
  });
  const hubGeo = getGeom('wheelHub', () => {
    const g = new THREE.CylinderGeometry(AXLE_R * 1.5, AXLE_R * 1.5, WHEEL_W * 0.6, 6);
    g.rotateZ(PI / 2);
    return g;
  });
  const spokeGeo = getGeom('spoke', () => {
    // box from hub to rim
    const len = WHEEL_R - AXLE_R * 1.5;
    const g = new THREE.BoxGeometry(len, SPOKE_R * 2, SPOKE_R * 2);
    g.translate(len / 2, 0, 0);
    return g;
  });

  for (const x of [-GAUGE / 2, GAUGE / 2]) {
    for (const z of wheelZs) {
      wheelGeoms.push(wheelGeo.clone().translate(x, CART.axleY, z));
      hubGeoms.push(hubGeo.clone().translate(x, CART.axleY, z));
      // 4 spokes
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const s = spokeGeo.clone();
        s.rotateX(a);
        s.translate(x, CART.axleY, z);
        spokeGeoms.push(s);
      }
    }
  }

  // load: 8 angular rocks (reduced from 16)
  if (load !== 'empty') {
    const nRocks = 8;
    for (let i = 0; i < nRocks; i++) {
      const seed = i * 7 + (load === 'gold' ? 1000 : 2000);
      const size = 0.06 + ((seed * 13) % 100) / 100 * 0.06; // 0.06-0.12
      const rockGeo = getGeom(`load_${load}_rock_${i}`, () => {
        // detail 0 = 20 faces = 20 tris
        const g = new THREE.IcosahedronGeometry(size, 0);
        const pos = g.attributes.position;
        const newPos = new Float32Array(pos.count * 3);
        for (let j = 0; j < pos.count; j++) {
          const x = pos.getX(j);
          const y = pos.getY(j);
          const z = pos.getZ(j);
          const noise = (Math.sin(x * 12.9898 + y * 78.233 + z * 45.164 + seed) * 43758.5453) % 1;
          const r = 1 + noise * 0.4 - 0.2;
          newPos[j * 3] = x * r;
          newPos[j * 3 + 1] = y * r;
          newPos[j * 3 + 2] = z * r;
        }
        g.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
        g.computeVertexNormals();
        return g;
      });
      const rx = ((seed * 17) % 100) / 100 * (CART_W - CART_WALL * 2) * 0.6 - (CART_W - CART_WALL * 2) * 0.3;
      const rz = ((seed * 23) % 100) / 100 * (CART_D - CART_WALL * 2) * 0.6 - (CART_D - CART_WALL * 2) * 0.3;
      const ry = bodyY + CART_WALL + size + ((seed * 29) % 100) / 100 * (CART_H - CART_WALL * 2 - size * 2);
      loadGeoms.push(rockGeo.clone().translate(rx, ry, rz));
    }
  }

  if (bodyGeoms.length) parts.push({ geometry: mergeGeoms(bodyGeoms), materialKey: 'iron' });
  if (rimGeoms.length) parts.push({ geometry: mergeGeoms(rimGeoms), materialKey: 'iron' });
  if (rivetGeoms.length) parts.push({ geometry: mergeGeoms(rivetGeoms), materialKey: 'rust' });
  if (handleGeoms.length) parts.push({ geometry: mergeGeoms(handleGeoms), materialKey: 'iron' });
  if (wheelGeoms.length) parts.push({ geometry: mergeGeoms(wheelGeoms), materialKey: 'iron' });
  if (spokeGeoms.length) parts.push({ geometry: mergeGeoms(spokeGeoms), materialKey: 'iron' });
  if (hubGeoms.length) parts.push({ geometry: mergeGeoms(hubGeoms), materialKey: 'iron' });
  if (axleGeoms.length) parts.push({ geometry: mergeGeoms(axleGeoms), materialKey: 'iron' });
  if (loadGeoms.length) {
    const key = load === 'gold' ? 'gold' : 'coal';
    parts.push({ geometry: mergeGeoms(loadGeoms), materialKey: key });
  }

  return parts;
}

// ----- helper: merge geometries ----------------------------------------------
function mergeGeoms(geoms) {
  if (geoms.length === 1) {
    // Return a clone to avoid mutating cached geometry
    return geoms[0].clone();
  }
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