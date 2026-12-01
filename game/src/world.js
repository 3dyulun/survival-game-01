// The island: its shape, its terrain, the things you can gather, and the
// clock that turns day into night. Everything here is built from one seed.

import {
  DAY_LENGTH, DAY_START, NIGHT_START, NODE_COUNTS, WORLD_W, WORLD_H,
} from './config.js';
import { chance, clamp, dist, makeRng, pick, range } from './random.js';

// Node kinds and what gathering one gives you.
export const NODE_KINDS = {
  tree: { give: 'wood', hits: 3, radius: 20, label: 'Palm tree' },
  rock: { give: 'stone', hits: 3, radius: 18, label: 'Rock' },
  bush: { give: 'berry', hits: 2, radius: 16, label: 'Berry bush' },
  fiber: { give: 'fiber', hits: 2, radius: 14, label: 'Fiber grass' },
};

// Which kinds block walking (trunks and boulders) and which you walk through.
export const SOLID_KINDS = new Set(['tree', 'rock']);

/**
 * A fresh island from `seed`: an ellipse of sand and grass in the sea, with
 * gatherable nodes scattered on the grass and a few flowers for looks.
 */
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const rx = WORLD_W / 2 - 130;
  const ry = WORLD_H / 2 - 110;

  // A wobbly ellipse edge: the beach line varies with angle so the island
  // does not look stamped out.
  const edgeWobble = [];
  for (let i = 0; i < 24; i += 1) edgeWobble.push(range(rng, -26, 26));

  const nodes = [];
  let id = 0;
  const place = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const angle = rng() * Math.PI * 2;
      const rr = Math.sqrt(rng());
      const x = cx + Math.cos(angle) * rr * (rx - 90);
      const y = cy + Math.sin(angle) * rr * (ry - 90);
      if (!isLand(x, y)) continue;
      if (dist(x, y, cx, cy) < 120) continue; // keep the landing clearing open
      if (nodes.some((n) => dist(x, y, n.x, n.y) < 64)) continue;
      nodes.push({
        id: id++,
        kind,
        x,
        y,
        hitsLeft: NODE_KINDS[kind].hits,
        radius: NODE_KINDS[kind].radius,
        sway: rng() * Math.PI * 2,
      });
      placed += 1;
    }
  };
  for (const [kind, count] of Object.entries(NODE_COUNTS)) place(kind, count);

  const flowers = [];
  for (let i = 0; i < 26; i += 1) {
    const x = range(rng, 90, WORLD_W - 90);
    const y = range(rng, 90, WORLD_H - 90);
    if (isLand(x, y)) flowers.push({ x, y, hue: pick(rng, ['#e58bb1', '#f2d06b', '#ffffff', '#c9a0f5']) });
  }

  return {
    seed,
    cx, cy, rx, ry,
    edgeWobble,
    nodes,
    flowers,
    // Built things the player crafts: fires, shelters, torches are held.
    structures: [],
    time: DAY_START * DAY_LENGTH, // seconds into the day
    day: 1,
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
  };

  // Is a point on land? Inside the wobbly ellipse.
  function isLand(x, y) {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy < 0.94;
  }
}

/** The island's wobble at an angle, so terrain and shore agree. */
export function edgeRadiusAt(world, angle) {
  const i = Math.floor(((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 24) % 24;
  return world.edgeWobble[i];
}

/** Is a point dry land (inside the island, clear of the surf)? */
export function isLandAt(world, x, y) {
  const dx = (x - world.cx) / world.rx;
  const dy = (y - world.cy) / world.ry;
  return dx * dx + dy * dy < 0.94;
}

/** Is a point on the beach ring (sand between sea and grass)? */
export function isBeachAt(world, x, y) {
  const dx = (x - world.cx) / world.rx;
  const dy = (y - world.cy) / world.ry;
  const d = dx * dx + dy * dy;
  return d >= 0.62 && d < 0.94;
}

/** The fraction of the day that has passed, 0..1. */
export const dayFraction = (world) => (world.time % DAY_LENGTH) / DAY_LENGTH;

/** True while the sun is up (dawn to dusk). */
export function isDay(world) {
  const f = dayFraction(world);
  return f >= DAY_START && f < NIGHT_START;
}

/** True while it is fully dark. */
export function isNight(world) {
  const f = dayFraction(world);
  return f >= NIGHT_START || f < DAY_START;
}

/** 0 at noon, 1 at midnight: how dark the world should look. */
export function darkness(world) {
  const f = dayFraction(world);
  if (f >= DAY_START && f < NIGHT_START) {
    // Day: a gentle dimming toward dusk.
    const t = (f - DAY_START) / (NIGHT_START - DAY_START);
    return 0.12 * t * t;
  }
  if (f >= NIGHT_START) {
    // Dusk into night over the first tenth of the night.
    return clamp((f - NIGHT_START) / 0.08, 0, 1) * 0.82;
  }
  // Night into dawn.
  return 0.82 * (1 - clamp(f / DAY_START, 0, 1));
}

/** A clock reading like "Day 2 — 14:20" for the HUD dial. */
export function clockText(world) {
  const f = dayFraction(world);
  const hours = f * 24;
  const hour = Math.floor(hours) % 24;
  const minute = Math.floor((hours % 1) * 60);
  const pad = (n) => String(n).padStart(2, '0');
  return `Day ${world.day} — ${pad(hour)}:${pad(minute)}`;
}

/**
 * Advance the clock by `dt` seconds. Returns 'dawn' when a new day breaks
 * (so the game can celebrate survival) or 'dusk' when night falls.
 */
export function stepTime(world, dt) {
  const before = dayFraction(world);
  world.time += dt;
  const after = dayFraction(world);
  if (before < DAY_START && after >= DAY_START) {
    world.day += 1;
    world.wolvesSpawnedTonight = 0;
    world.nightAnnounced = false;
    return 'dawn';
  }
  if (before < NIGHT_START && after >= NIGHT_START && !world.nightAnnounced) {
    world.nightAnnounced = true;
    return 'dusk';
  }
  return null;
}

/** A point on the island's edge, for wolves to walk in from. */
export function edgeSpawnPoint(world, rng) {
  const angle = rng() * Math.PI * 2;
  const wob = edgeRadiusAt(world, angle);
  const x = world.cx + Math.cos(angle) * (world.rx + wob - 40);
  const y = world.cy + Math.sin(angle) * (world.ry + wob - 40);
  return { x: clamp(x, 60, WORLD_W - 60), y: clamp(y, 60, WORLD_H - 60) };
}

/** The nearest lit campfire to a point, or null. */
export function nearestLitFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** The nearest shelter to a point within `range`, or null. */
export function nearestShelter(world, x, y, rangePx) {
  for (const s of world.structures) {
    if (s.kind === 'shelter' && dist(x, y, s.x, s.y) <= rangePx) return s;
  }
  return null;
}
