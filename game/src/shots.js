// The screenshot scenes behind ?shot=day-gather|build-fire|night-wolves|
// hud-inventory. Each one stages a real game state — a fresh seeded world,
// a placed player, real inventory and real wolves — so the frame is what a
// short game really looks like, and the same seed always gives the same frame.

import { DAY_LENGTH } from './config.js';
import { makeWolf } from './creatures.js';

function setLog(game, lines) {
  game.log = lines;
  const el = document.getElementById('log');
  if (el) el.textContent = lines.join('  ·  ');
}

function nearestNodeOf(game, kind) {
  return game.world.nodes.find((n) => n.kind === kind && n.hitsLeft > 0) ?? null;
}

/**
 * Set `game` to the named scene. Any other name stages the day-gather scene.
 */
export function stageShot(name, game) {
  const { world, player } = game;
  if (name === 'build-fire') {
    // Late afternoon, a fresh campfire beside the player, wood to spare.
    world.time = 0.68 * DAY_LENGTH;
    player.inv.wood = 6;
    player.inv.stone = 4;
    player.inv.fiber = 2;
    player.inv.berry = 3;
    world.structures.push({ kind: 'campfire', x: player.x + 58, y: player.y + 6, fuel: 180, born: world.time });
    game.craftFlash = 'campfire';
    setLog(game, ['Campfire built — light, warmth, and a place to cook']);
    return;
  }
  if (name === 'night-wolves') {
    // Deep night: three wolves closing in, torch lit, campfire burning.
    world.time = 0.86 * DAY_LENGTH;
    player.health = 78;
    player.hunger = 55;
    player.torchFuel = 60;
    player.facing = -1;
    world.structures.push({ kind: 'campfire', x: player.x + 130, y: player.y - 40, fuel: 150, born: world.time });
    const spots = [
      { x: player.x - 210, y: player.y - 90 },
      { x: player.x + 230, y: player.y + 70 },
      { x: player.x - 150, y: player.y + 150 },
    ];
    for (const s of spots) game.wolves.push(makeWolf(s.x, s.y));
    setLog(game, ['Night falls — 3 wolves stalk the dark!', 'Stay near the fire — wolves fear the light']);
    return;
  }
  if (name === 'hud-inventory') {
    // Day three, well stocked: a shelter, a fire, and a full pack.
    world.day = 3;
    world.time = 0.42 * DAY_LENGTH;
    player.health = 82;
    player.hunger = 64;
    player.inv.wood = 12;
    player.inv.stone = 8;
    player.inv.berry = 6;
    player.inv.fiber = 5;
    player.inv.meat = 2;
    player.inv.cookedBerry = 2;
    player.inv.cookedMeat = 1;
    world.structures.push({ kind: 'campfire', x: player.x + 90, y: player.y - 30, fuel: 120, born: world.time });
    world.structures.push({ kind: 'shelter', x: player.x - 110, y: player.y + 50 });
    setLog(game, ['Shelter built — sleep here to heal', 'Cooked meat ready at the campfire']);
    return;
  }
  // day-gather: midday, the player mid-pull on a palm tree, a lit
  // campfire already burning in the clearing behind them.
  world.time = 0.45 * DAY_LENGTH;
  const tree = nearestNodeOf(game, 'tree');
  if (tree) {
    player.x = tree.x + 58;
    player.y = tree.y + 12;
    player.facing = -1;
    game.pointerGather = tree;
    player.gathering = { node: tree, t: 0.45 };
  }
  world.structures.push({ kind: 'campfire', x: player.x + 300, y: player.y - 110, fuel: 180, born: world.time });
  player.inv.wood = 3;
  player.inv.berry = 2;
  setLog(game, ['Gathering wood…', 'Hold E or click a tree, rock, bush or grass']);
}
