// Castaway Isle — floating feedback: wood chips, sparks, dust and the
// little "+1 WOOD" labels that make gathering and building read instantly.

const COLORS = {
  wood: ['#8a5a2b', '#a5713a', '#6b4a1f', '#7fae4e'],
  stone: ['#9a9aa2', '#7d7d8a', '#c2c2c9'],
  berry: ['#e5484d', '#c93338', '#ff8a8a'],
  fiber: ['#d9c95a', '#c9d66b', '#efe08a'],
  craft: ['#ffd23e', '#ffb347', '#fff3b0'],
  hit: ['#ffffff', '#ffe98a', '#ffd23e'],
  dust: ['#d2be96', '#c9b183'],
};

/** A fresh particle list; the game object owns one. */
export function makeParticles() {
  return { list: [] };
}

function add(list, p) {
  if (list.length > 220) list.shift();
  list.push(p);
}

/** A burst of chips or sparks at world position (x, y). */
export function burst(particles, x, y, kind, n = 10) {
  const colors = COLORS[kind] ?? COLORS.craft;
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = kind === 'dust' ? 12 + Math.random() * 18 : 40 + Math.random() * 110;
    add(particles.list, {
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (kind === 'dust' ? 14 : 70),
      life: 0,
      maxLife: kind === 'dust' ? 0.8 : 0.45 + Math.random() * 0.35,
      size: kind === 'dust' ? 4 + Math.random() * 4 : 2.5 + Math.random() * 3,
      color: colors[i % colors.length],
      grav: kind === 'dust' ? -12 : 260,
      text: null,
    });
  }
}

/** A floating label, e.g. "+1 WOOD", that rises and fades. */
export function burstText(particles, x, y, text, color = '#ffe9a8') {
  add(particles.list, {
    x, y, vx: 0, vy: -34, life: 0, maxLife: 1.15, size: 15, color, grav: 0, text,
  });
}

/** Advance every particle by `dt` seconds; dead ones leave the list. */
export function stepParticles(particles, dt) {
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      list.splice(i, 1);
      continue;
    }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
  }
}

/** Draw the particles. Call inside the camera transform (world coords). */
export function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const a = 1 - p.life / p.maxLife;
    if (p.text) {
      ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,16,8,0.85)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.size > 4) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
