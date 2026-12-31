import * as THREE from 'three';
import { Kit, ball, box, mesh, paint } from './kit.js';
import { mine, rng, addBox } from './world.js';
import { lantern, rails, mineCart, materials, LANTERN_LIGHT_Y } from './mine-props.js';
import { makeVein, veinMaterial } from './mine-veins.js';
import { makeCart, makeTrack } from './mine-cart.js';

const iron = '#464340', timber = '#855336';
const slope = Math.atan2(20, 30);


function sign(text, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * height / width);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#292821';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#c9ab72';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.fillStyle = '#ffe4a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.floor(canvas.height * .64) + 'px Georgia';
  ctx.fillText(text, 512, canvas.height * .52, 930);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
}

export function buildMine(parent, U) {
  const random = rng(731);
  const entrance = new THREE.Group(), interior = new THREE.Group();
  for (const root of [entrance, interior]) {
    root.position.set(mine.x, mine.y, mine.z);
    root.rotation.y = mine.yaw;
    parent.add(root);
  }
  interior.visible = false;
  const mats = materials(), carts = [], lamps = [];
  const lampParts = lantern({ drop: .66 });
  const lampHeight = LANTERN_LIGHT_Y(.66);
  const trackParts = new Map();
  const lanterns = new Map();
  const rockColors = ['#817669', '#83786c', '#786f67', '#91857a', '#706762'];
  function parts(root, pieces, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    for (const part of pieces) {
      const obj = new THREE.Mesh(part.geometry, mats[part.materialKey]);
      obj.receiveShadow = true;
      group.add(obj);
    }
    root.add(group);
    return group;
  }
  function track(root, x, y, z, length) {
    if (!trackParts.has(length)) trackParts.set(length, rails({ length }));
    return parts(root, trackParts.get(length), x, y, z);
  }
  function hang(root, x, y, z) {
    if (!lanterns.has(root)) lanterns.set(root, []);
    lanterns.get(root).push(new THREE.Matrix4().makeTranslation(x, y, z));
    const levelY = root === entrance ? 0 : root.position.y;
    lamps.push(new THREE.Vector3(x, y + levelY + lampHeight, z));
  }
  function boulder(k, x, y, z, rx, ry, rz) {
    k.add(ball(1), rockColors[Math.floor(random() * rockColors.length)], x, y, z, rx, ry, rz,
      { t: 5, dark: .48, r: [random() * .45, random() * .6, random() * .4] });
  }
  function frame(k, y, z, width, height, size) {
    for (const side of [-1, 1]) {
      const x = side * width / 2;
      k.box(timber, x, y - .12, z, size, height + .12, size, { t: 2, dark: .3 });
      k.beam('#956440', [x, y + height - 1.65, z], [x - side * 1.6, y + height - .12, z], size * .48, { n: 8, t: 2 });
      for (const h of [.3, height - .45]) {
        k.box(iron, x, y + h, z, size + .045, .15, size + .045);
        k.add(ball(0), '#988673', x, y + h + .075, z + size / 2 + .03, .055, .055, .04);
      }
    }
    k.box('#986541', 0, y + height - .15, z, width + .95, size, size + .1, { t: 2 });
  }
  // The cut follows the ramp all the way under the hillside. A rock lintel
  // and overlapping outcrops close the roof and the sides of the terrain cut.
  const yard = new Kit();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const size = 1.1 + random() * 2.5;
      const x = 6.1 + size + random() * 7;
      const y = random() * (12 - (x - 6) * .75);
      boulder(yard, side * x, y, -3 - y * .32 + random() * 4, size, size * 1.35, size * 1.5);
    }
    for (let i = 0; i < 45; i++) {
      const r = .08 + random() ** 2 * .7;
      boulder(yard, side * (6 + random() * 6), r * .24, random() * 6, r, r * .7, r * .9);
    }
    const [x, y, z] = mine.toWorld(side * 7.8, 1, 0);
    addBox(x, z, 2.1, 2.6, mine.yaw, y - 1, y + 6);
    yard.box('#665e53', side * 6.25, -.4, -3, 1.25, 6.2, 8, { t: 5 });
    hang(entrance, side * 4, 4.62, 5.77);
  }
  for (let i = 0; i < 34; i++) {
    const x = random() * 16 - 8;
    boulder(yard, x, 7.4 + random() * 2.8, -3.4 - random() * 3, 2 + random(), 2.4, 3.8);
  }
  yard.box('#675d54', 0, 4.82, -3.45, 13, 1.8, 8.3, { t: 5 });
  frame(yard, 0, .87, 11.35, 4.82, .65);
  // A timber snow shed leads the eye from daylight into the descending drift.
  for (const z of [3.2, 5.6]) {
    frame(yard, 0, z, 11.35, 4.82, .52);
    for (const side of [-1, 1]) {
      const [x, y, worldZ] = mine.toWorld(side * 5.675, -z, 0);
      addBox(x, worldZ, .26, .26, mine.yaw, y, y + 4.8);
    }
  }
  for (let i = 0; i < 13; i++) yard.box('#69432e', 0, 5.16, .63 + i * .45, 12.35, .22, .44, { t: 2 });
  for (const side of [-1, 1]) {
    yard.box(timber, side * 5.65, 4.48, 3.1, .41, .32, 6, { t: 2 });
    for (let i = 0; i < 10; i++) {
      yard.box('#674537', side * 5.97, i * .48, 3, .18, .46, 5.6, { t: 2 });
    }
    const [x, y, worldZ] = mine.toWorld(side * 6, -3, 0);
    addBox(x, worldZ, .16, 2.8, mine.yaw, y, y + 4.8);
  }
  for (let i = 0; i < 3; i++) yard.box('#735039', 0, 5.32 + i * .35, 6.14, 12.15, .34, .38, { t: 2 });
  const name = sign('GOLD & COAL MINE', 6.4, .94);
  name.position.set(0, 5.83, 6.35);
  entrance.add(name);
  yard.box('#918678', 0, -.2, 6.5, 3.7, .24, 13, { t: 5 });
  track(entrance, 0, .04, 6.5, 13);
  for (let i = 0; i < 160; i++) {
    const x = (random() < .5 ? 1 : -1) * (1.35 + random() * .95);
    const r = .035 + random() * .12;
    boulder(yard, x, .03, random() * 13, r, r * .65, r);
  }
  entrance.add(mesh(yard, U));
  // Shear the section so the ends stay vertical, flush with the landings.
  function slopeSection(k, color, x, y, z, width, height, length, dx, dz) {
    const geometry = new THREE.BoxGeometry(width, height, length).toNonIndexed();
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      points.setY(i, points.getY(i) + dx * points.getX(i) + dz * points.getZ(i));
    }
    geometry.computeVertexNormals();
    k.add(geometry, color, x, y, z, 1, 1, 1, { t: 5 });
  }
  const ramp = new Kit();
  const inclineLength = Math.hypot(30, 20);
  for (const h of [-.2, mine.height + .2]) {
    slopeSection(ramp, '#827467', 0, -10 + h, -15, 12.6, .4, 30, 0, 2 / 3);
  }
  for (const side of [-1, 1]) {
    slopeSection(ramp, '#817264', side * 6.24, -10 + mine.height / 2, -15, .52, 4.9, 30, 0, 2 / 3);
  }
  track(entrance, 0, -9.98, -15, inclineLength).rotation.x = -slope;
  for (let v = 4; v < 29; v += 5) {
    frame(ramp, -v * 2 / 3, -v, 11.35, 4.25, .34);
    hang(entrance, v % 2 ? 3.5 : -3.5, 4.1 - v * 2 / 3, -v);
  }
  const incline = mesh(ramp, U);
  // Keep the mouth in shadow even when the sun is directly behind the player.
  const colors = incline.geometry.attributes.color;
  const vertices = incline.geometry.attributes.position;
  for (let i = 0; i < colors.count; i++) {
    const shade = vertices.getY(i) - vertices.getZ(i) * 2 / 3 > 3.8 ? .12 : .82;
    colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade);
  }
  // A low fill keeps the track readable between lanterns.
  const rampPaint = paint(U).clone();
  rampPaint.onBeforeCompile = shader => {
    paint(U).onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * vec3(.24,.18,.12);\n#include <opaque_fragment>');
  };
  incline.material = rampPaint;
  entrance.add(incline);
  // Rock faces have a continuous jagged profile, recessed from the collision
  // boundary. Keep the seams flush on a flat strip between the buttresses.
  const lining = paint(U).clone();
  lining.onBeforeCompile = shader => {
    paint(U).onBeforeCompile(shader);
    shader.vertexShader = 'varying vec3 galleryPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ngalleryPos=position;');
    shader.fragmentShader = 'varying vec3 galleryPos;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float station = abs(mod(-galleryPos.z + 16., 32.) - 16.);
      float along = min(length(vec2(galleryPos.x, mod(-galleryPos.z + 6., 12.) - 6.)),
                        length(vec2(station, mod(galleryPos.x + 6., 12.) - 6.)));
      float pool = 1. / (1. + .046 * along * along);
      outgoingLight = outgoingLight * .48 + diffuseColor.rgb * (vec3(.24,.23,.22) + vec3(.91,.55,.3) * pool);
      #include <opaque_fragment>`);
  };
  const oreMeshes = ['gold', 'coal'].map((ore, i) =>
    new THREE.Mesh(makeVein({ ore, length: 7, height: 2.85, seed: 11 + i }), veinMaterial(ore)));
  function seam(root, x, y, z, angle, kind) {
    const ore = oreMeshes[kind].clone();
    ore.position.set(x, y, z);
    ore.rotation.y = angle;
    root.add(ore);
  }
  // A continuous rock skin over the sealed shell. Adjacent triangles share
  // their edge positions, including where the ceiling curves into the walls.
  function rockSkin(k, rows, columns, point, color) {
    const grid = [];
    for (let row = 0; row <= rows; row++) {
      const strip = [];
      for (let col = 0; col <= columns; col++) strip.push(point(col / columns, row / rows));
      grid.push(strip);
    }
    const vertices = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const a = grid[row][col], b = grid[row][col + 1];
        const c = grid[row + 1][col], d = grid[row + 1][col + 1];
        vertices.push(...a, ...c, ...b, ...b, ...c, ...d);
      }
    }
    const surface = new THREE.BufferGeometry();
    surface.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    surface.computeVertexNormals();
    k.add(surface, color, 0, 0, 0, 1, 1, 1, { t: 5 });
  }
  function chamber(k, x, v) {
    // Rounded vault with a broken, layered edge and a higher centre.
    rockSkin(k, 16, 16, (s, t) => {
      const dx = s * 20.6 - 10.3, dz = t * 20.6 - 10.3;
      const rim = Math.max(Math.abs(dx), Math.abs(dz)) / 10.3;
      const y = 7.9 - 2.85 * rim ** 3 - random() * .52 + .18 * Math.sin(dx + dz * .35);
      return [x + dx, y, -v + dz];
    }, '#796c60');
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const width = 1.8 + random() * 1.55;
          boulder(k, x + side * (9.5 + random()), i * 1.15, -v + end * (8.5 + random()),
            width, 1.15 + random(), 1.65 + random() * 1.4);
        }
      }
      for (let i = 0; i < 14; i++) {
        const radius = .22 + random() ** 2 * 1.05;
        boulder(k, x + random() * 17 - 8.5, .15, -v + side * (9.1 + random()),
          radius * 1.5, radius, radius * 1.3);
      }
    }
  }
  function wall(k, x, z, width, length, height = mine.height) {
    k.box('#887a70', x, -.25, z, width, height + .5, length, { t: 5, dark: .32 });
    const across = width > length;
    const span = Math.max(width, length);
    if (span < 3) return;
    const thickness = Math.min(width, length) / 2;
    // Keep a band of exposed rock for ore deposits at eye level.
    for (const side of [-1, 1]) {
      rockSkin(k, 7, Math.ceil(span / 1.45), (s, t) => {
        const y = t * (height + .4) - .2;
        const shoulder = Math.max(0, (y - height + 1.55) / 1.55);
        const foot = Math.max(0, 1 - y / .9);
        const ridge = (.35 + random() * .6) * (shoulder ** 2 + foot ** 2);
        const relief = Math.min(1, Math.min(s, 1 - s) * span) * ridge;
        const offset = side * (thickness - .025 + relief);
        const along = (s - .5) * span;
        return [x + (across ? along : offset), y, z + (across ? offset : along)];
      }, '#847567');
    }
  }
  const decks = [];
  for (const [index, depth] of mine.levels.entries()) {
    const deck = new THREE.Group(), k = new Kit();
    deck.position.y = -depth;
    decks.push(deck);
    interior.add(deck);
    const start = index === 0 ? 30 : 10;
    const floor = (x, v, width, length) => k.box('#998975', x, -.36, -v, width, .36, length, { t: 5 });
    const roof = (x, v, width, length, h = mine.height) => k.box('#706257', x, h, -v, width, .5, length, { t: 5 });
    const lower = mine.stations[index], upper = mine.stations[index - 1];
    // The top floor opens where the ramp starts, the bottom ceiling only
    // where it emerges. Leave clearance for the full gallery height.
    const grade = 20 / 34;
    const opening = (mine.height + .4) / grade;
    // Build the main passage in spans so a crosscut never has a wall across it.
    let edge = start;
    for (const v of [...mine.stations, 126]) {
      const end = v - 6, length = end - edge;
      if (length > 0) {
        const mid = (edge + end) / 2;
        floor(0, mid, 12, length);
        roof(0, mid, 12.6, length);
        for (const side of [-1, 1]) {
          wall(k, side * 6.25, -mid, .5, length);
          if (length >= 12) seam(deck, side * 5.985, 2, -mid, -side * Math.PI / 2, (index + (side > 0 ? 1 : 0)) % 2);
        }
      }
      edge = v + 6;
    }
    wall(k, 0, -120.25, 12.5, .5);
    if (index) wall(k, 0, -9.75, 12.5, .5);
    track(deck, 0, .012, -(start + 120) / 2, 120 - start);
    for (let v = 12; v < 120; v += 6) {
      if (v < start || mine.stations.some(s => Math.abs(v - s) < 6)) continue;
      frame(k, 0, -v, 11.35, 4.3, .36);
      if (v % 12 === 0) hang(deck, 0, 4.13, -v);
    }
    for (const v of mine.stations) {
      const approach = v === 32 && !index;
      for (const side of [-1, 1]) {
        // Leave the central approach, descending slot and lower landing open.
        const x = side * 29;
        floor(x, v - 4.5, 46, 3);
        floor(x, v + 4.5, 46, 3);
        roof(x, v - 4.5, 46, 3);
        roof(x, v + 4.5, 46, 3);
        if (side > 0 && v === lower) {
          const edge = 5 + opening;
          floor((edge + 52) / 2, v, 52 - edge, 6);
        } else floor(x, v, 46, 6);
        if (side > 0 && v === upper) {
          const edge = 39 - opening;
          roof(45.5, v, 13, 6);
          roof((6 + edge) / 2, v, edge - 6, 6);
        } else roof(x, v, 46, 6);
        for (const offset of [-6.25, 6.25]) wall(k, x, -v + offset, 46, .5);
        // High vaulted ore chambers at the ends of the haulage galleries.
        const room = side * 62;
        floor(room, v, 20, 20);
        roof(room, v, 20.5, 20.5, 8);
        for (const dir of [-1, 1]) {
          wall(k, room, -v + dir * 10.25, 20.5, .5, 8);
          wall(k, side * 52, -v + dir * 8, .5, 4, 8);
        }
        wall(k, side * 72.25, -v, .5, 20, 8);
        k.box('#796d63', side * 52, 4.5, -v, .5, 12, 3.5, { t: 5 });
        chamber(k, room, v);
        k.beam(iron, [room, 7.9, -v], [room, 4.55, -v], .045);
        hang(deck, room, 4.55, -v);
        seam(deck, side * 71.97, 2.4, -v, -side * Math.PI / 2, Number(side < 0));
        for (const u of [12, 24, 36, 48]) {
          const down = side > 0 && v === lower && u < 39;
          const up = side > 0 && v === upper && u < 39;
          if (up || down) continue;
          k.push(side * u, 0, -v, Math.PI / 2);
          frame(k, 0, 0, 11.35, 4.3, .35);
          k.pop();
          hang(deck, side * u, 4.13, -v);
        }
      }
      const front = approach ? 30 : v - 6;
      const back = v + 6;
      const span = back - front;
      const mid = (front + back) / 2;
      // Slot starts at u=5, one metre inside the main drift.
      floor(-.5, mid, 11, span);
      roof(-.5, mid, 11, span);
      if (v !== lower) floor(5.5, mid, 1, span);
      roof(5.5, mid, 1, span);
      if (v === lower) {
        floor(5.5, v + 4.5, 1, 3);
        if (!approach) floor(5.5, v - 4.5, 1, 3);
      }
      if (approach) {
        for (const side of [-1, 1]) wall(k, side * 6.15, -27.5, .3, 3);
      }
      if (v === lower) {
        // The rock beside the incline spans the entire space between levels.
        // Its upper and lower edges meet the flat side paths without skylights.
        for (const dir of [-1, 1]) {
          k.box('#807268', 22, -20 + mine.height - .15, -v + dir * 3.2, 34, 20 - mine.height + .3, .4, { t: 5 });
        }
        slopeSection(k, '#907b67', 22, -10.2, -v, 34, .4, 6.1, -grade, 0);
        slopeSection(k, '#75675a', 22, -10 + mine.height + .2, -v, 34, .4, 6.1, -grade, 0);
        // Vertical returns seal the undersides of both landings.
        for (const dir of [-1, 1]) {
          const x = dir < 0 ? 5 : 39;
          k.box('#786d61', x, -20 + mine.height, -v, .2, 20 - mine.height, 6.3, { t: 5 });
        }
        for (let u = 10; u < 39; u += 6) {
          const y = -(u - 5) * 20 / 34;
          k.push(u, y, -v, Math.PI / 2);
          frame(k, 0, 0, 5.65, 4.2, .26);
          k.pop();
          hang(deck, u, y + 4.05, -v);
        }
        const marker = sign('DOWN  ' + (depth + 20) + ' m  →', 3.4, .68);
        marker.position.set(3.35, 3.32, -v - 2.9);
        deck.add(marker);
        k.box(timber, 3.35, 3.63, -v - 2.94, .09, .88, .09);
      }
    }
    const label = sign('LEVEL  ' + (index + 1) + '   /   ' + depth + ' m', 3.65, .64);
    label.position.set(0, 3.69, -40);
    deck.add(label);
    frame(k, 0, -40.15, 11.35, 4.3, .36);
    const rock = mesh(k, U, false);
    rock.material = lining;
    deck.add(rock);
    const path = makeTrack([mine.toWorld(0, start + 2, depth), mine.toWorld(0, 118, depth)]);
    const motion = makeCart(path, { s: 44 - start - 2 });
    const cart = parts(deck, mineCart({ load: 'empty' }), 0, .012, -44);
    carts.push({ motion, cart, depth });
  }
  for (const [root, transforms] of lanterns) {
    for (const part of lampParts) {
      const batch = new THREE.InstancedMesh(part.geometry, mats[part.materialKey], transforms.length);
      transforms.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
      root.add(batch);
    }
  }
  // Limit dynamic lighting to the closest lamps, even in a long gallery.
  const lights = Array.from({ length: 5 }, () => {
    const light = new THREE.PointLight('#ffbb6c', 0, 21, 1.7);
    entrance.add(light);
    return light;
  });
  const eye = new THREE.Vector3();
  function update(pos, camera) {
    const { u, v, depth } = mine.toLocal(pos.x, pos.z, pos.y);
    const near = Math.abs(u) < 115 && v > -65 && v < 165;
    interior.visible = near && (mine.floorAt(u, v, depth) !== null || (Math.abs(u) < 6 && v > -7 && v < 1));
    const visible = interior.visible;
    decks.forEach((deck, i) => { deck.visible = Math.abs(depth - mine.levels[i]) < 22; });
    if (!near) {
      for (const light of lights) light.intensity = 0;
      return;
    }
    entrance.worldToLocal(eye.copy(camera.position));
    lamps.sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye));
    lights.forEach((light, i) => {
      light.position.copy(lamps[i]);
      light.intensity = visible || lamps[i].y > -15 ? (lamps[i].y > 0 ? 20 : 16) : 0;
    });
  }
  return { entrance, interior, carts, update };
}
