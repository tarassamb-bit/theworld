// Mine layout in local coordinates: u is across the hill, v runs uphill from
// the entrance, and depth is measured down from the portal.
export const MINE_ORIGIN = Object.freeze({ x: -1331, y: 208, z: 356, yaw: .15 });
export const MINE_LEVELS = Object.freeze([20, 40, 60, 80]);
export const MINE_STATIONS = Object.freeze([32, 64, 96]);
export const MINE_CAVERNS = Object.freeze([
  Object.freeze({ level: 40, station: 64, u0: 52, u1: 98, halfV: 14, height: 8 }),
  Object.freeze({ level: 80, station: 96, u0: -98, u1: -52, halfV: 16, height: 10 }),
]);
export const MINE = Object.freeze({
  ...MINE_ORIGIN,
  levels: MINE_LEVELS,
  stations: MINE_STATIONS,
  caverns: MINE_CAVERNS,
  driftHalf: 6,
  crossHalf: 6,
  chamberHalf: 10,
  crossExtent: 62,
  height: 4.5,
  toLocal(x, z, y) {
    const dx = x - this.x, dz = z - this.z;
    return { u: dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw),
      v: -dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw), depth: this.y - y };
  },
  toWorld(u, v, depth) {
    return [this.x + u * Math.cos(this.yaw) - v * Math.sin(this.yaw),
      this.y - depth, this.z - u * Math.sin(this.yaw) - v * Math.cos(this.yaw)];
  },
  cavernAt(u, v) {
    return this.caverns.find(c => u >= c.u0 && u <= c.u1 && Math.abs(v - c.station) <= c.halfV) ?? null;
  },
  floorAt(u, v, depth) {
    const entryDepth = Math.max(0, Math.min(20, v * 20 / 30));
    if (v >= 0 && v <= 30 && Math.abs(u) <= this.driftHalf && depth >= entryDepth - this.height && depth <= entryDepth + .25) return { floorDepth: entryDepth };
    const rampDepth=this.rampFloorAt(u,v);
    if (rampDepth!==null && depth>=rampDepth-this.height && depth<=rampDepth+.25) return {floorDepth:rampDepth};
    for (const level of this.levels) {
      const cavern=this.cavernAt(u,v);
      const inMain = Math.abs(u) <= this.driftHalf && v >= (level === 20 ? 30 : 10) && v <= 120;
      const cross = this.stations.some(s => Math.abs(v - s) <= this.crossHalf && Math.abs(u) <= this.crossExtent);
      const room = this.stations.some(s => Math.abs(v - s) <= this.chamberHalf &&
        Math.abs(u) >= this.crossExtent - this.chamberHalf && Math.abs(u) <= this.crossExtent + this.chamberHalf);
      const ramp = this.rampAt(u, v, depth, level);
      const inCavern=cavern?.level===level;
      if ((inMain || cross || room || inCavern) && depth >= level - (inCavern?cavern.height:this.height) && depth <= level + .25) return { floorDepth: level };
      if (ramp) return ramp.floorDepth;
    }
    return null;
  },
  rampAt(u, v, depth, level) {
    // Broad switchback ramps join adjacent drifts over 34 m, at a 30 degree grade.
    const li = this.levels.indexOf(level);
    if (li >= this.levels.length - 1) return null;
    const u0 = 5, u1 = 39, station = 32 + li * 32;
    if (v < station - 3 || v > station + 3 || u < u0 || u > u1) return null;
    const floorDepth = level + (u - u0) / (u1 - u0) * 20;
    return depth >= floorDepth - this.height && depth <= floorDepth + .25 ? { floorDepth } : null;
  },
  rampFloorAt(u, v) {
    for (let li=0; li<this.levels.length-1; li++) {
      const u0=5, u1=39, station=32+li*32;
      if (v >= station-3 && v <= station+3 && u >= u0 && u <= u1) return this.levels[li]+(u-u0)/(u1-u0)*20;
    }
    return null;
  },
  floorDepthAt(u, v) {
    if (v >= 0 && v <= 30 && Math.abs(u) <= this.driftHalf) return Math.max(0, Math.min(20, v * 20 / 30));
    const ramp=this.rampFloorAt(u,v); if(ramp!==null)return ramp;
    for (const level of this.levels) {
      const cavern=this.cavernAt(u,v);
      if ((Math.abs(u) <= this.driftHalf && v >= (level === 20 ? 30 : 10) && v <= 120) ||
          this.stations.some(s => Math.abs(v - s) <= this.crossHalf && Math.abs(u) <= this.crossExtent) ||
          this.stations.some(s => Math.abs(v - s) <= this.chamberHalf && Math.abs(u) >= this.crossExtent - this.chamberHalf && Math.abs(u) <= this.crossExtent + this.chamberHalf) ||
          cavern?.level===level) return level;
    }
    return null;
  },
  containsBody(x, y, z, radius = .4, height = 1.8) {
    const { u, v, depth } = this.toLocal(x, z, y);
    const fits = floorDepth => y >= this.y-floorDepth-.15 && y+height <= this.y-floorDepth+this.height-.15;
    if (v >= 0 && v <= 30 && Math.abs(u) <= this.driftHalf-radius && fits(Math.max(0,Math.min(20,v*20/30)))) return true;
    const rampDepth=this.rampFloorAt(u,v);
    const onRamp=this.levels.slice(0,-1).some((_,i)=>Math.abs(v-(32+i*32))<=3-radius);
    // The player's center can straddle the ramp start and the level floor.
    // Keep the walkable volume overlapped by one body radius at both ends.
    if (rampDepth!==null && onRamp && u>=5-radius && u<=39+radius && fits(rampDepth)) return true;
    for (const level of this.levels) {
      const cavern=this.cavernAt(u,v), roomHeight=cavern?.level===level?cavern.height:this.height;
      const main = Math.abs(u) <= this.driftHalf-radius && v >= (level===20?30:10)+radius && v <= 120-radius;
      const cross = this.stations.some(s => Math.abs(v-s) <= this.crossHalf-radius && Math.abs(u) <= this.crossExtent+radius);
      const room = this.stations.some(s => Math.abs(v-s) <= this.chamberHalf-radius && Math.abs(u) >= this.crossExtent-this.chamberHalf+radius && Math.abs(u) <= this.crossExtent+this.chamberHalf-radius);
      const bigRoom=cavern?.level===level && u>=cavern.u0+radius && u<=cavern.u1-radius && Math.abs(v-cavern.station)<=cavern.halfV-radius;
      if ((main || cross || room || bigRoom) && y >= this.y-level-.15 && y+height <= this.y-level+roomHeight-.15) return true;
    }
    return false;
  },
});

