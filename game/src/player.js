// The castaway: where they stand, what they carry, how they gather, eat
// and swing. Movement collides with solid nodes and the shoreline.

import {
  ATTACK_ARC, ATTACK_COOLDOWN, ATTACK_DAMAGE, ATTACK_RANGE, FOOD,
  GATHER_RANGE, GATHER_TIME, NODE_YIELD, PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, STARVE_DAMAGE,
  HUNGER_DRAIN, WORLD_H, WORLD_W,
} from './config.js';
import { clamp, dist } from './random.js';
import { NODE_KINDS, SOLID_KINDS, isLandAt } from './world.js';

export function makePlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 1, // 1 right, -1 left
    moving: false,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    // Inventory counts. Meat is raw until cooked at a campfire.
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cookedBerry: 0, cookedMeat: 0 },
    gathering: null, // { node, t } while a gather channel runs
    swing: 0, // seconds left of the swing animation
    swingCooldown: 0,
    hurtFlash: 0,
    dead: false,
  };
}

/** The node nearest the player within gathering range, or null. */
export function nearestGatherable(player, world) {
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    if (node.hitsLeft <= 0) continue;
    const d = dist(player.x, player.y, node.x, node.y) - node.radius;
    if (d < GATHER_RANGE && d < bestD) {
      best = node;
      bestD = d;
    }
  }
  return best;
}

/**
 * Move the player with a normalized direction for `dt` seconds, sliding
 * around solid nodes and stopping at the water's edge.
 */
export function movePlayer(player, world, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.moving = false;
    player.vx = 0;
    player.vy = 0;
    return;
  }
  player.moving = true;
  const nx = dx / len;
  const ny = dy / len;
  if (nx !== 0) player.facing = nx > 0 ? 1 : -1;
  const step = PLAYER_SPEED * dt;
  tryMove(player, world, nx * step, 0);
  tryMove(player, world, 0, ny * step);
}

function tryMove(player, world, dx, dy) {
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (nx < 40 || nx > WORLD_W - 40 || ny < 40 || ny > WORLD_H - 40) return;
  if (!isLandAt(world, nx, ny)) return;
  for (const node of world.nodes) {
    if (!SOLID_KINDS.has(node.kind) || node.hitsLeft <= 0) continue;
    if (dist(nx, ny, node.x, node.y) < node.radius + PLAYER_RADIUS - 4) return;
  }
  for (const s of world.structures) {
    if (s.kind === 'campfire' && dist(nx, ny, s.x, s.y) < 26) return;
    if (s.kind === 'shelter' && dist(nx, ny, s.x, s.y) < 34) return;
  }
  player.x = nx;
  player.y = ny;
}

/**
 * Start (or keep) gathering the nearest node. Returns a message for the log
 * when a pull completes, or null.
 */
export function gatherTick(player, world, dt, onPulled) {
  const node = nearestGatherable(player, world);
  if (!node) {
    player.gathering = null;
    return null;
  }
  if (!player.gathering || player.gathering.node !== node) {
    player.gathering = { node, t: 0 };
  }
  player.gathering.t += dt;
  if (player.gathering.t < GATHER_TIME) return null;
  player.gathering.t = 0;
  node.hitsLeft -= 1;
  const kind = NODE_KINDS[node.kind];
  player.inv[kind.give] += NODE_YIELD;
  onPulled(kind.give, node);
  if (node.hitsLeft <= 0) player.gathering = null;
  return `${kind.label} gathered`;
}

/** Swing the tool: returns the wolves hit (their ids), for the caller. */
export function swingAt(player, wolves, tx, ty) {
  if (player.swingCooldown > 0 || player.dead) return [];
  player.swingCooldown = ATTACK_COOLDOWN;
  player.swing = 0.28;
  const baseAngle = Math.atan2(ty - player.y, tx - player.x);
  const hit = [];
  for (const wolf of wolves) {
    if (!wolf.alive) continue;
    const d = dist(player.x, player.y, wolf.x, wolf.y);
    if (d > ATTACK_RANGE + 14) continue;
    let da = Math.atan2(wolf.y - player.y, wolf.x - player.x) - baseAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) < ATTACK_ARC / 2) hit.push(wolf);
  }
  return hit;
}

/** Eat one piece of `food` from the inventory. Returns true when eaten. */
export function eatFood(player, food) {
  if (player.inv[food] <= 0 || player.dead) return false;
  player.inv[food] -= 1;
  player.hunger = clamp(player.hunger + FOOD[food], 0, PLAYER_MAX_HUNGER);
  return true;
}

/** Hurt the player; returns true when the hit killed them. */
export function hurtPlayer(player, amount) {
  if (player.dead) return false;
  player.health = clamp(player.health - amount, 0, PLAYER_MAX_HEALTH);
  player.hurtFlash = 0.35;
  if (player.health <= 0) {
    player.dead = true;
    return true;
  }
  return false;
}

/** Heal the player, never above the maximum. */
export function healPlayer(player, amount) {
  player.health = clamp(player.health + amount, 0, PLAYER_MAX_HEALTH);
}

/** Per-frame upkeep: hunger drain, starving damage, cooldown timers. */
export function playerTick(player, dt) {
  if (player.dead) return;
  player.hunger = clamp(player.hunger - HUNGER_DRAIN * dt, 0, PLAYER_MAX_HUNGER);
  if (player.hunger <= 0) {
    player.health = clamp(player.health - STARVE_DAMAGE * dt, 0, PLAYER_MAX_HEALTH);
    if (player.health <= 0) player.dead = true;
  }
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

export { ATTACK_DAMAGE };
