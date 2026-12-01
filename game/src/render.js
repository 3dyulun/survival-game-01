// All of Castaway Isle's art, drawn in code: a golden-hour island in a
// teal sea, palms that sway, campfire light that cuts the night open, and
// the darkness that swallows everything else after dusk.

import { VIEW_H, VIEW_W } from './config.js';
import { clamp } from './random.js';
import {
  darkness, dayFraction, isBeachAt, isDay, isLandAt,
} from './world.js';
import { torchLit } from './craft.js';
import { drawParticles } from './particles.js';

// A stable hash of tile coordinates, so the ground texture never moves.
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GRASS_TONES = ['#63a854', '#67ac57', '#5fa050', '#65a956', '#61a652'];
const SAND_TONES = ['#e9d49c', '#e6d199', '#ecd69e', '#e4cf97'];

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
  drawFireGlow(ctx, world, cam, time, player);
  drawCloudShadows(ctx, world, cam, time);
  drawWolves(ctx, wolves, cam, time);
  drawPlayer(ctx, player, cam, time, game);
  drawSwing(ctx, player, cam);
  drawParticles(ctx, game.particles);
  ctx.restore();
  drawSunGlow(ctx, game, cam);
  drawTimeTint(ctx, game, cam);
  drawNight(ctx, game, cam);
  drawVignette(ctx);
}

function drawSea(ctx, world, cam, time) {
  const x0 = cam.x - 40;
  const y0 = cam.y - 40;
  const x1 = cam.x + VIEW_W + 40;
  const y1 = cam.y + VIEW_H + 40;
  // Deep water darkens toward the bottom of the frame.
  const sea = ctx.createLinearGradient(0, y0, 0, y1);
  sea.addColorStop(0, '#1a7d9e');
  sea.addColorStop(0.55, '#14688a');
  sea.addColorStop(1, '#0d4a68');
  ctx.fillStyle = sea;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Shallows: soft turquoise rings hugging the shore.
  const shorePath = (inset) => {
    ctx.beginPath();
    const steps = 90;
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const wob = Math.sin(a * 3 + time * 0.8) * 8;
      const x = world.cx + Math.cos(a) * (world.rx + wob + inset);
      const y = world.cy + Math.sin(a) * (world.ry + wob + inset);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  ctx.strokeStyle = 'rgba(110,215,230,0.16)';
  ctx.lineWidth = 34;
  shorePath(26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 12;
  shorePath(10);
  ctx.stroke();
  // Slow wave bands rolling across the water.
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 2.5;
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
  // Foam where the sea meets the sand: a soft wide wash, then a crisp lip.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 9;
  shorePath(2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3.5;
  shorePath(0);
  ctx.stroke();
  // Moonlight glints on the water after dark.
  if (darkness(world) > 0.5) {
    for (let i = 0; i < 16; i += 1) {
      const gx = x0 + hash2(i * 3.1, 7) * (x1 - x0);
      const gy = y0 + hash2(i * 7.7, 3) * (y1 - y0);
      if (isLandAt(world, gx, gy)) continue;
      const tw = 0.25 + 0.35 * Math.abs(Math.sin(time * 1.3 + i * 2.4));
      ctx.fillStyle = `rgba(240,244,220,${tw})`;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 7 + hash2(i, 1) * 8, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGround(ctx, world, cam) {
  // A sand base under the whole island, so the wobbly shoreline reads as
  // one smooth beach instead of a staircase of tiles.
  ctx.fillStyle = '#e8d39a';
  ctx.beginPath();
  const steps = 90;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wob = Math.sin(a * 3) * 8;
    const x = world.cx + Math.cos(a) * (world.rx + wob);
    const y = world.cy + Math.sin(a) * (world.ry + wob);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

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
      const h = hash2(tx / 32, ty / 32);
      const tone = beach
        ? SAND_TONES[Math.floor(h * SAND_TONES.length)]
        : GRASS_TONES[Math.floor(h * GRASS_TONES.length)];
      ctx.fillStyle = tone;
      ctx.fillRect(tx, ty, 32, 32);
      if (beach) {
        // Sand grains, and now and then a tiny shell.
        ctx.fillStyle = 'rgba(160,130,70,0.5)';
        for (let s = 0; s < 3; s += 1) {
          const sx = tx + 5 + hash2(tx / 32 + s * 7, ty / 32) * 22;
          const sy = ty + 5 + hash2(tx / 32, ty / 32 + s * 11) * 22;
          ctx.fillRect(sx, sy, 3, 3);
        }
        if (h > 0.93) {
          ctx.fillStyle = h > 0.96 ? '#f6e8ee' : '#ffffff';
          ctx.beginPath();
          ctx.arc(tx + 10 + h * 12, ty + 12, 3.4, Math.PI, 0);
          ctx.fill();
        }
        continue;
      }
      // Grass blades that cross the tile edges, so no grid shows.
      ctx.strokeStyle = 'rgba(28,72,28,0.26)';
      ctx.lineWidth = 1.6;
      for (let s = 0; s < 3; s += 1) {
        const bx = tx + 4 + hash2(tx / 32 + s * 13, ty / 32 + 2) * 26;
        const by = ty + 8 + hash2(tx / 32, ty / 32 + s * 17) * 20;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 2, by - 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(140,200,110,0.4)';
      const sx = tx + 5 + hash2(tx / 32 + 7, ty / 32 + 5) * 22;
      const sy = ty + 5 + hash2(tx / 32 + 3, ty / 32 + 11) * 22;
      ctx.fillRect(sx, sy, 2, 2);
      // A soft darker patch now and then, for meadow variety.
      if (h > 0.93) {
        ctx.fillStyle = 'rgba(28,76,28,0.10)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 17, 12, h * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.86 && h <= 0.9) {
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
      ctx.arc(f.x + Math.cos(a) * 3.5, f.y + Math.sin(a) * 3.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A soft ground shadow under anything that stands on the island. */
function groundShadow(ctx, x, y, rx, ry = rx * 0.35) {
  ctx.fillStyle = 'rgba(20,30,15,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawNodes(ctx, world, cam, time, player) {
  for (const node of world.nodes) {
    if (node.hitsLeft <= 0) continue;
    if (node.x < cam.x - 70 || node.x > cam.x + VIEW_W + 70 || node.y < cam.y - 70 || node.y > cam.y + VIEW_H + 70) continue;
    const sway = Math.sin(time * 1.2 + node.sway) * 2.5;
    if (node.kind === 'tree') {
      // A palm: leaning trunk, a full drooping crown, a cluster of coconuts.
      groundShadow(ctx, node.x, node.y + 18, 20);
      const lean = sway * 0.9;
      const topX = node.x + lean;
      const topY = node.y - 26;
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(node.x, node.y + 18);
      ctx.quadraticCurveTo(node.x + lean * 0.4, node.y - 4, topX, topY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,150,100,0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(node.x - 3, node.y + 12);
      ctx.quadraticCurveTo(node.x + lean * 0.4 - 3, node.y - 4, topX - 3, topY);
      ctx.stroke();
      // Two layers of fronds: dark back fronds, bright front fronds.
      const frond = (a, len, color, width) => {
        const ex = topX + Math.cos(a) * len;
        const ey = topY + Math.sin(a) * len * 0.45 + 16;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(topX + Math.cos(a) * len * 0.55, topY - 4, ex, ey);
        ctx.stroke();
      };
      for (let f = 0; f < 7; f += 1) {
        const a = (-0.08 - f * 0.24) * Math.PI + sway * 0.006;
        frond(a, 34 + (f % 2) * 7, '#35782f', 5.5);
      }
      for (let f = 0; f < 6; f += 1) {
        const a = (-0.16 - f * 0.28) * Math.PI + sway * 0.008;
        frond(a, 30 + (f % 2) * 6, '#4da344', 5);
      }
      ctx.fillStyle = '#6b4a1f';
      ctx.beginPath();
      ctx.arc(topX - 5, topY + 4, 3.8, 0, Math.PI * 2);
      ctx.arc(topX + 6, topY + 6, 3.8, 0, Math.PI * 2);
      ctx.arc(topX + 1, topY + 10, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(topX - 6, topY + 3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'rock') {
      groundShadow(ctx, node.x, node.y + 10, 18);
      ctx.fillStyle = '#7e7e88';
      ctx.beginPath();
      ctx.moveTo(node.x - 17, node.y + 10);
      ctx.lineTo(node.x - 11, node.y - 13);
      ctx.lineTo(node.x + 8, node.y - 15);
      ctx.lineTo(node.x + 18, node.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.moveTo(node.x - 11, node.y - 13);
      ctx.lineTo(node.x + 8, node.y - 15);
      ctx.lineTo(node.x + 2, node.y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(node.x - 4, node.y - 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'bush') {
      groundShadow(ctx, node.x, node.y + 8, 16);
      ctx.fillStyle = '#2a6b28';
      for (const [ox, oy, r] of [[-11, 1, 11], [10, 3, 10], [0, -9, 12], [-2, 4, 11]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3f8f3a';
      for (const [ox, oy, r] of [[-7, -6, 7], [7, -4, 6]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e5484d';
      for (const [ox, oy] of [[-8, -4], [6, -6], [0, 4], [11, 4], [-12, 5]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(node.x - 9, node.y - 5, 1.1, 0, Math.PI * 2);
      ctx.arc(node.x + 5, node.y - 7, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fiber grass: tall golden blades that bend in the wind.
      ctx.strokeStyle = '#d9c95a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (let b = -3; b <= 3; b += 1) {
        ctx.beginPath();
        ctx.moveTo(node.x + b * 5, node.y + 8);
        ctx.quadraticCurveTo(node.x + b * 6 + sway, node.y - 6, node.x + b * 7 + sway * 1.6, node.y - 18);
        ctx.stroke();
      }
      ctx.fillStyle = '#efe08a';
      for (let b = -2; b <= 2; b += 2) {
        ctx.beginPath();
        ctx.arc(node.x + b * 6 + sway * 1.4, node.y - 18, 2, 0, Math.PI * 2);
        ctx.fill();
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
      ctx.strokeStyle = 'rgba(255,210,62,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 6, 30, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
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
    if (s.x < cam.x - 90 || s.x > cam.x + VIEW_W + 90 || s.y < cam.y - 90 || s.y > cam.y + VIEW_H + 90) continue;
    if (s.kind === 'campfire') {
      groundShadow(ctx, s.x, s.y + 12, 24);
      // Stone ring.
      ctx.fillStyle = '#8d8d94';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.arc(s.x - 14, s.y - 9, 2.2, 0, Math.PI * 2);
      ctx.arc(s.x + 16, s.y - 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Crossed logs.
      ctx.strokeStyle = '#6b4a1f';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + 6);
      ctx.lineTo(s.x + 12, s.y - 4);
      ctx.moveTo(s.x + 12, s.y + 6);
      ctx.lineTo(s.x - 12, s.y - 4);
      ctx.stroke();
      if (s.fuel > 0) {
        const fl = 1 + Math.sin(time * 9 + s.x) * 0.18;
        const wob = Math.sin(time * 5 + s.x) * 2;
        // Smoke curling up.
        for (let i = 0; i < 3; i += 1) {
          const p = ((time * 0.22 + i / 3) % 1);
          ctx.fillStyle = `rgba(210,210,210,${0.22 * (1 - p)})`;
          ctx.beginPath();
          ctx.arc(s.x + wob + Math.sin(p * 9 + i) * 6, s.y - 34 - p * 56, 4 + p * 8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Outer flame.
        ctx.fillStyle = '#f28c1e';
        ctx.beginPath();
        ctx.moveTo(s.x + wob, s.y - 32 * fl);
        ctx.quadraticCurveTo(s.x + 12, s.y - 8, s.x, s.y + 2);
        ctx.quadraticCurveTo(s.x - 12, s.y - 8, s.x + wob, s.y - 32 * fl);
        ctx.fill();
        // Mid flame.
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.moveTo(s.x + wob, s.y - 24 * fl);
        ctx.quadraticCurveTo(s.x + 8, s.y - 6, s.x, s.y + 2);
        ctx.quadraticCurveTo(s.x - 8, s.y - 6, s.x + wob, s.y - 24 * fl);
        ctx.fill();
        // Inner flame.
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 15 * fl);
        ctx.quadraticCurveTo(s.x + 5, s.y - 3, s.x, s.y + 2);
        ctx.quadraticCurveTo(s.x - 5, s.y - 3, s.x, s.y - 15 * fl);
        ctx.fill();
        // Rising embers.
        ctx.fillStyle = 'rgba(255,180,60,0.9)';
        for (let e = 0; e < 4; e += 1) {
          const ey = s.y - 12 - ((time * 34 + e * 19) % 46);
          ctx.fillRect(s.x - 9 + e * 6 + Math.sin(time * 3 + e) * 3, ey, 2.5, 2.5);
        }
      } else {
        // Burnt-out embers.
        ctx.fillStyle = '#4a4a4a';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Lean-to shelter: slanted plank roof on two posts, leaf thatch,
      // a dark sleeping nook and a bedroll inside.
      groundShadow(ctx, s.x + 12, s.y + 6, 26);
      ctx.fillStyle = '#8a6b42';
      ctx.fillRect(s.x - 6, s.y - 26, 5, 30);
      ctx.fillRect(s.x + 26, s.y - 26, 5, 30);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(s.x - 4, s.y - 24, 34, 26);
      // Bedroll.
      ctx.fillStyle = '#b08d57';
      ctx.beginPath();
      ctx.roundRect(s.x + 1, s.y - 8, 24, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.arc(s.x + 5, s.y - 4, 3.4, 0, Math.PI * 2);
      ctx.fill();
      // Plank roof with seams.
      ctx.fillStyle = '#a8845a';
      ctx.beginPath();
      ctx.moveTo(s.x - 14, s.y - 24);
      ctx.lineTo(s.x + 38, s.y - 34);
      ctx.lineTo(s.x + 40, s.y - 22);
      ctx.lineTo(s.x - 12, s.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,25,0.6)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(s.x - 12 + i * 12, s.y - 22 - i * 2.4);
        ctx.lineTo(s.x - 10 + i * 12, s.y - 12 - i * 2.4);
        ctx.stroke();
      }
      // Leaf thatch along the roof edge.
      ctx.fillStyle = '#4d8a3f';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(s.x - 8 + i * 10, s.y - 28 - (i % 2) * 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6fb35c';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(s.x - 3 + i * 14, s.y - 30, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Warm halos around every flame, so firelight spills onto the ground. */
function drawFireGlow(ctx, world, cam, time, player) {
  // Firelight is a whisper by day and a beacon after dark.
  const glowScale = 0.3 + darkness(world) * 0.7;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = (x, y, r, strength) => {
    const sx = x - cam.x;
    const sy = y - cam.y;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
    const g = ctx.createRadialGradient(x, y, 6, x, y, r);
    g.addColorStop(0, `rgba(255,150,50,${strength * glowScale})`);
    g.addColorStop(0.6, `rgba(255,120,40,${strength * 0.35 * glowScale})`);
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) {
      halo(s.x, s.y, 150 + Math.sin(time * 7 + s.x) * 8, 0.30);
    }
  }
  if (torchLit(player)) {
    halo(player.x, player.y - 14, 110, 0.22);
  }
  ctx.restore();
}

/** Slow cloud shadows drifting over the island while the sun is up. */
function drawCloudShadows(ctx, world, cam, time) {
  if (darkness(world) > 0.25) return;
  ctx.fillStyle = 'rgba(15,35,55,0.09)';
  for (let i = 0; i < 3; i += 1) {
    const baseX = hash2(i * 5 + 1, 3) * (world.cx * 2);
    const x = ((baseX + time * (10 + i * 4)) % (world.cx * 2 + 520)) - 260;
    const y = 220 + hash2(i * 11, 7) * 820;
    ctx.beginPath();
    ctx.ellipse(x, y, 250 + i * 40, 95 + i * 18, -0.12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolves(ctx, wolves, cam, time) {
  for (const wolf of wolves) {
    if (!wolf.alive) continue;
    if (wolf.x < cam.x - 60 || wolf.x > cam.x + VIEW_W + 60 || wolf.y < cam.y - 60 || wolf.y > cam.y + VIEW_H + 60) continue;
    const bob = Math.sin(time * 8 + wolf.id * 2) * 1.5;
    const trot = wolf.state === 'stalk' ? Math.sin(time * 10 + wolf.id) * 3 : 0;
    ctx.save();
    ctx.translate(wolf.x, wolf.y + bob);
    groundShadow(ctx, 0, 12 - bob, 20);
    const flash = wolf.flash > 0;
    ctx.fillStyle = flash ? '#cfcfd8' : '#76767f';
    // Legs, trotting.
    ctx.strokeStyle = flash ? '#cfcfd8' : '#4a4a52';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [lx, ph] of [[-12, 0], [-4, 1], [6, 1], [13, 0]]) {
      ctx.beginPath();
      ctx.moveTo(lx, 4);
      ctx.lineTo(lx + (ph ? trot : -trot), 13);
      ctx.stroke();
    }
    // Bushy tail.
    ctx.fillStyle = flash ? '#cfcfd8' : '#5d5d66';
    ctx.beginPath();
    ctx.moveTo(-16, -3);
    ctx.quadraticCurveTo(-30, -12, -27, 1);
    ctx.quadraticCurveTo(-20, 5, -16, 2);
    ctx.fill();
    // Body with a darker back and a paler belly, edged so it reads in the dark.
    ctx.fillStyle = flash ? '#cfcfd8' : '#76767f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,28,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = flash ? '#e2e2ea' : '#8b8b96';
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 5.5, 0, 0, Math.PI);
    ctx.fill();
    // Head.
    ctx.fillStyle = flash ? '#cfcfd8' : '#76767f';
    ctx.beginPath();
    ctx.arc(18, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,28,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Ears, tall and pointed.
    ctx.fillStyle = flash ? '#cfcfd8' : '#76767f';
    ctx.beginPath();
    ctx.moveTo(11, -10);
    ctx.lineTo(13, -21);
    ctx.lineTo(19, -11);
    ctx.moveTo(20, -11);
    ctx.lineTo(23, -21);
    ctx.lineTo(27, -9);
    ctx.fill();
    // Snout and nose.
    ctx.fillStyle = '#55555e';
    ctx.beginPath();
    ctx.arc(26, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22222a';
    ctx.beginPath();
    ctx.arc(29, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Glowing amber eyes.
    ctx.save();
    ctx.shadowColor = '#ffdf5e';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#ffdf5e';
    ctx.beginPath();
    ctx.arc(19, -6, 1.9, 0, Math.PI * 2);
    ctx.arc(24, -6, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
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
  groundShadow(ctx, player.x, player.y + 10, 15);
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
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 11 * fl);
    ctx.quadraticCurveTo(hx + 3.5, hy - 4, hx, hy - 2);
    ctx.quadraticCurveTo(hx - 3.5, hy - 4, hx, hy - 11 * fl);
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
  // Backpack, on the side away from the facing direction.
  ctx.fillStyle = '#8a6b42';
  ctx.beginPath();
  ctx.roundRect(x - 13, y - 26, 7, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#6b4a1f';
  ctx.fillRect(x - 13, y - 22, 7, 2);
  // Legs.
  ctx.strokeStyle = '#caa07a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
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
  // Shirt, with a shaded side.
  ctx.fillStyle = '#2e8b8b';
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 26, 18, 16, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 26, 6, 16, 5);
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
  ctx.strokeStyle = `rgba(255,210,62,${0.5 * p})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, a0, a0 + 1.9 * (1 - p) + 0.4);
  ctx.stroke();
  ctx.restore();
  void cam;
}

/** The sun's warmth: a soft glow in the sky corner while it is day. */
function drawSunGlow(ctx, game, cam) {
  const f = dayFraction(game.world);
  if (!isDay(game.world)) return;
  // The sun sinks toward the horizon as the day wears on.
  const sunX = VIEW_W - 140 - (f - 0.28) * 420;
  const sunY = 60 + (f - 0.28) * 200;
  const g = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  g.addColorStop(0, 'rgba(255,226,130,0.38)');
  g.addColorStop(0.3, 'rgba(255,210,110,0.16)');
  g.addColorStop(1, 'rgba(255,210,110,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,223,138,0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 12, 0, Math.PI * 2);
  ctx.fill();
  void cam;
}

/** A warm wash at dawn and dusk, so the light itself tells the time. */
function drawTimeTint(ctx, game, cam) {
  const f = dayFraction(game.world);
  let alpha = 0.03; // midday: a whisper of warmth
  if (f >= 0.24 && f < 0.38) alpha = 0.03 + 0.09 * (1 - Math.abs(f - 0.30) / 0.07);
  if (f >= 0.66 && f < 0.80) alpha = 0.03 + 0.11 * (1 - Math.abs(f - 0.75) / 0.05);
  if (alpha <= 0.031) return;
  ctx.fillStyle = `rgba(255,140,50,${Math.min(alpha, 0.14)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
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
  // Fireflies drift over the grass after dark.
  if (dark > 0.4) {
    for (let i = 0; i < 26; i += 1) {
      const fx = hash2(i * 3.7, world.seed) * (world.cx * 2);
      const fy = hash2(i * 9.1, world.seed) * (world.cy * 2);
      if (!isLandAt(world, fx, fy) || isBeachAt(world, fx, fy)) continue;
      const dx = Math.sin(game.time * 0.7 + i * 2.1) * 9;
      const dy = Math.cos(game.time * 0.5 + i * 1.3) * 7;
      const sx = fx + dx - cam.x;
      const sy = fy + dy - cam.y;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      const tw = 0.35 + 0.4 * Math.abs(Math.sin(game.time * 1.8 + i * 2.4));
      ctx.fillStyle = `rgba(190,255,120,${tw * 0.28})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(225,255,150,${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
    ctx.fillStyle = 'rgba(200,200,170,0.7)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 128, 84, 4, 0, Math.PI * 2);
    ctx.arc(VIEW_W - 112, 98, 3, 0, Math.PI * 2);
    ctx.arc(VIEW_W - 118, 78, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A soft darkening at the frame's corners, for a finished, photo-like look. */
function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95,
  );
  g.addColorStop(0, 'rgba(8,10,24,0)');
  g.addColorStop(1, 'rgba(8,10,24,0.26)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
