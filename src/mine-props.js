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
const CHAIN_TOP = 0.04;          // chain starts at y = -CHAIN_TOP
const LINK_PITCH = 0.075;        // target spacing between links
const LINK_R = 0.0135;           // chain link ring radius
const LINK_TUBE = 0.0048;        // chain link tube radius
const RING_R = 0.012;            // ring connecting chain to roof
const RING_TUBE = 0.0045;
const ROOF_R = 0.095;            // pointed roof base radius
const ROOF_H = 0.055;            // pointed roof height
const CAGE_H = 0.16;             // bar cage height
const CAGE_R = 0.075;            // bar cage radius
const BAR_W = 0.012;             // bar width
const GLASS_R = 0.057;           // hexagonal glass tube radius
const BASE_R = 0.078;            // round base radius
const BASE_H = 0.016;            // round base height
const FLAME_OFF = 0.075;         // flame centre above cage bottom
const FLAME_W = 0.035;           // flame width
const FLAME_H = 0.09;            // flame height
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
const CART_RIM = 0.05;        // rim thickness
const CART_WALL = 0.025;      // wall thickness
const WHEEL_R = 0.28;         // wheel radius
const WHEEL_W = 0.06;         // wheel width (tread)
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
  seatY: RAIL_TOP + WHEEL_R + 0.08 + CART_H + CART_RIM + 0.05,  // seat on top of rim
  seatZ: -CART_D * 0.35,
  gauge: GAUGE,
  floorY: RAIL_TOP + WHEEL_R + 0.08,  // cart floor (tub underside)
  axleY: RAIL_TOP + WHEEL_R,          // wheel axle height
};

// lantern vertical layout, shared by lantern() and LANTERN_LIGHT_Y()
// drop = distance from ceiling (y=0) down to the bottom of the chain
function chainLayout(drop) {
  const chainLen = drop - CHAIN_TOP;
  const nLinks = Math.max(2, Math.round(chainLen / LINK_PITCH));
  const pitch = chainLen / nLinks;
  const chainBottomY = -drop;
  const ringY = chainBottomY - RING_R - RING_TUBE;
  const roofApexY = ringY - RING_R - RING_TUBE;
  const cageTop = roofApexY - ROOF_H;
  const cageBottom = cageTop - CAGE_H;
  const flameY = cageBottom + FLAME_OFF;
  return { chainLen, nLinks, pitch, chainBottomY, ringY, roofApexY, cageTop, cageBottom, flameY };
}

// flame light height from ceiling (y=0)
export function LANTERN_LIGHT_Y(drop) {
  return chainLayout(drop).flameY;
}

// ----- materials (singletons) -------------------------------------------------
let _materials = null;
export function materials() {
  if (_materials) return _materials;
  const m = {};
  // wood - warm brown
  m.wood = new THREE.MeshStandardMaterial({
    color: 0x6d5033,
    roughness: 0.85,
    metalness: 0.0,
  });
  // iron - mid grey, matte enough to read without reflections
  m.iron = new THREE.MeshStandardMaterial({
    color: 0x5b5d61,
    roughness: 0.6,
    metalness: 0.35,
  });
  // rust - brown, not orange
  m.rust = new THREE.MeshStandardMaterial({
    color: 0x7a4a2e,
    roughness: 0.8,
    metalness: 0.1,
  });
  // glass - warm clear tint, no transmission (avoids extra render pass)
  m.glass = new THREE.MeshStandardMaterial({
    color: 0xffdca0,
    roughness: 0.1,
    metalness: 0.0,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  // flame - warm emissive-looking solid
  m.flame = new THREE.MeshBasicMaterial({
    color: 0xffb347,
  });
  // coal - near black
  m.coal = new THREE.MeshStandardMaterial({
    color: 0x1c1d21,
    roughness: 0.45,
    metalness: 0.05,
  });
  // gold - deep gold
  m.gold = new THREE.MeshStandardMaterial({
    color: 0xc9962e,
    roughness: 0.35,
    metalness: 0.5,
    emissive: 0x3a2400,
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

// ----- lantern -----------------------------------------------------------------
export function lantern({ drop }) {
  const parts = [];
  const chainGeoms = [];
  const cageGeoms = [];
  const glassGeoms = [];
  const flameGeoms = [];
  const hookGeoms = [];

  const L = chainLayout(drop);

  // ceiling plate at y=0 (top flush with ceiling)
  const plateGeo = getGeom('lanternPlate', () => {
    const g = new THREE.CylinderGeometry(0.045, 0.045, 0.01, 8);
    g.translate(0, -0.005, 0);
    return g;
  });
  hookGeoms.push(plateGeo);

  // stub from plate to hook
  const stubGeo = getGeom('lanternStub', () => {
    const g = new THREE.CylinderGeometry(0.005, 0.005, 0.022, 6);
    g.translate(0, -0.021, 0);
    return g;
  });
  hookGeoms.push(stubGeo);

  // hook: inverted half-torus (arch), centred on the axis
  const hookGeo = getGeom('lanternHook', () => {
    const g = new THREE.TorusGeometry(0.016, 0.005, 3, 6, PI);
    g.translate(0, -CHAIN_TOP, 0);
    return g;
  });
  hookGeoms.push(hookGeo);

  // chain: real oval links, alternating 90 degrees around y
  const linkH = 2 * (LINK_R + LINK_TUBE);
  const stretch = (L.pitch * 1.18) / linkH;
  const linkBase = getGeom(`lanternLink_${L.pitch.toFixed(4)}`, () => {
    const g = new THREE.TorusGeometry(LINK_R, LINK_TUBE, 3, 3);
    g.scale(1, stretch, 1);
    return g;
  });
  for (let i = 0; i < L.nLinks; i++) {
    const y = -CHAIN_TOP - L.pitch / 2 - i * L.pitch;
    const link = linkBase.clone();
    if (i % 2 === 1) link.rotateY(PI / 2);
    link.translate(0, y, 0);
    chainGeoms.push(link);
  }

  // ring below the chain, on the roof apex
  const ringGeo = getGeom(`lanternRing_${drop}`, () => {
    const g = new THREE.TorusGeometry(RING_R, RING_TUBE, 3, 6);
    g.translate(0, L.ringY, 0);
    return g;
  });
  hookGeoms.push(ringGeo);

  // pointed iron roof (cone) under the ring
  const roofGeo = getGeom(`lanternRoof_${drop}`, () => {
    const g = new THREE.ConeGeometry(ROOF_R, ROOF_H, 10);
    g.translate(0, L.roofApexY - ROOF_H / 2, 0);
    return g;
  });
  cageGeoms.push(roofGeo);

  // small finial where roof meets ring is the ring itself; roof eave ring
  const eaveGeo = getGeom(`lanternEave_${drop}`, () => {
    const g = new THREE.TorusGeometry(ROOF_R - 0.004, 0.006, 3, 6);
    g.rotateX(PI / 2);
    g.translate(0, L.cageTop, 0);
    return g;
  });
  cageGeoms.push(eaveGeo);

  // 6 vertical bars
  const barGeo = getGeom('lanternBar', () =>
    new THREE.BoxGeometry(BAR_W, CAGE_H, BAR_W)
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    cageGeoms.push(barGeo.clone().translate(
      Math.cos(a) * CAGE_R, L.cageBottom + CAGE_H / 2, Math.sin(a) * CAGE_R
    ));
  }

  // round base with a rim
  const baseGeo = getGeom(`lanternBase_${drop}`, () => {
    const g = new THREE.CylinderGeometry(BASE_R, BASE_R * 0.92, BASE_H, 8);
    g.translate(0, L.cageBottom - BASE_H / 2, 0);
    return g;
  });
  cageGeoms.push(baseGeo);
  const baseRimGeo = getGeom(`lanternBaseRim_${drop}`, () => {
    const g = new THREE.TorusGeometry(BASE_R - 0.004, 0.008, 3, 8);
    g.rotateX(PI / 2);
    g.translate(0, L.cageBottom - 0.002, 0);
    return g;
  });
  cageGeoms.push(baseRimGeo);

  // glass: one hexagonal tube inside the bars
  const glassGeo = getGeom(`lanternGlass_${drop}`, () => {
    const g = new THREE.CylinderGeometry(GLASS_R, GLASS_R, CAGE_H - 0.03, 6, 1, true);
    g.translate(0, L.cageBottom + CAGE_H / 2, 0);
    return g;
  });
  glassGeoms.push(glassGeo);

  // oil burner: small cylinder with a wick stub
  const burnerGeo = getGeom(`lanternBurner_${drop}`, () => {
    const g = new THREE.CylinderGeometry(0.013, 0.016, 0.03, 6);
    g.translate(0, L.cageBottom + 0.015, 0);
    return g;
  });
  cageGeoms.push(burnerGeo);

  // teardrop flame: lathe profile, bulb at the bottom tapering to a point
  const flameGeo = getGeom(`lanternFlame_${drop}`, () => {
    const pts = [
      new THREE.Vector2(0.001, -FLAME_H / 2),
      new THREE.Vector2(0.0105, -FLAME_H / 2 + 0.013),
      new THREE.Vector2(FLAME_W / 2, -FLAME_H / 2 + 0.033),
      new THREE.Vector2(FLAME_W / 2 - 0.003, -FLAME_H / 2 + 0.052),
      new THREE.Vector2(0.009, FLAME_H / 2 - 0.020),
      new THREE.Vector2(0.0035, FLAME_H / 2 - 0.008),
      new THREE.Vector2(0.001, FLAME_H / 2),
    ];
    const g = new THREE.LatheGeometry(pts, 4);
    g.translate(0, L.flameY, 0);
    return g;
  });
  flameGeoms.push(flameGeo);

  parts.push({ geometry: mergeGeoms(hookGeoms), materialKey: 'iron' });
  parts.push({ geometry: mergeGeoms(chainGeoms), materialKey: 'iron' });
  parts.push({ geometry: mergeGeoms(cageGeoms), materialKey: 'iron' });
  parts.push({ geometry: mergeGeoms(glassGeoms), materialKey: 'glass' });
  parts.push({ geometry: mergeGeoms(flameGeoms), materialKey: 'flame' });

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

// ----- mineCart -------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRectPts(hw, hd, r, seg) {
  const pts = [];
  const corners = [
    { cx: hw - r, cz: hd - r, a0: 0 },
    { cx: -hw + r, cz: hd - r, a0: PI / 2 },
    { cx: -hw + r, cz: -hd + r, a0: PI },
    { cx: hw - r, cz: -hd + r, a0: (3 * PI) / 2 },
  ];
  for (const c of corners) {
    for (let i = 0; i < seg; i++) {
      const a = c.a0 + (i / seg) * (PI / 2);
      pts.push([c.cx + Math.cos(a) * r, c.cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

// loft a series of rounded-rectangle rings into a non-indexed surface.
// rings: [{ y, hw, hd, r }] bottom to top. flip reverses winding (interior walls).
// capBottom / capTop: +1 fan facing up, -1 fan facing down, 0 none.
function loftGeometry(rings, { capBottom = 0, capTop = 0, flip = false } = {}) {
  const seg = 5;
  const P = rings.map((ring) =>
    roundedRectPts(ring.hw, ring.hd, ring.r, seg).map(([x, z]) => [x, ring.y, z])
  );
  const n = P[0].length;
  const pos = [];
  const tri = (a, b, c) => {
    let A = a, B = b, C = c;
    if (flip) { A = c; B = b; C = a; }
    pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
  };
  for (let r = 0; r < P.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = P[r][i], b = P[r][j], c = P[r + 1][j], d = P[r + 1][i];
      tri(a, d, c); tri(a, c, b);
    }
  }
  if (capBottom) {
    const c = [0, P[0][0][1], 0];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (capBottom < 0) tri(c, P[0][i], P[0][j]); else tri(c, P[0][j], P[0][i]);
    }
  }
  if (capTop) {
    const c = [0, P[P.length - 1][0][1], 0];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (capTop > 0) tri(c, P[P.length - 1][i], P[P.length - 1][j]); else tri(c, P[P.length - 1][j], P[P.length - 1][i]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// flat annulus between two rounded-rect rings at the same y, facing up
function annulusGeometry(outer, inner, y) {
  const seg = 5;
  const O = roundedRectPts(outer.hw, outer.hd, outer.r, seg);
  const I = roundedRectPts(inner.hw, inner.hd, inner.r, seg);
  const n = O.length;
  const pos = [];
  const tri = (a, b, c) => pos.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(O[i], I[j], O[j]);
    tri(O[i], I[i], I[j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function cylinderBetween(p0, p1, r, seg) {
  const dir = new THREE.Vector3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), dir.normalize()
  );
  g.applyQuaternion(q);
  g.translate(p0.x, p0.y, p0.z);
  return g;
}

export function mineCart({ load }) {
  const parts = [];
  const ironGeoms = [];
  const rustGeoms = [];
  const loadGeoms = [];

  const floorY = CART.floorY;  // .62 outer bottom of tub
  const axleY = CART.axleY;    // .54
  const topY = floorY + CART_H;
  const rimTop = topY + CART_RIM;
  const slabTop = floorY + 0.08;

  // outer tapered tub, wider at the top, rounded corners
  const outerRingB = { y: floorY, hw: 0.29, hd: 0.425, r: 0.05 };
  const outerRingT = { y: topY, hw: 0.36, hd: 0.525, r: 0.10 };
  ironGeoms.push(loftGeometry([outerRingB, outerRingT], { capBottom: -1 }));

  // interior walls, tapered the same way, open top (rim seals the edge)
  const WALL_T = 0.028;
  const innerRingB = { y: slabTop, hw: outerRingB.hw - WALL_T, hd: outerRingB.hd - WALL_T, r: 0.03 };
  const innerRingT = { y: topY, hw: outerRingT.hw - WALL_T, hd: outerRingT.hd - WALL_T, r: 0.072 };
  ironGeoms.push(loftGeometry([innerRingB, innerRingT], { flip: true }));

  // thick floor slab so the tub reads as a solid from below
  const slab = new THREE.BoxGeometry(0.56, 0.08, 0.83);
  slab.translate(0, floorY + 0.04, 0);
  ironGeoms.push(slab);

  // thick rim: outer wall, inner wall, top annulus
  const rimOut = { hw: outerRingT.hw + 0.035, hd: outerRingT.hd + 0.035, r: outerRingT.r + 0.035 };
  const rimIn = { hw: innerRingT.hw - 0.002, hd: innerRingT.hd - 0.002, r: innerRingT.r - 0.002 };
  ironGeoms.push(loftGeometry([
    { y: topY, ...rimOut }, { y: rimTop, ...rimOut },
  ]));
  ironGeoms.push(loftGeometry([
    { y: topY, ...rimIn }, { y: rimTop, ...rimIn },
  ], { flip: true }));
  ironGeoms.push(annulusGeometry(rimOut, rimIn, rimTop));

  // vertical iron straps on the walls, tilted to the wall rake
  const sideRake = Math.atan2(outerRingT.hw - outerRingB.hw, CART_H);
  const endRake = Math.atan2(outerRingT.hd - outerRingB.hd, CART_H);
  const wallXAt = (y) => outerRingB.hw + (outerRingT.hw - outerRingB.hw) * ((y - floorY) / CART_H);
  const wallZAt = (y) => outerRingB.hd + (outerRingT.hd - outerRingB.hd) * ((y - floorY) / CART_H);
  const strapY = floorY + CART_H * 0.5;
  const strapGeo = new THREE.BoxGeometry(0.014, 0.30, 0.055);
  for (const sx of [-1, 1]) {
    for (const sz of [-0.22, 0.22]) {
      const g = strapGeo.clone();
      g.rotateZ(-sx * sideRake);
      g.translate(sx * (wallXAt(strapY) + 0.004), strapY, sz);
      ironGeoms.push(g);
    }
  }
  const endStrapGeo = new THREE.BoxGeometry(0.055, 0.30, 0.014);
  for (const sz of [-1, 1]) {
    const g = endStrapGeo.clone();
    g.rotateX(sz * endRake);
    g.translate(0, strapY, sz * (wallZAt(strapY) + 0.004));
    ironGeoms.push(g);
  }

  // rivet rows along the straps (3 per strap)
  const rivetGeo = new THREE.ConeGeometry(0.009, 0.012, 4);
  const rivetYs = [strapY - 0.09, strapY, strapY + 0.09];
  for (const sx of [-1, 1]) {
    for (const sz of [-0.22, 0.22]) {
      for (const ry of rivetYs) {
        const g = rivetGeo.clone();
        g.rotateZ(sx > 0 ? -PI / 2 : PI / 2);
        g.translate(sx * (wallXAt(ry) + 0.011), ry, sz);
        rustGeoms.push(g);
      }
    }
  }
  for (const sz of [-1, 1]) {
    for (const ry of rivetYs) {
      const g = rivetGeo.clone();
      g.rotateX(sz > 0 ? PI / 2 : -PI / 2);
      g.translate(0, ry, sz * (wallZAt(ry) + 0.011));
      rustGeoms.push(g);
    }
  }

  // frame under the tub: two longitudinal beams + two cross beams over the axles
  const wheelZs = [-0.36, 0.36];
  for (const sx of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.09, 0.09, 0.82);
    g.translate(sx * 0.30, axleY + 0.035, 0);
    ironGeoms.push(g);
  }
  for (const wz of wheelZs) {
    const g = new THREE.BoxGeometry(GAUGE + 0.05, 0.07, 0.10);
    g.translate(0, axleY + 0.045, wz);
    ironGeoms.push(g);
  }

  // handle on two supports attached to the tub (no floating)
  const handleY = rimTop + 0.16;
  const handleZ = -CART_D / 2 - 0.15;
  const handleHW = CART_W * 0.31;
  ironGeoms.push(cylinderBetween(
    { x: -handleHW, y: rimTop - 0.045, z: -CART_D / 2 + 0.03 },
    { x: -handleHW, y: handleY, z: handleZ },
    0.012, 6
  ));
  ironGeoms.push(cylinderBetween(
    { x: handleHW, y: rimTop - 0.045, z: -CART_D / 2 + 0.03 },
    { x: handleHW, y: handleY, z: handleZ },
    0.012, 6
  ));
  const bar = new THREE.CylinderGeometry(HANDLE_R, HANDLE_R, handleHW * 2, 8);
  bar.rotateZ(PI / 2);
  bar.translate(0, handleY, handleZ);
  ironGeoms.push(bar);

  // axles along x, ends recessed inside the wheels (nothing sticks out)
  const axleGeo = new THREE.CylinderGeometry(AXLE_R, AXLE_R, GAUGE + 0.03, 8);
  axleGeo.rotateZ(PI / 2);
  for (const wz of wheelZs) {
    ironGeoms.push(axleGeo.clone().translate(0, axleY, wz));
  }

  // wheels: open rim ring (20 segments, .05 thick), 6 visible spokes, hub,
  // flange on the inner side of the rail
  const rimW = WHEEL_W / 2;
  const rimPts = [
    new THREE.Vector2(WHEEL_R - 0.05, -rimW),
    new THREE.Vector2(WHEEL_R, -rimW),
    new THREE.Vector2(WHEEL_R, rimW),
    new THREE.Vector2(WHEEL_R - 0.05, rimW),
  ];
  const flangePts = [
    new THREE.Vector2(WHEEL_R - 0.012, -0.008),
    new THREE.Vector2(WHEEL_R + 0.02, -0.008),
    new THREE.Vector2(WHEEL_R + 0.02, 0.008),
    new THREE.Vector2(WHEEL_R - 0.012, 0.008),
  ];
  for (const sx of [-1, 1]) {
    for (const wz of wheelZs) {
      const wx = sx * GAUGE / 2;
      const rim = new THREE.LatheGeometry(rimPts, 20);
      rim.rotateZ(PI / 2);
      rim.translate(wx, axleY, wz);
      ironGeoms.push(rim);
      const flange = new THREE.LatheGeometry(flangePts, 10);
      flange.rotateZ(PI / 2);
      flange.translate(wx - sx * (WHEEL_W / 2 + 0.008), axleY, wz);
      ironGeoms.push(flange);
      const hub = new THREE.CylinderGeometry(0.052, 0.052, WHEEL_W + 0.012, 8);
      hub.rotateZ(PI / 2);
      hub.translate(wx, axleY, wz);
      ironGeoms.push(hub);
      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.BoxGeometry(0.034, 0.178, 0.024);
        spoke.translate(0, 0.141, 0);
        spoke.rotateX((i / 6) * TAU);
        spoke.translate(wx, axleY, wz);
        ironGeoms.push(spoke);
      }
    }
  }

  // load: 20 angular rocks in a heaped pile (deterministic)
  if (load !== 'empty') {
    const rand = mulberry32(load === 'gold' ? 987654 : 123321);
    const rockSeed = load === 'gold' ? 1000 : 2000;
    const extAt = (y) => {
      const t = Math.min(1, Math.max(0, (y - slabTop) / (topY - slabTop)));
      return {
        hw: innerRingB.hw + (innerRingT.hw - innerRingB.hw) * t,
        hd: innerRingB.hd + (innerRingT.hd - innerRingB.hd) * t,
      };
    };
    const layers = [
      { count: 6, y: null, sMin: 0.08, sMax: 0.10, frac: 0.48 }, // bottom, seated on slab
      { count: 6, y: slabTop + 0.145, sMin: 0.065, sMax: 0.085, frac: 0.38 },
      { count: 5, y: slabTop + 0.27, sMin: 0.055, sMax: 0.07, frac: 0.22 },
    ];
    const dStage = [
      { y: rimTop - 0.045, size: 0.05, frac: 0.15, k: 0 },
      { y: rimTop + 0.005, size: 0.05, frac: 0.09, k: 1 },
      { y: rimTop + 0.075, size: 0.055, frac: 0.13, k: 2 },
      { y: rimTop + 0.135, size: 0.055, frac: 0.03, k: 1 },
    ];
    let i = 0;
    const placeRock = (y, size, frac, k, layerOffset) => {
      const seed = rockSeed + i * 7;
      const g = new THREE.IcosahedronGeometry(size, 0);
      const p = g.attributes.position;
      const np = new Float32Array(p.array);
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j), y0 = p.getY(j), z = p.getZ(j);
        const h = Math.sin(x * 12.9898 + y0 * 78.233 + z * 45.164 + seed) * 43758.5453;
        const n = 1 + ((h - Math.floor(h)) - 0.5) * 0.34;
        np[j * 3] = x * n; np[j * 3 + 1] = y0 * n; np[j * 3 + 2] = z * n;
      }
      g.setAttribute('position', new THREE.BufferAttribute(np, 3));
      g.computeVertexNormals();
      g.scale(1, 0.82, 1);
      g.rotateY(rand() * TAU);
      g.computeBoundingBox();
      const a = k * 0.9 + Math.sin(k * 12.9898 + rockSeed) * 0.45 + layerOffset;
      const f = frac * (0.86 + rand() * 0.28);
      const ext2 = extAt(y === null ? slabTop + 0.03 : y);
      let px = Math.cos(a) * f * (ext2.hw + WALL_T);
      let pz = Math.sin(a) * f * (ext2.hd + WALL_T);
      // keep every rock inside the OUTER wall (with tolerance) or above the rim
      const outerHW = ext2.hw + WALL_T, outerHD = ext2.hd + WALL_T;
      const limX = outerHW - 0.002 - size * 1.15;
      const limZ = outerHD - 0.002 - size * 1.15;
      px = Math.max(-Math.max(limX, 0), Math.min(Math.max(limX, 0), px));
      pz = Math.max(-Math.max(limZ, 0), Math.min(Math.max(limZ, 0), pz));
      let py = y;
      if (py === null) {
        py = slabTop - 0.055 - g.boundingBox.min.y;
      }
      g.translate(px, py, pz);
      loadGeoms.push(g);
      i++;
    };
    let li = 0;
    for (const l of layers) {
      for (let k = 0; k < l.count; k++) {
        placeRock(l.y, l.sMin + rand() * (l.sMax - l.sMin), l.frac, k, li * 0.28);
      }
      li++;
    }
    for (let k = 0; k < dStage.length; k++) {
      const d = dStage[k];
      placeRock(d.y, d.size, d.frac, d.k, li * 0.28);
    }
  }

  parts.push({ geometry: mergeGeoms(ironGeoms), materialKey: 'iron' });
  if (rustGeoms.length) parts.push({ geometry: mergeGeoms(rustGeoms), materialKey: 'rust' });
  if (loadGeoms.length) parts.push({ geometry: mergeGeoms(loadGeoms), materialKey: load === 'gold' ? 'gold' : 'coal' });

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