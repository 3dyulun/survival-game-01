// Crafting and the campfire: turning gathered wood, stone and fiber into
// light, safety and cooked food. Every recipe is checked against the
// inventory, and every built thing is a structure on the island.

import {
  DAY_LENGTH, DAY_START, FIRE_FUEL_SECONDS, FIRE_REFUEL_SECONDS, RECIPES,
  SLEEP_HEAL, SLEEP_HUNGER_COST, TORCH_FUEL_SECONDS,
} from './config.js';
import { clamp, dist } from './random.js';
import { nearestShelter, nearestLitFire } from './world.js';

/** Can the player afford this recipe right now? */
export function canCraft(player, name) {
  const recipe = RECIPES[name];
  if (!recipe) return false;
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    if ((player.inv[item] ?? 0) < cost) return false;
  }
  return true;
}

/** What is still missing for a recipe, as "2 wood" style pieces. */
export function missingFor(player, name) {
  const recipe = RECIPES[name];
  const missing = [];
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    const have = player.inv[item] ?? 0;
    if (have < cost) missing.push(`${cost - have} ${item}`);
  }
  return missing;
}

/**
 * Craft `name` beside the player. Campfires and shelters become structures;
 * a torch goes into the player's hand. Returns a message for the log, or
 * null when it cannot be built.
 */
export function craft(player, world, name) {
  if (!canCraft(player, name)) return null;
  const recipe = RECIPES[name];
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    player.inv[item] -= cost;
  }
  if (name === 'torch') {
    player.torchFuel = TORCH_FUEL_SECONDS;
    return 'Torch lit — wolves will keep their distance';
  }
  const spot = findBuildSpot(player, world, name);
  if (name === 'campfire') {
    world.structures.push({ kind: 'campfire', x: spot.x, y: spot.y, fuel: FIRE_FUEL_SECONDS, born: world.time });
    return 'Campfire built — light, warmth, and a place to cook';
  }
  world.structures.push({ kind: 'shelter', x: spot.x, y: spot.y });
  return 'Lean-to shelter built — sleep here to heal';
}

/** A free patch of ground just in front of the player to build on. */
function findBuildSpot(player, world, name) {
  const ahead = player.facing >= 0 ? 1 : -1;
  const reach = name === 'shelter' ? 70 : 56;
  return { x: clamp(player.x + ahead * reach, 60, 1760 - 60), y: player.y };
}

/** Feed the nearest lit campfire one wood for more burn time. */
export function refuelFire(player, world) {
  const fire = nearestLitFire(world, player.x, player.y);
  if (!fire || dist(player.x, player.y, fire.x, fire.y) > 90) return null;
  if (player.inv.wood <= 0) return 'No wood to feed the fire';
  player.inv.wood -= 1;
  fire.fuel += FIRE_REFUEL_SECONDS;
  return 'Fire fed — it burns brighter';
}

/** Cook one raw food at the nearest lit campfire. Returns a log message. */
export function cookAtFire(player, world) {
  const fire = nearestLitFire(world, player.x, player.y);
  if (!fire || dist(player.x, player.y, fire.x, fire.y) > 90) return null;
  if (player.inv.meat > 0) {
    player.inv.meat -= 1;
    player.inv.cookedMeat += 1;
    return 'Cooked meat — a proper meal';
  }
  if (player.inv.berry > 0) {
    player.inv.berry -= 1;
    player.inv.cookedBerry += 1;
    return 'Roasted berries — sweet and filling';
  }
  return 'Nothing raw to cook';
}

/** Sleep in the nearest shelter until dawn. Returns a log message. */
export function sleepInShelter(player, world) {
  const shelter = nearestShelter(world, player.x, player.y, 90);
  if (!shelter) return null;
  if (player.hunger <= SLEEP_HUNGER_COST) return 'Too hungry to sleep — eat first';
  player.hunger = clamp(player.hunger - SLEEP_HUNGER_COST, 0, 100);
  player.health = clamp(player.health + SLEEP_HEAL, 0, 100);
  // Skip the clock to dawn; the day counter moves in stepTime.
  const target = (Math.floor(world.time / DAY_LENGTH) + 1) * DAY_LENGTH + DAY_START * DAY_LENGTH;
  world.time = target;
  world.wolvesSpawnedTonight = 0;
  world.nightAnnounced = false;
  return 'You slept under the lean-to and woke at dawn, rested';
}

/** Burn down campfires and the torch over time. */
export function fuelTick(player, world, dt) {
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt);
  }
  if (player.torchFuel > 0) player.torchFuel = Math.max(0, player.torchFuel - dt);
}

/** Is the player's torch lit right now? */
export function torchLit(player) {
  return (player.torchFuel ?? 0) > 0;
}
