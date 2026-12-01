// Castaway Isle — tuning constants. One place for every number the rest of
// the game reads, so balance lives here and nowhere else.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The island is a world of this size in pixels; the camera follows the player.
export const WORLD_W = 1760;
export const WORLD_H = 1280;
export const TILE = 32;

// A full day lasts this long in seconds: long bright days, short tense nights.
export const DAY_LENGTH = 240;
export const DAY_START = 0.28; // fraction of the day when dawn breaks
export const NIGHT_START = 0.78; // fraction when the sun is fully down

export const PLAYER_SPEED = 185;
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;

// Hunger falls this many points per second; starving costs health per second.
export const HUNGER_DRAIN = 100 / 320;
export const STARVE_DAMAGE = 2.5;

// Gathering: how close you must be, how long one pull takes, what it yields.
export const GATHER_RANGE = 78;
export const GATHER_TIME = 0.85;
export const NODE_YIELD = 1;

// Melee: reach, damage, cooldown, and how far a swing knocks a wolf back.
export const ATTACK_RANGE = 62;
export const ATTACK_ARC = 1.9;
export const ATTACK_DAMAGE = 25;
export const ATTACK_COOLDOWN = 0.45;

// Wolves: health, speed, bite damage and how often they bite.
export const WOLF_HEALTH = 75;
export const WOLF_SPEED = 118;
export const WOLF_BITE = 9;
export const WOLF_BITE_COOLDOWN = 1.2;
export const WOLF_SPAWN_PER_NIGHT = 2; // plus one per day survived, capped below
export const WOLF_SPAWN_MAX = 5;

// Fire and light.
export const FIRE_LIGHT_RADIUS = 230;
export const FIRE_WOLF_KEEPOUT = 205; // wolves will not cross this ring
export const FIRE_FUEL_SECONDS = 180;
export const FIRE_REFUEL_SECONDS = 60;
export const TORCH_LIGHT_RADIUS = 150;
export const TORCH_WOLF_KEEPOUT = 120;
export const TORCH_FUEL_SECONDS = 90;

// Eating: what each food restores (hunger points).
export const FOOD = {
  berry: 18,
  cookedBerry: 32,
  meat: 12,
  cookedMeat: 55,
};

// Crafting recipes: what each thing costs, in inventory counts.
export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', hint: 'light, warmth, cooks food' },
  torch: { wood: 2, fiber: 1, label: 'Torch', hint: 'carry light, wolves keep back' },
  shelter: { wood: 8, fiber: 4, label: 'Lean-to shelter', hint: 'sleep here to heal' },
};

// Sleeping in the shelter: health restored, hunger spent, time skipped to dawn.
export const SLEEP_HEAL = 25;
export const SLEEP_HUNGER_COST = 15;

// Node counts per fresh island.
export const NODE_COUNTS = { tree: 16, rock: 11, bush: 11, fiber: 13 };
