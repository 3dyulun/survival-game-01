// All of Castaway Isle's art, drawn in code: sea, sand, grass, the things
// you gather, the things you build, the wolves, the castaway — and the
// darkness that swallows the island at night, cut open by firelight.

import { VIEW_H, VIEW_W } from './config.js';
import { clamp, dist } from './random.js';
import { NODE_KINDS } from './world.js';
import { darkness, isBeachAt, isLandAt } from './world.js';
import { torchLit } from './craft.js';

// A stable hash of tile coordinates, so the grass speckles never move.
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The camera: centered on the player, clamped inside the world. */
export function cameraFor(player, worldW, worldH) {
  return {
    x: clamp(player.x - VIEW_W / 2, 0, worldW - VIEW_W),
    y: clamp(player.y - VIEW_H / 2, 0, worldH - VIEW_H),
  };
}

/** Draw the whole scene into `ctx` (a 1280x720 canvas). */
export function drawGame(ctx, game) {
  const { world, player, wolves, time } = game;
  const cam = cameraFor(player, world.cx * 2, world.cy * 2);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  drawSea(ctx, world, cam, time);
  drawGround(ctx, world, cam);
  drawFlowers(ctx, world, cam);
  drawNodes(ctx, world, cam, time, player);
  drawStructures(ctx, world, cam, time);
  drawWolves(ctx, wolves, cam, time);
  drawPlayer(ctx, player, cam, time, game);
  drawSwing(ctx, player, cam);
  ctx.restore();
  drawNight(ctx, game, cam);
}

function drawSea(ctx, world, cam, time) {
  const x0 = cam.x - 40;
  const y0 = cam.y - 40;
  const x1 = cam.x + VIEW_W + 40;
  const y1 = cam.y + VIEW_H + 40;
  ctx.fillStyle = '#1d6f8e';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Slow wave bands rolling across the water.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i += 1) {
    const wy = y0 + ((i * 173 + time * 22) % (y1 - y0));
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 48) {
      const yy = wy + Math.sin(x * 0.02 + time * 1.4 + i) * 7;
      if (x === x0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Foam where the sea meets the sand.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  const steps = 90;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wob = Math.sin(a * 3 + time * 0.8) * 8;
    const x = world.cx + Math.cos(a) * (world.rx + wob);
    const y = world.cy + Math.sin(a) * (world.ry + wob);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawGround(ctx, world, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / 32) * 32);
  const y0 = Math.max(0, Math.floor(cam.y / 32) * 32);
  const x1 = Math.min(world.cx * 2, cam.x + VIEW_W + 32);
  const y1 = Math.min(world.cy * 2, cam.y + VIEW_H + 32);
  for (let ty = y0; ty < y1; ty += 32) {
    for (let tx = x0; tx < x1; tx += 32) {
      const cx = tx + 16;
      const cy = ty + 16;
      if (!isLandAt(world, cx, cy)) continue;
      const beach = isBeachAt(world, cx, cy);
      ctx.fillStyle = beach ? '#e8d39a' : '#69a854';
      ctx.fillRect(tx, ty, 32, 32);
      // Speckles: darker grass blades or sand grains, fixed per tile.
      const h = hash2(tx / 32, ty / 32);
      ctx.fillStyle = beach ? 'rgba(160,130,70,0.5)' : 'rgba(30,90,30,0.35)';
      for (let s = 0; s < 3; s += 1) {
        const sx = tx + 5 + hash2(tx / 32 + s * 7, ty / 32) * 22;
        const sy = ty + 5 + hash2(tx / 32, ty / 32 + s * 11) * 22;
        ctx.fillRect(sx, sy, 3, 3);
      }
      if (!beach && h > 0.86) {
        ctx.fillStyle = '#7fbf62';
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawFlowers(ctx, world, cam) {
  for (const f of world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + VIEW_W + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW_H + 20) continue;
    ctx.fillStyle = f.hue;
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 3.5, f.y + Math.sin(a) * 3.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, world, cam, time, player) {
  for (const node of world.nodes) {
    if (node.hitsLeft <= 0) continue;
    if (node.x < cam.x - 60 || node.x > cam.x + VIEW_W + 60 || node.y < cam.y - 60 || node.y > cam.y + VIEW_H + 60) continue;
    const sway = Math.sin(time * 1.2 + node.sway) * 2;
    if (node.kind === 'tree') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(node.x - 5, node.y - 6, 10, 26);
      ctx.fillStyle = '#3f8f3a';
      for (const [ox, oy, r] of [[-14, -18, 15], [12, -20, 14], [0, -30, 16]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox + sway * 0.4, node.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6b4a1f';
      ctx.beginPath();
      ctx.arc(node.x - 6, node.y - 8, 3.5, 0, Math.PI * 2);
      ctx.arc(node.x + 7, node.y - 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'rock') {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(node.x - 16, node.y + 10);
      ctx.lineTo(node.x - 10, node.y - 12);
      ctx.lineTo(node.x + 8, node.y - 14);
      ctx.lineTo(node.x + 17, node.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.moveTo(node.x - 10, node.y - 12);
      ctx.lineTo(node.x + 8, node.y - 14);
      ctx.lineTo(node.x + 2, node.y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'bush') {
      ctx.fillStyle = '#2f7a2e';
      for (const [ox, oy, r] of [[-10, 0, 11], [9, 2, 10], [0, -8, 11]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e5484d';
      for (const [ox, oy] of [[-8, -4], [6, -6], [0, 4], [11, 4]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Fiber grass: tall pale blades that bend in the wind.
      ctx.strokeStyle = '#c9d66b';
      ctx.lineWidth = 2.5;
      for (let b = -2; b <= 2; b += 1) {
        ctx.beginPath();
        ctx.moveTo(node.x + b * 5, node.y + 8);
        ctx.quadraticCurveTo(node.x + b * 6 + sway, node.y - 6, node.x + b * 7 + sway * 1.6, node.y - 16);
        ctx.stroke();
      }
    }
    // The gather channel: a ring closing over the node being worked.
    if (player.gathering && player.gathering.node === node) {
      const p = player.gathering.t / 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 6, 26, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
    }
    // A faint prompt ring on the nearest gatherable node.
    if (player.nearestNode === node && !player.gathering) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawStructures(ctx, world, cam, time) {
  for (const s of world.structures) {
    if (s.x < cam.x - 80 || s.x > cam.x + VIEW_W + 80 || s.y < cam.y - 80 || s.y > cam.y + VIEW_H + 80) continue;
    if (s.kind === 'campfire') {
      // Stone ring.
      ctx.fillStyle = '#8d8d94';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crossed logs.
      ctx.strokeStyle = '#6b4a1f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + 6);
      ctx.lineTo(s.x + 12, s.y - 4);
      ctx.moveTo(s.x + 12, s.y + 6);
      ctx.lineTo(s.x - 12, s.y - 4);
      ctx.stroke();
      if (s.fuel > 0) {
        const fl = 1 + Math.sin(time * 9 + s.x) * 0.18;
        // Outer flame.
        ctx.fillStyle = '#f28c1e';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 30 * fl);
        ctx.quadraticCurveTo(s.x + 11, s.y - 8, s.x, s.y + 2);
        ctx.quadraticCurveTo(s.x - 11, s.y - 8, s.x, s.y - 30 * fl);
        ctx.fill();
        // Inner flame.
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 18 * fl);
        ctx.quadraticCurveTo(s.x + 6, s.y - 4, s.x, s.y + 2);
        ctx.quadraticCurveTo(s.x - 6, s.y - 4, s.x, s.y - 18 * fl);
        ctx.fill();
        // Rising embers.
        ctx.fillStyle = 'rgba(255,180,60,0.9)';
        for (let e = 0; e < 3; e += 1) {
          const ey = s.y - 10 - ((time * 30 + e * 17) % 40);
          ctx.fillRect(s.x - 8 + e * 8 + Math.sin(time * 3 + e) * 3, ey, 2.5, 2.5);
        }
      } else {
        // Burnt-out embers.
        ctx.fillStyle = '#4a4a4a';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Lean-to shelter: slanted plank roof on two posts, leaf thatch.
      ctx.fillStyle = '#8a6b42';
      ctx.fillRect(s.x - 6, s.y - 26, 5, 30);
      ctx.fillRect(s.x + 26, s.y - 26, 5, 30);
      ctx.fillStyle = '#a8845a';
      ctx.beginPath();
      ctx.moveTo(s.x - 14, s.y - 24);
      ctx.lineTo(s.x + 38, s.y - 34);
      ctx.lineTo(s.x + 40, s.y - 22);
      ctx.lineTo(s.x - 12, s.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4d8a3f';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(s.x - 6 + i * 10, s.y - 28, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(s.x - 4, s.y - 24, 34, 26);
    }
  }
}

function drawWolves(ctx, wolves, cam, time) {
  for (const wolf of wolves) {
    if (!wolf.alive) continue;
    if (wolf.x < cam.x - 60 || wolf.x > cam.x + VIEW_W + 60 || wolf.y < cam.y - 60 || wolf.y > cam.y + VIEW_H + 60) continue;
    const dir = wolf.state === 'circle' ? 1 : 1;
    const bob = Math.sin(time * 8 + wolf.id * 2) * 1.5;
    ctx.save();
    ctx.translate(wolf.x, wolf.y + bob);
    ctx.fillStyle = wolf.flash > 0 ? '#d8d8d8' : '#7d7d8a';
    // Tail.
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(-26, -8, -24, 2);
    ctx.quadraticCurveTo(-18, 4, -16, 2);
    ctx.fill();
    // Body.
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.beginPath();
    ctx.arc(18, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(12, -11);
    ctx.lineTo(14, -19);
    ctx.lineTo(19, -11);
    ctx.moveTo(20, -12);
    ctx.lineTo(23, -19);
    ctx.lineTo(26, -10);
    ctx.fill();
    // Snout and glowing eyes.
    ctx.fillStyle = '#55555e';
    ctx.beginPath();
    ctx.arc(26, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffdf5e';
    ctx.beginPath();
    ctx.arc(19, -6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void dir;
  }
}

function drawPlayer(ctx, player, cam, time, game) {
  if (player.dead) {
    // Fallen castaway: lying flat, hat beside them.
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(0.5);
    drawCastawayBody(ctx, 0, 0, 0, player);
    ctx.restore();
    return;
  }
  const bob = player.moving ? Math.abs(Math.sin(time * 10)) * 3 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(player.x, player.y - bob);
  ctx.scale(player.facing, 1);
  drawCastawayBody(ctx, 0, 0, time, player);
  ctx.restore();
  // Torch flame in the raised hand.
  if (torchLit(player)) {
    const hx = player.x + player.facing * 14;
    const hy = player.y - 26 - bob;
    ctx.strokeStyle = '#6b4a1f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 10);
    ctx.lineTo(hx, hy - 6);
    ctx.stroke();
    const fl = 1 + Math.sin(time * 11) * 0.2;
    ctx.fillStyle = '#f28c1e';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 20 * fl);
    ctx.quadraticCurveTo(hx + 6, hy - 8, hx, hy - 2);
    ctx.quadraticCurveTo(hx - 6, hy - 8, hx, hy - 20 * fl);
    ctx.fill();
  }
  // Hurt flash.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(229,72,77,${player.hurtFlash * 0.8})`;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 14, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  void game;
}

/** The castaway themself: straw hat, teal shirt, shorts, bare feet. */
function drawCastawayBody(ctx, x, y, time, player) {
  // Legs.
  ctx.strokeStyle = '#caa07a';
  ctx.lineWidth = 5;
  const step = player.moving ? Math.sin(time * 10) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 6);
  ctx.lineTo(x - 4 + step, y + 8);
  ctx.moveTo(x + 4, y - 6);
  ctx.lineTo(x + 4 - step, y + 8);
  ctx.stroke();
  // Shorts.
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(x - 8, y - 12, 16, 8);
  // Shirt.
  ctx.fillStyle = '#2e8b8b';
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 26, 18, 16, 5);
  ctx.fill();
  // Arms.
  ctx.strokeStyle = '#caa07a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 24);
  ctx.lineTo(x - 13, y - 12);
  ctx.moveTo(x + 8, y - 24);
  ctx.lineTo(x + 13, y - 12);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - 32, 9, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, y - 38, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 38, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b03a2e';
  ctx.fillRect(x - 7, y - 39, 14, 2.5);
  // Eye.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(x + 4, y - 33, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

/** The melee swing arc, fading over its short life. */
function drawSwing(ctx, player, cam) {
  if (player.swing <= 0) return;
  const p = player.swing / 0.28;
  ctx.save();
  ctx.translate(player.x, player.y - 14);
  ctx.strokeStyle = `rgba(255,255,255,${0.85 * p})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  const a0 = player.facing > 0 ? -1.1 : Math.PI - 1.1;
  ctx.arc(0, 0, 44, a0, a0 + 1.9 * (1 - p) + 0.4);
  ctx.stroke();
  ctx.restore();
  void cam;
}

/** Night darkness with holes of light around the player and every flame. */
function drawNight(ctx, game, cam) {
  const { world, player } = game;
  const dark = darkness(world);
  if (dark <= 0.02) return;
  const off = drawNight.offscreen ?? (drawNight.offscreen = document.createElement('canvas'));
  off.width = VIEW_W;
  off.height = VIEW_H;
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, VIEW_W, VIEW_H);
  octx.fillStyle = `rgba(8,12,34,${dark})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, r, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = octx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(sx, sy, r, 0, Math.PI * 2);
    octx.fill();
  };
  hole(player.x, player.y - 10, 130, 0.75);
  if (torchLit(player)) hole(player.x, player.y - 10, 200, 0.95);
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) hole(s.x, s.y, 260, 0.98);
  }
  octx.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0);
  // Wolf eyes glow through the dark, so the threat stays readable at night.
  if (dark > 0.4) {
    ctx.save();
    ctx.shadowColor = '#ffdf5e';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#ffe98a';
    for (const wolf of game.wolves) {
      if (!wolf.alive) continue;
      const sx = wolf.x - cam.x;
      const sy = wolf.y - cam.y;
      if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
      ctx.beginPath();
      ctx.arc(sx + 15, sy - 7, 2.6, 0, Math.PI * 2);
      ctx.arc(sx + 23, sy - 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Moon glow in the corner when it is properly dark.
  if (dark > 0.5) {
    const mg = ctx.createRadialGradient(VIEW_W - 120, 90, 8, VIEW_W - 120, 90, 70);
    mg.addColorStop(0, 'rgba(240,240,210,0.9)');
    mg.addColorStop(0.25, 'rgba(240,240,210,0.35)');
    mg.addColorStop(1, 'rgba(240,240,210,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(VIEW_W - 120, 90, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5f5dc';
    ctx.beginPath();
    ctx.arc(VIEW_W - 120, 90, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}
