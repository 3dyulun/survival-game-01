// Castaway Isle — boot, the game loop, the HUD, and the rules that tie the
// pieces together: gathering, crafting, wolves at night, and survival.

import {
  VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { makeRng } from './random.js';
import {
  buildWorld, clockText, isDay, nearestLitFire, stepTime,
} from './world.js';
import {
  eatFood, gatherTick, hurtPlayer, makePlayer, movePlayer,
  nearestGatherable, playerTick, swingAt,
} from './player.js';
import {
  hurtWolf, spawnNightWolves, wolfTick, wolvesForNight,
} from './creatures.js';
import {
  canCraft, cookAtFire, craft, fuelTick, missingFor, refuelFire,
  sleepInShelter, torchLit, buildSpotFor,
} from './craft.js';
import { makeParticles, burst, burstText, stepParticles } from './particles.js';
import { drawGame, cameraFor } from './render.js';
import { bindInput } from './input.js';
import { ensureAudio, setFireCrackle, setMuted, isMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '') || Math.floor(Math.random() * 1e9);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const game = {
  world: buildWorld(seed),
  player: null,
  wolves: [],
  rng: makeRng(seed),
  time: 0, // seconds since boot, for animation
  state: 'title', // 'title' | 'playing' | 'over'
  log: [],
  stats: { gathered: 0, crafted: 0, wolvesDefeated: 0, cooked: 0 },
  pointerGather: null,
  craftFlash: null, // recipe name to highlight in the HUD
  shotStaged: false,
  particles: makeParticles(),
  dustTimer: 0,
};
game.player = makePlayer(game.world.cx, game.world.cy + 40);

const $ = (id) => document.getElementById(id);
const hud = {
  healthFill: $('health-fill'),
  healthText: $('health-text'),
  hungerFill: $('hunger-fill'),
  hungerText: $('hunger-text'),
  clock: $('clock'),
  inv: {},
  craftButtons: {},
  log: $('log'),
  title: $('title'),
  over: $('gameover'),
  overStats: $('over-stats'),
  help: $('help'),
};
for (const item of ['wood', 'stone', 'berry', 'fiber', 'meat', 'cookedBerry', 'cookedMeat']) {
  hud.inv[item] = $(`inv-${item}`);
}
for (const name of ['campfire', 'torch', 'shelter']) {
  hud.craftButtons[name] = $(`craft-${name}`);
}

function log(msg) {
  game.log.push(msg);
  if (game.log.length > 3) game.log.shift();
  hud.log.textContent = game.log.join('  ·  ');
}

function startGame() {
  if (game.state === 'playing') return;
  ensureAudio();
  game.state = 'playing';
  hud.title.classList.add('hidden');
  hud.over.classList.add('hidden');
  hud.help.classList.add('hidden');
  log('Washed up on Castaway Isle. Gather wood, stone and berries — and build a fire before dark.');
}

function restart() {
  const freshSeed = Math.floor(Math.random() * 1e9);
  game.world = buildWorld(freshSeed);
  game.rng = makeRng(freshSeed);
  game.player = makePlayer(game.world.cx, game.world.cy + 40);
  game.wolves = [];
  game.particles = makeParticles();
  game.dustTimer = 0;
  game.log = [];
  game.stats = { gathered: 0, crafted: 0, wolvesDefeated: 0, cooked: 0 };
  game.state = 'playing';
  hud.over.classList.add('hidden');
  hud.title.classList.add('hidden');
  log('A new day on Castaway Isle. Survive.');
}

function gameOver() {
  game.state = 'over';
  setFireCrackle(false);
  sfx.gameOver();
  hud.overStats.innerHTML =
    `You survived <b>${game.world.day} day${game.world.day === 1 ? '' : 's'}</b> · ` +
    `gathered <b>${game.stats.gathered}</b> · crafted <b>${game.stats.crafted}</b> · ` +
    `wolves driven off <b>${game.stats.wolvesDefeated}</b> · cooked <b>${game.stats.cooked}</b>`;
  hud.over.classList.remove('hidden');
}

// ---- the actions: one function each, shared by keys and buttons ----

function doCraft(name) {
  if (game.state !== 'playing') return;
  ensureAudio();
  const msg = craft(game.player, game.world, name);
  if (msg) {
    game.stats.crafted += 1;
    game.craftFlash = name;
    setTimeout(() => { game.craftFlash = null; }, 1200);
    const spot = name === 'torch'
      ? { x: game.player.x, y: game.player.y - 20 }
      : buildSpotFor(game.player, name);
    burst(game.particles, spot.x, spot.y - 10, 'craft', 16);
    burstText(game.particles, spot.x, spot.y - 38, name === 'torch' ? 'TORCH LIT' : `${name.toUpperCase()} BUILT`);
    log(msg);
    sfx.craft();
  } else {
    log(`Need ${missingFor(game.player, name).join(', ')} to build that`);
    sfx.denied();
  }
}

function doEat(food) {
  if (game.state !== 'playing') return;
  const names = { berry: 'berries', cookedBerry: 'roasted berries', cookedMeat: 'cooked meat' };
  if (eatFood(game.player, food)) {
    log(`Ate ${names[food] ?? food} — hunger restored`);
    sfx.eat();
  } else {
    log(`No ${names[food] ?? food} to eat`);
    sfx.denied();
  }
}

function doCook() {
  if (game.state !== 'playing') return;
  const msg = cookAtFire(game.player, game.world);
  if (msg) {
    game.stats.cooked += 1;
    log(msg);
    sfx.cook();
  } else {
    log('Stand by a lit campfire to cook');
    sfx.denied();
  }
}

function doRefuel() {
  if (game.state !== 'playing') return;
  const msg = refuelFire(game.player, game.world);
  if (msg) {
    log(msg);
    sfx.craft();
  } else {
    log('Stand by a lit campfire with wood to feed it');
    sfx.denied();
  }
}

function doSleep() {
  if (game.state !== 'playing') return;
  const msg = sleepInShelter(game.player, game.world);
  if (msg) {
    game.wolves = [];
    log(msg);
    sfx.sleep();
  } else {
    log('Stand by your shelter to sleep');
    sfx.denied();
  }
}

function doMute() {
  setMuted(!isMuted());
  $('mute-btn').textContent = isMuted() ? '🔇' : '🔊';
  log(isMuted() ? 'Sound off' : 'Sound on');
}

function doSwing(wx, wy) {
  const hit = swingAt(game.player, game.wolves, wx, wy);
  sfx.swing();
  for (const wolf of hit) {
    const died = hurtWolf(wolf, 25);
    sfx.wolfHit();
    burst(game.particles, wolf.x, wolf.y - 8, 'hit', 8);
    const dx = wolf.x - game.player.x;
    const dy = wolf.y - game.player.y;
    const d = Math.hypot(dx, dy) || 1;
    wolf.x += (dx / d) * 34;
    wolf.y += (dy / d) * 34;
    if (died) {
      game.stats.wolvesDefeated += 1;
      game.player.inv.meat += 2;
      game.player.inv.fiber += 1;
      burst(game.particles, wolf.x, wolf.y - 10, 'hit', 16);
      burstText(game.particles, wolf.x, wolf.y - 34, '+2 MEAT');
      log('Wolf driven off — +2 meat, +1 fiber');
      sfx.wolfDie();
    }
  }
}

const input = bindInput(canvas, {
  gatherStart() {
    if (game.state === 'playing') ensureAudio();
  },
  gatherStop() {
    game.player.gathering = null;
  },
  craft: doCraft,
  eat: doEat,
  cook: doCook,
  refuel: doRefuel,
  sleep: doSleep,
  toggleMute: doMute,
  confirm() {
    if (game.state === 'title') startGame();
    else if (game.state === 'over') restart();
  },
  screenToWorld(vx, vy) {
    const cam = cameraFor(game.player, WORLD_W, WORLD_H);
    return { x: vx + cam.x, y: vy + cam.y };
  },
  pointerDown(wx, wy) {
    if (game.state === 'title') {
      startGame();
      return;
    }
    if (game.state === 'over') return;
    ensureAudio();
    // A click on a nearby node gathers it; anywhere else swings the tool.
    const node = nearestGatherable(game.player, game.world);
    if (node && Math.hypot(wx - node.x, wy - node.y) < node.radius + 24) {
      game.pointerGather = node;
      return;
    }
    game.pointerGather = null;
    doSwing(wx, wy);
  },
  pointerUp() {
    game.pointerGather = null;
    game.player.gathering = null;
  },
});

$('start-btn').addEventListener('click', startGame);
$('restart-btn').addEventListener('click', restart);
$('help-btn').addEventListener('click', () => hud.help.classList.toggle('hidden'));
$('mute-btn').addEventListener('click', doMute);
for (const name of ['campfire', 'torch', 'shelter']) {
  hud.craftButtons[name].addEventListener('click', () => doCraft(name));
}
$('eat-berry').addEventListener('click', () => doEat('berry'));
$('eat-cooked').addEventListener('click', () => doEat('cookedMeat'));
$('cook-btn').addEventListener('click', doCook);
$('sleep-btn').addEventListener('click', doSleep);

function updateHud() {
  const p = game.player;
  hud.healthFill.style.width = `${p.health}%`;
  hud.healthText.textContent = `${Math.ceil(p.health)}`;
  hud.hungerFill.style.width = `${p.hunger}%`;
  hud.hungerText.textContent = `${Math.ceil(p.hunger)}`;
  hud.clock.textContent = `${isDay(game.world) ? '☀️' : '🌙'} ${clockText(game.world)}`;
  for (const [item, el] of Object.entries(hud.inv)) {
    el.querySelector('.count').textContent = p.inv[item];
  }
  for (const [name, btn] of Object.entries(hud.craftButtons)) {
    btn.classList.toggle('affordable', canCraft(p, name));
    btn.classList.toggle('flash', game.craftFlash === name);
  }
  $('eat-berry').classList.toggle('affordable', p.inv.berry > 0);
  $('eat-cooked').classList.toggle('affordable', p.inv.cookedMeat > 0 || p.inv.cookedBerry > 0);
  const fireNear = nearestLitFire(game.world, p.x, p.y);
  $('cook-btn').classList.toggle('affordable', !!fireNear && (p.inv.meat > 0 || p.inv.berry > 0));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;

  if (game.state === 'playing') {
    const { dx, dy } = input.moveDirection();
    movePlayer(game.player, game.world, dx, dy, dt);
    game.player.nearestNode = nearestGatherable(game.player, game.world);

    // Gathering: hold E, or hold the pointer on a node.
    if (input.gatherHeld || game.pointerGather) {
      gatherTick(game.player, game.world, dt, (give, node) => {
        game.stats.gathered += 1;
        sfx.gatherDone();
        burst(game.particles, node.x, node.y - 10, give, 10);
        burstText(game.particles, node.x, node.y - 36, `+1 ${give.toUpperCase()}`);
      });
    } else {
      game.player.gathering = null;
    }

    // The clock: dusk brings wolves, dawn brings relief.
    const event = stepTime(game.world, dt);
    if (event === 'dusk') {
      const count = wolvesForNight(game.world.day);
      game.wolves.push(...spawnNightWolves(game.world, game.rng, count));
      log(`Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} stalk the dark!`);
      sfx.dusk();
      sfx.growl();
    } else if (event === 'dawn') {
      game.wolves = game.wolves.filter((w) => !w.alive);
      log(`Day ${game.world.day} — you survived the night!`);
      sfx.dawn();
    }

    // Wolves hunt.
    for (const wolf of game.wolves) {
      const result = wolfTick(wolf, dt, game.player, game.world, torchLit(game.player));
      if (result === 'bite') {
        sfx.bite();
        if (hurtPlayer(game.player, 9)) {
          gameOver();
        } else {
          log('A wolf bit you!');
        }
      }
    }
    game.wolves = game.wolves.filter((w) => w.alive);

    fuelTick(game.player, game.world, dt);
    playerTick(game.player, dt);
    if (game.player.dead && game.state === 'playing') gameOver();

    // Walking kicks up a little dust.
    if (game.player.moving) {
      game.dustTimer += dt;
      if (game.dustTimer > 0.24) {
        game.dustTimer = 0;
        burst(game.particles, game.player.x, game.player.y + 8, 'dust', 1);
      }
    }
    stepParticles(game.particles, dt);

    // Fire crackle when a lit fire is close.
    const fire = nearestLitFire(game.world, game.player.x, game.player.y);
    setFireCrackle(!!fire && Math.hypot(fire.x - game.player.x, fire.y - game.player.y) < 320);
  }

  updateHud();
  drawGame(ctx, game);

  if (shotName && !game.shotStaged) {
    game.shotStaged = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// Scripted screenshot scenes stage the world before the first frame.
if (shotName) {
  game.state = 'playing';
  hud.title.classList.add('hidden');
  stageShot(shotName, game);
  updateHud();
}

window.__castaway = game;
document.getElementById('status').textContent = 'Castaway Isle loaded';
requestAnimationFrame(frame);
