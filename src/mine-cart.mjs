const FIXED_STEP = 1 / 120;
const MAX_DT = 0.1;
const GRAVITY = 9.81;
const ROLLING_RESISTANCE = 0.02;
const MAX_SPEED = 9;
const MAX_GRADE = Math.sin(Math.PI / 6);
const THRUST_FORCE = GRAVITY * Math.sin(Math.PI / 6) * 1.5;
const BRAKE_FORCE = GRAVITY * Math.sin(Math.PI / 6) * 1.1;
const BUMPER_START = 0.5;
const BUMPER_SPRING = 80;
const BUMPER_DAMPER = 12;
const ENTER_DISTANCE = 2.2;
const ENTER_MAX_SPEED = 0.5;
const WHEEL_RADIUS = 0.28;

function toVec3(p) {
  if (Array.isArray(p)) return { x: p[0], y: p[1], z: p[2] };
  return { x: p.x, y: p.y, z: p.z };
}

function vec3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

function add(a, b) {
  return vec3(a.x + b.x, a.y + b.y, a.z + b.z);
}

function sub(a, b) {
  return vec3(a.x - b.x, a.y - b.y, a.z - b.z);
}

function mul(a, s) {
  return vec3(a.x * s, a.y * s, a.z * s);
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
  return vec3(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x
  );
}

function len(a) {
  return Math.sqrt(dot(a, a));
}

function norm(a) {
  const l = len(a);
  return l > 0 ? mul(a, 1 / l) : vec3(0, 0, 0);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function angleBetween(a, b) {
  return Math.acos(clamp(dot(norm(a), norm(b)), -1, 1));
}

function makeTrack(points, { closed = false, radius = 3 } = {}) {
  if (!points || points.length < 2) {
    throw new Error('Need at least 2 points');
  }

  const pts = points.map(toVec3);
  const segments = [];

  function pointAt(i) {
    return pts[i % pts.length];
  }

  const numSegments = closed ? pts.length : pts.length - 1;

  // Single forward pass: compute each segment with straightStart from previous arcEnd
  let straightStart = pointAt(0);
  let firstPoint = straightStart;

  for (let i = 0; i < numSegments; i++) {
    const p0 = pointAt(i);
    const p1 = pointAt(i + 1);
    const hasNext = closed || i < numSegments - 1;
    const p2 = hasNext ? pointAt(i + 2) : p1;

    const v01 = sub(p1, p0);
    const v12 = hasNext ? sub(p2, p1) : v01;
    const l01 = len(v01);
    const l12 = len(v12);

    if (l01 === 0) continue;

    const dir01 = norm(v01);
    const dir12 = hasNext ? norm(v12) : dir01;

    const angle = hasNext ? angleBetween(dir01, dir12) : 0;
    const canRound = hasNext && angle > 0.01 && angle < Math.PI - 0.01;

    const availLen = len(sub(p1, straightStart));

    let straightLen = availLen;
    let arcLen = 0;
    let arcCenter = null;
    let arcStart = null;
    let arcEnd = null;
    let arcAxis = null;
    let arcDir = 1;

    if (canRound) {
      const maxRadius = Math.min(availLen, l12) * 0.5;
      const rMax = Math.min(radius, maxRadius);
      const tanHalf = Math.tan(angle / 2);
      const straightCut = rMax * tanHalf;

      const maxCut = availLen * 0.5;
      const cut = Math.min(straightCut, maxCut);

      if (cut > 0 && cut < availLen && cut < l12) {
        straightLen = availLen - cut;
        const r = cut / tanHalf;
        arcLen = r * angle;

        const n = norm(cross(dir01, dir12));
        arcAxis = n;
        arcDir = dot(cross(dir01, dir12), n) > 0 ? 1 : -1;

        arcStart = add(straightStart, mul(dir01, straightLen));
        arcEnd = add(p1, mul(dir12, cut));
        arcCenter = add(arcStart, mul(cross(arcAxis, dir01), r));
      }
    }

    if (arcLen === 0) {
      arcEnd = p1;
    }

    segments.push({
      p0,
      p1,
      straightStart,
      dir: dir01,
      straightLen,
      arcLen,
      arcCenter,
      arcStart,
      arcEnd,
      arcAxis,
      arcDir,
    });

    straightStart = arcEnd;
  }

  // For closed track, ensure the last segment's arcEnd connects to first point
  if (closed && segments.length > 1) {
    const last = segments[segments.length - 1];
    const first = segments[0];
    const firstPoint = first.p0;

    // Check if last segment's arcEnd matches firstPoint
    const gap = len(sub(last.arcEnd, firstPoint));
    if (gap > 0.001) {
      // Adjust last segment to end exactly at firstPoint
      const p0 = last.p0;
      const p1 = firstPoint;
      const p2 = first.p1;
      const straightStart = last.straightStart;

      const v01 = sub(p1, p0);
      const v12 = sub(p2, p1);
      const l01 = len(v01);
      const l12 = len(v12);
      const dir01 = norm(v01);
      const dir12 = norm(v12);
      const angle = angleBetween(dir01, dir12);
      const canRound = angle > 0.01 && angle < Math.PI - 0.01;

      const availLen = len(sub(p1, straightStart));

      let straightLen = availLen;
      let arcLen = 0;
      let arcCenter = null;
      let arcStart = null;
      let arcEnd = null;
      let arcAxis = null;
      let arcDir = 1;

      if (canRound) {
        const maxRadius = Math.min(availLen, l12) * 0.5;
        const rMax = Math.min(radius, maxRadius);
        const tanHalf = Math.tan(angle / 2);
        const straightCut = rMax * tanHalf;
        const maxCut = availLen * 0.5;
        const cut = Math.min(straightCut, maxCut);

        if (cut > 0 && cut < availLen && cut < l12) {
          straightLen = availLen - cut;
          const r = cut / tanHalf;
          arcLen = r * angle;
          const n = norm(cross(dir01, dir12));
          arcAxis = n;
          arcDir = dot(cross(dir01, dir12), n) > 0 ? 1 : -1;
          arcStart = add(straightStart, mul(dir01, straightLen));
          arcEnd = firstPoint;
          arcCenter = add(arcStart, mul(cross(arcAxis, dir01), r));
        }
      }

      if (arcLen === 0) {
        arcEnd = firstPoint;
      }

      last.straightLen = straightLen;
      last.arcLen = arcLen;
      last.arcCenter = arcCenter;
      last.arcStart = arcStart;
      last.arcEnd = arcEnd;
      last.arcAxis = arcAxis;
      last.arcDir = arcDir;
    }

    // First segment starts at firstPoint
    first.straightStart = firstPoint;

    // Recompute first segment with correct straightStart
    const p0 = first.p0;
    const p1 = first.p1;
    const p2 = segments[1].p1;
    const straightStart = firstPoint;

    const v01 = sub(p1, p0);
    const v12 = sub(p2, p1);
    const l01 = len(v01);
    const l12 = len(v12);
    const dir01 = norm(v01);
    const dir12 = norm(v12);
    const angle = angleBetween(dir01, dir12);
    const canRound = angle > 0.01 && angle < Math.PI - 0.01;

    const availLen = len(sub(p1, straightStart));

    let straightLen = availLen;
    let arcLen = 0;
    let arcCenter = null;
    let arcStart = null;
    let arcEnd = null;
    let arcAxis = null;
    let arcDir = 1;

    if (canRound) {
      const maxRadius = Math.min(availLen, l12) * 0.5;
      const rMax = Math.min(radius, maxRadius);
      const tanHalf = Math.tan(angle / 2);
      const straightCut = rMax * tanHalf;
      const maxCut = availLen * 0.5;
      const cut = Math.min(straightCut, maxCut);

      if (cut > 0 && cut < availLen && cut < l12) {
        straightLen = availLen - cut;
        const r = cut / tanHalf;
        arcLen = r * angle;
        const n = norm(cross(dir01, dir12));
        arcAxis = n;
        arcDir = dot(cross(dir01, dir12), n) > 0 ? 1 : -1;
        arcStart = add(straightStart, mul(dir01, straightLen));
        arcEnd = add(p1, mul(dir12, cut));
        arcCenter = add(arcStart, mul(cross(arcAxis, dir01), r));
      }
    }

    if (arcLen === 0) {
      arcEnd = p1;
    }

    first.straightStart = straightStart;
    first.straightLen = straightLen;
    first.arcLen = arcLen;
    first.arcCenter = arcCenter;
    first.arcStart = arcStart;
    first.arcEnd = arcEnd;
    first.arcAxis = arcAxis;
    first.arcDir = arcDir;
  }

  // Compute startS and totalLength
  let totalLength = 0;
  for (const seg of segments) {
    seg.startS = totalLength;
    totalLength += seg.straightLen + seg.arcLen;
  }

  function at(s) {
    s = clamp(s, 0, totalLength);
    let seg = segments[0];
    for (const s2 of segments) {
      if (s >= s2.startS) seg = s2;
      else break;
    }

    const localS = s - seg.startS;
    const segEnd = seg.straightLen + seg.arcLen;

    if (localS >= segEnd) {
      if (seg === segments[segments.length - 1]) {
        localS = segEnd;
      } else {
        return at(s);
      }
    }

    if (localS < seg.straightLen || seg.arcLen === 0) {
      const pos = add(seg.straightStart, mul(seg.dir, clamp(localS, 0, seg.straightLen)));
      const forward = seg.dir;
      const up = vec3(0, 1, 0);
      const right = cross(forward, up);
      const trueUp = norm(cross(right, forward));
      const grade = -forward.y;
      return { pos, forward, up: trueUp, grade };
    } else {
      const arcS = localS - seg.straightLen;
      const startVecRaw = sub(seg.arcStart, seg.arcCenter);
      const endVecRaw = sub(seg.arcEnd, seg.arcCenter);
      const startVec = norm(startVecRaw);
      const endVec = norm(endVecRaw);
      const totalAngle = angleBetween(startVec, endVec);
      const theta = (arcS / seg.arcLen) * totalAngle * seg.arcDir;

      const r = len(startVecRaw);
      const axis = seg.arcAxis;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const rotated = add(
        mul(startVec, cosT),
        add(mul(cross(axis, startVec), sinT), mul(axis, dot(axis, startVec) * (1 - cosT)))
      );

      const pos = add(seg.arcCenter, mul(rotated, r));
      const crossProd = cross(axis, rotated);
      const crossLen = len(crossProd);
      let tangent;
      if (crossLen < 1e-10 || isNaN(crossLen)) {
        tangent = mul(norm(cross(axis, startVec)), seg.arcDir);
      } else {
        tangent = mul(norm(crossProd), seg.arcDir);
      }
      const forward = tangent;
      const up = vec3(0, 1, 0);
      const right = cross(forward, up);
      const trueUp = norm(cross(right, forward));
      const grade = -forward.y;
      return { pos, forward, up: trueUp, grade };
    }
  }

  function nearest(pos) {
    pos = toVec3(pos);
    let bestS = 0;
    let bestDist = Infinity;

    for (const seg of segments) {
      const v = sub(pos, seg.straightStart);
      const proj = dot(v, seg.dir);
      const clampedProj = clamp(proj, 0, seg.straightLen);
      const closestStraight = add(seg.straightStart, mul(seg.dir, clampedProj));
      const d = len(sub(pos, closestStraight));
      if (d < bestDist) {
        bestDist = d;
        bestS = seg.startS + clampedProj;
      }

      if (seg.arcLen > 0) {
        const centerToPos = sub(pos, seg.arcCenter);
        const r = len(sub(seg.arcStart, seg.arcCenter));
        const projR = len(centerToPos);
        if (projR > 0.001) {
          const dirToPos = mul(centerToPos, 1 / projR);
          const startVec = norm(sub(seg.arcStart, seg.arcCenter));
          const endVec = norm(sub(seg.arcEnd, seg.arcCenter));
          const angleStart = Math.acos(clamp(dot(startVec, dirToPos), -1, 1));
          const angleEnd = Math.acos(clamp(dot(endVec, dirToPos), -1, 1));
          const totalAngle = angleBetween(startVec, endVec);
          if (angleStart <= totalAngle + 0.01 && angleEnd <= totalAngle + 0.01) {
            const closest = add(seg.arcCenter, mul(dirToPos, r));
            const d2 = len(sub(pos, closest));
            if (d2 < bestDist) {
              bestDist = d2;
              const arcAngle = angleStart * seg.arcDir;
              bestS = seg.startS + seg.straightLen + (arcAngle / totalAngle) * seg.arcLen;
            }
          }
        }
      }
    }

    if (totalLength > 0) {
      const first = segments[0];
      const d0 = len(sub(pos, first.straightStart));
      if (d0 < bestDist) {
        bestDist = d0;
        bestS = 0;
      }
      const last = segments[segments.length - 1];
      const lastEnd = last.arcLen > 0 ? last.arcEnd : add(last.straightStart, mul(last.dir, last.straightLen));
      const d1 = len(sub(pos, lastEnd));
      if (d1 < bestDist) {
        bestDist = d1;
        bestS = totalLength;
      }
    }

    return { s: clamp(bestS, 0, totalLength), distance: bestDist };
  }

  return Object.freeze({
    get length() { return totalLength; },
    at,
    nearest,
  });
}

function makeCart(track, { s = 0 } = {}) {
  let state = { s: clamp(s, 0, track.length), v: 0, wheelAngle: 0 };
  let lastRattle = 0;
  let accumulator = 0;

  function update(dt, { throttle = 0, brake = false } = {}) {
    dt = clamp(dt, 0, MAX_DT);
    throttle = clamp(throttle, -1, 1);
    accumulator += dt;

    while (accumulator >= FIXED_STEP) {
      step(FIXED_STEP, throttle, brake);
      accumulator -= FIXED_STEP;
    }
  }

  function step(dt, throttle, brake) {
    const { pos, forward, grade } = track.at(state.s);
    const gravityAlong = GRAVITY * grade;
    let rolling = 0;
    if (state.v > 0) rolling = Math.min(ROLLING_RESISTANCE * GRAVITY, state.v / dt);
    else if (state.v < 0) rolling = Math.max(-ROLLING_RESISTANCE * GRAVITY, state.v / dt);
    let thrust = throttle * THRUST_FORCE;

    let brakeAccel = 0;
    if (brake) {
      thrust = 0;
      brakeAccel = -BRAKE_FORCE * (state.v >= 0 ? 1 : -1);
      if (Math.abs(state.v) < 0.001) {
        brakeAccel = -gravityAlong;
      }
    }

    const accel = gravityAlong - rolling * (state.v >= 0 ? 1 : -1) + thrust + brakeAccel;
    state.v += accel * dt;

    if (state.v > MAX_SPEED) state.v = MAX_SPEED;
    if (state.v < -MAX_SPEED) state.v = -MAX_SPEED;

    if (brake && Math.abs(state.v) < 0.001) {
      state.v = 0;
    }

    if (brake && Math.abs(state.v) < 0.001) {
      state.v = 0;
    }

    const ds = state.v * dt;
    let newS = state.s + ds;

    const bumperZone = BUMPER_START;
    if (newS < 0) {
      const overshoot = -newS;
      const bumperForce = -BUMPER_SPRING * overshoot - BUMPER_DAMPER * state.v;
      state.v += bumperForce * dt;
      newS = 0;
      if (state.v < 0) state.v = 0;
    } else if (newS > track.length) {
      const overshoot = newS - track.length;
      const bumperForce = -BUMPER_SPRING * overshoot - BUMPER_DAMPER * state.v;
      state.v += bumperForce * dt;
      newS = track.length;
      if (state.v > 0) state.v = 0;
    } else if (newS < bumperZone && state.v < 0) {
      const overshoot = bumperZone - newS;
      const bumperForce = -BUMPER_SPRING * overshoot - BUMPER_DAMPER * state.v;
      state.v += bumperForce * dt;
    } else if (newS > track.length - bumperZone && state.v > 0) {
      const overshoot = newS - (track.length - bumperZone);
      const bumperForce = -BUMPER_SPRING * overshoot - BUMPER_DAMPER * state.v;
      state.v += bumperForce * dt;
    }

    state.s = clamp(newS, 0, track.length);
    state.wheelAngle += Math.abs(ds) / WHEEL_RADIUS;

    const speedRatio = Math.abs(state.v) / MAX_SPEED;
    const gradeRatio = Math.abs(grade) / MAX_GRADE;
    lastRattle = clamp(speedRatio * 0.6 + gradeRatio * 0.4, 0, 1);
  }

  function pose() {
    const { pos, forward, up, grade } = track.at(state.s);
    const heading = Math.atan2(-forward.x, -forward.z);
    const pitch = Math.asin(clamp(-forward.y, -1, 1));
    return { position: pos, heading, pitch, wheelAngle: state.wheelAngle };
  }

  function canEnter(playerPos) {
    const { pos } = track.at(state.s);
    const dist = len(sub(toVec3(playerPos), pos));
    return dist <= ENTER_DISTANCE && Math.abs(state.v) <= ENTER_MAX_SPEED;
  }

  function exitSide(isFree) {
    const { pos, forward, up } = track.at(state.s);
    const right = norm(cross(forward, up));
    const offset = 1.5;

    const leftPos = add(pos, mul(right, -offset));
    const rightPos = add(pos, mul(right, offset));

    const leftFree = isFree(leftPos.x, leftPos.y, leftPos.z);
    const rightFree = isFree(rightPos.x, rightPos.y, rightPos.z);

    if (leftFree && !rightFree) return { side: 'left', position: leftPos };
    if (rightFree && !leftFree) return { side: 'right', position: rightPos };
    if (leftFree && rightFree) return { side: 'right', position: rightPos };
    return null;
  }

  function rattle() {
    return lastRattle;
  }

  function getState() {
    return { s: state.s, v: state.v };
  }

  function setState(newState) {
    if (newState.s !== undefined) state.s = clamp(newState.s, 0, track.length);
    if (newState.v !== undefined) state.v = newState.v;
    if (newState.wheelAngle !== undefined) state.wheelAngle = newState.wheelAngle;
  }

  return Object.freeze({
    update,
    pose,
    canEnter,
    exitSide,
    rattle,
    getState,
    setState,
    get track() { return track; },
  });
}

export { makeTrack, makeCart };