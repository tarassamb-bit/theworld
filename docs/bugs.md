# Bug hunt — reading `src/` only (no browser, no game code changes)

Scope: getting in/out of vehicles, bus boarding/riding/leaving, boats at the shore, fly/walk/drive switching, pause, map, photo mode, watch mode, window focus loss, tab in background for minutes, hour slider, midnight events, touch, very high/low fps, long-session memory. Numbers were checked against `src/world-data.js` with small node scripts (see “Evidence”). Ranked worst first. "Not sure" = likely a bug but intent is ambiguous from the code.

## 1. Boats never re-float to the water they are on

`src/player.js:234` (`float()`) positions the boat mesh at `v.level`, which is fixed once at creation (`src/main.js:37`: `v.level = w.waterAt(x, z) > 100 ? w.D.lake.y : 0`) and never updated again — not when sailing (`rideOther`, `src/player.js:199-209` calls `float` every frame), not when entering, not when a wave passes.

What the player does: take the harbor motorboat into the river mouth (world water height there rises from ~1.4 m at the mouth to 49.8 m upstream, 61.87 m at the top — verified from `DATA.river`). Upstream the boat keeps floating at `y = 0` while the river surface is tens of metres above it: the boat sinks out of sight / is buried in the riverbank. The lake boat has the mirror problem: launched at `y = 165`, sail it into the river and it flies far above the island.

Fix: in `float()` set `const wl = w.waterAt(x, z); if (wl > -90) v.level = wl;` (falling back to the old level when on land), or make `rideOther` unconditionally refresh `v.level`.

## 2. Pressing E while flying teleports you into any vehicle within 6 m

`src/player.js:38` (`p.use()`) has no mode check: `if (n.g) { ... p.ride = n; p.mode = 'ride'; ... }`. The fly-mode proximity test in `p.nearest()` (`src/player.js:39`) deliberately uses a 6 m radius (`p.mode === 'fly' ? 6 : 3.4`), and the HUD shows the prompt ("Drive", `src/main.js:157`) while airborne.

What the player does: fly low past a parked car, bike or boat (6 m is generous) and press E — the prompt even says "Drive". The game snaps the camera into the driver's seat and drops the car (now with you in it) out of the sky; it lands and keeps its previous heading/velocity. Bus boarding explicitly requires `me.mode === 'walk'` (`src/buses.js:88`), so the fly-entry path is inconsistent with the bus path.

Fix: in `p.use()` refuse vehicle entry unless `p.mode !== 'fly'` (and arguably unless the player is near the ground); likewise treat "Talk to …" from the air as unavailable or harmless — it currently works too.

## 3. The "barrier" at 6200 m can never save you — the world ends at ~2488 m

`BARRIER_RADIUS = 6200` (`src/player.js:18-20`, duplicated in `src/life.js:7-9`) is applied to flying (`src/player.js:242-249`), walking/swimming (261-269), cars (169-171, 190-192), boats/bikes (212-219) and traffic (`src/life.js:226-233`). But the heightmap is only 4096 × 2816 m, so the playable island is at most `hypot(2048, 1408) ≈ 2488 m` from the centre (verified with node). Beyond that the map is empty: `heightAt()` returns `-46` (`src/world.js:157`) and `waterAt()` returns `0` everywhere, so the visual world is an endless flat ocean.

What the player does: fly seaward (or swim, or sail a boat). Nothing visibly happens at the coast or at the map edge; the game only stops you at 6200 m — after roughly 3.7 km of open-ocean flying (≈30 s at 130 m/s with Shift) you suddenly hit an invisible wall and `p.vel` is zeroed. The intended bound ("you can't leave the world") is enforced a factor of 2.5 beyond the world edge, in a place no player should be.

Fix: set `BARRIER_RADIUS` from the map extent (≈2480 m, or `Math.hypot(W, L) / 2` minus a margin), or clamp `x/z` to the heightmap and put the player back in the sea at low height.

## 4. Watch mode abandons your vehicle (not sure)

`startWatch` (`src/main.js:106`) does not check whether you are driving/riding (`flyT` checks only `transit.riding`, `src/main.js:83`). Press V or the Watch button while driving a car or riding the bus: the camera leaves your seat and orbits a resident while `me.update` still runs (the car rolls to a stop with no driver; the bus keeps rolling its route with you aboard, unseen, and the fly/drive seat is lost). Escape/E returns the camera, but the world moved on without you. It is consistent "time keeps running" behaviour, which is why this is marked not sure — but for a bus in particular the player has silently travelled to another stop while watching a stranger.

Fix: make `startWatch` (and `$('wjoin')`-style flows) exit the vehicle first when `me.ride` (or `transit.riding`), like `me.fly` does.

## 5. Photo mode freezes your vehicle wherever it is (not sure)

`startPhoto` (`src/main.js:117`) does not check the vehicle either, and `step()` sets `dt = 0` while `photo` is set (`src/main.js:136`). Press P while driving: the car stops dead in place — even mid-air, even at 130 km/h — until you leave the camera. Time "stops", which is the stated purpose of the photo camera, so this is intended-looking but it also strands the vehicle with whatever velocity it had and it resumes only when you press P/Escape again. Marked not sure.

Fix: call `use()`-style leave (or `transit.leave()`) in `startPhoto`, or at least document it.

## 6. Tab in background for minutes → "0 frames per second" for ~2 s

`frame()` (`src/main.js:132-133`) computes `raw = (ms - last) / 1000` unclamped for the fps window: `acc += raw` even though `step()` is clamped to `.05`. After any backgrounded tab (rAF paused) `acc` holds minutes of "time", `n` is tiny, so `f ≈ 0` and the corner shows "0 frames per second" for the next 2 s. (Auto-quality is protected by `!document.hidden && f > 3`, so it won't downgrade — this is cosmetic plus slightly misleading info.)

Fix: clamp `acc += Math.min(raw, .05)` (or skip the fps sample when `raw > 1`).

## 7. Map can be opened during photo mode; time is frozen behind it (not sure)

`KeyM` is deliberately allowed through the pause gate (`src/main.js:88`: `if (paused && !['KeyM','Escape'].includes(e.code)) return;`), and `startPhoto` does not block it. Press M while in the photo camera: the map opens (pausing the world, `dt = 0`) while the photo state and its camera persist behind it; the HUD clock/residents freeze, the photo controls (`#cam`) stay visible over the map, and closing the map (M/Escape) returns you to a frozen world. No corruption, but the two modes are not meant to coexist. Marked not sure.

Fix: in `KEYS.KeyM`, or `open()`, refuse to open the map while `photo` is set (closing the photo first is fine).

## 8. Camera stays slightly pitched down after riding the bus

At board time the bus sets `me.cam.pitch = .05` (`src/buses.js:104`); on leave (`src/buses.js:89-94`) it restores `me.cam.first` but never the pitch, so after the first bus ride your view stays tilted down (default is `.22`) until something else sets the pitch (map travel sets `C.pitch = .18`, `playing` sets `.2` only at `play()`). Subtle but permanent after bus ride #1.

Fix: save and restore `me.cam.pitch` alongside `first` in `use()`/`leave()`.

## 9. Two-finger pinch zoom on touch is dead code

`let stick = null, look = null, pinch = 0; const pts = new Map();` (`src/main.js:91`) — `pinch` and `pts` are never read. On touch devices two simultaneous pointers are handled as one stick (left 42%) plus one look (`src/main.js:92-93`), and there is no pinch gesture anywhere; wheel zoom exists for mouse only. Whether pinch-to-zoom was promised is not stated in `index.html` (no "pinch" text), so this is marked not sure — but the declared variables show it was intended and never wired up.

Fix: implement pinch on two `look`/stick pointers (distance ratio → `C.dist`) or delete the dead variables.

## 10. "Talk to …" works from the air — the prompt and the action both fire mid-flight

`p.nearest()` in fly mode uses a 6 m radius (`src/player.js:39`), and `p.use()` (`src/player.js:38`) returns a person object when the nearest thing has no `.g`, which `use()` (`src/main.js:81`) turns into `say(p)` — with no floor on how far above the ground you are (only the horizontal distance is weighted). Pressing E while flying over a market produces a conversation bubble with someone 6 m below you; the person talks back normally. Same class of issue as #2, but harmless in effect.

Fix: when `p.mode === 'fly'` treat `p.use()` results as unavailable (or require altitude < ~3 m / `p.air < .5`).

## 11. Map travel from a moving bus teleports you to the *previous* stop first — silently

`travel()` (`src/main.js:58`), `mc.onclick` (71) and the bus buttons (61-70) all call `transit.leave()` when `transit.riding`. `leave()` (`src/buses.js:89-94`) drops the player at `ride.stops[ride.index]` — i.e. the stop you last departed (or the one where the bus currently waits), potentially far behind your actual position — and only afterwards does `me.goto(dest)` fire, so the intermediate teleport is usually invisible. If anything ever consumes position between those two calls (it doesn't today), this is a latent bug; and while waiting mid-route with `requested` set, clicking any pin does leave+goto, which is correct behaviour by accident. Marked not sure; listing it because the map is in scope.

Fix: make `transit.leave()` take an optional skip-teleport flag (e.g. `leave(silent)`) so travel can detach without bouncing the player backward.

## 12. After a photo session, `cam.fov` can stay zoomed (e.g. 10°) for up to a second

`photoCam()` sets `cam.fov = photo.fov` every frame (`src/main.js:119`). On `endPhoto()` (`src/main.js:118`) nothing resets `cam.fov`; the normal update path (`src/player.js:283`) lerps it back toward 58 only if the difference exceeds `.1`, at `dt * 3` — a photo taken at zoom 10 stays a 10° telescope for roughly a second after you leave the camera, which reads as "the world is tiny/broken" right when you return to it.

Fix: in `endPhoto()`, snap or reset `cam.fov` to 58 (and `cam.updateProjectionMatrix()`).

---

Evidence (node):

- River water height: `DATA.river` descends 61.87 → 0.04 m along its length (max 61.87 at the head; ~0–8 m in the navigable lower reaches) — `src/world-data.js`, checked directly.
- Island extent: `nx × cell = 4096 m`, `nz × cell = 2816 m`; corner distance from centre `hypot(2048, 1408) ≈ 2488 m` — matches `heightAt()`'s `-46` fallback outside the grid (`src/world.js:157`).
- `BARRIER_RADIUS` is hard-coded to `6400 − 200 = 6200` in two files, independent of the map size.
- No game code was changed; nothing was run in the browser; the server on :1000 was left alone.

Not covered (assigned elsewhere, or verified clean): mine, cars-on-water, sand, sound, screen layout, resident AI/day schedule, movement speed, buildings, rendering.
