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
  floorY: RAIL_TOP + WHEEL_R + 0.08,  // cart floor above axle
  axleY: RAIL_TOP + WHEEL_R,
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