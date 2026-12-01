// Wolves: what comes out of the dark. They stalk the castaway at night,
// hesitate at firelight and torchlight, bite when they get close, and drop
// meat and fiber when driven off.

import {
  FIRE_WOLF_KEEPOUT, TORCH_WOLF_KEEPOUT, WOLF_BITE, WOLF_BITE_COOLDOWN,
  WOLF_HEALTH, WOLF_SPEED, WOLF_SPAWN_MAX, WOLF_SPAWN_PER_NIGHT,
} from './config.js';
import { dist, range } from './random.js';
import { edgeSpawnPoint, nearestLitFire } from './world.js';

let wolfId = 0;

export function makeWolf(x, y) {
  return {
    id: wolfId++,
    x, y,
    hp: WOLF_HEALTH,
    alive: true,
    biteCooldown: 0,
    // 'stalk' closes in; 'circle' paces outside the firelight; 'flee' runs off.
    state: 'stalk',
    wanderAngle: range(Math.random, 0, Math.PI * 2),
    flash: 0,
  };
}

/** How many wolves tonight should bring, growing with the days survived. */
export function wolvesForNight(day) {
  return Math.min(WOLF_SPAWN_PER_NIGHT + Math.max(0, day - 1), WOLF_SPAWN_MAX);
}

/** Bring the night's wolves in from the island's edge. */
export function spawnNightWolves(world, rng, count) {
  const pack = [];
  for (let i = 0; i < count; i += 1) {
    const p = edgeSpawnPoint(world, rng);
    pack.push(makeWolf(p.x, p.y));
  }
  return pack;
}

/** Hurt a wolf; returns true when it dies. */
export function hurtWolf(wolf, amount) {
  if (!wolf.alive) return false;
  wolf.hp -= amount;
  wolf.flash = 0.25;
  if (wolf.hp <= 0) {
    wolf.alive = false;
    return true;
  }
  return false;
}

/**
 * One wolf's step: stalk the player, keep out of firelight and torchlight,
 * bite at close range. Returns 'bite' when it lands a bite (the caller
 * applies the damage), else null.
 */
export function wolfTick(wolf, dt, player, world, hasTorch) {
  if (!wolf.alive) return null;
  if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
  if (wolf.flash > 0) wolf.flash -= dt;

  const dPlayer = dist(wolf.x, wolf.y, player.x, player.y);
  const fire = nearestLitFire(world, wolf.x, wolf.y);
  const fireD = fire ? dist(wolf.x, wolf.y, fire.x, fire.y) : Infinity;
  const torchD = hasTorch ? dPlayer : Infinity;

  // Firelight and torchlight are a wall: pace around the edge instead.
  const blocked = fireD < FIRE_WOLF_KEEPOUT || torchD < TORCH_WOLF_KEEPOUT;
  if (blocked && dPlayer > 70) {
    wolf.state = 'circle';
    wolf.wanderAngle += dt * 0.9;
    const tx = player.x + Math.cos(wolf.wanderAngle) * 150;
    const ty = player.y + Math.sin(wolf.wanderAngle) * 150;
    stepToward(wolf, tx, ty, WOLF_SPEED * 0.55, dt);
    return null;
  }

  wolf.state = 'stalk';
  if (dPlayer > 30) {
    stepToward(wolf, player.x, player.y, WOLF_SPEED, dt);
    return null;
  }
  if (wolf.biteCooldown <= 0 && !player.dead) {
    wolf.biteCooldown = WOLF_BITE_COOLDOWN;
    return 'bite';
  }
  return null;
}

function stepToward(wolf, tx, ty, speed, dt) {
  const d = dist(wolf.x, wolf.y, tx, ty);
  if (d < 1) return;
  wolf.x += ((tx - wolf.x) / d) * speed * dt;
  wolf.y += ((ty - wolf.y) / d) * speed * dt;
}

/** The bite damage a wolf deals. */
export { WOLF_BITE };
