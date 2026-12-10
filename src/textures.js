import * as THREE from 'three';

const FONT = '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif';

function finish(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Fit text into maxWidth by shrinking the font size. */
function fitFont(ctx, text, weight, size, maxWidth) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    s -= 2;
  } while (s > 10);
  return s;
}

/** Simple sign: coloured background + centred text (optionally a second line). */
export function signTexture(text, { bg = '#1e293b', fg = '#ffffff', sub = '', subFg, w = 1024, h = 256, radius = 36, border } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, w, h, radius);
  ctx.fill();
  if (border) {
    ctx.lineWidth = 10;
    ctx.strokeStyle = border;
    roundRect(ctx, 8, 8, w - 16, h - 16, radius - 6);
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const main = sub ? h * 0.42 : h * 0.55;
  fitFont(ctx, text, 800, Math.floor(main), w * 0.88);
  ctx.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
  if (sub) {
    ctx.fillStyle = subFg || fg;
    ctx.globalAlpha = 0.85;
    fitFont(ctx, sub, 600, Math.floor(h * 0.2), w * 0.88);
    ctx.fillText(sub, w / 2, h * 0.76);
    ctx.globalAlpha = 1;
  }
  return finish(c);
}

/** Transparent text, e.g. painted on the ground. */
export function groundTextTexture(text, { fg = '#ffffff', w = 2048, h = 256, weight = 900 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(ctx, text, weight, Math.floor(h * 0.7), w * 0.96);
  ctx.fillText(text, w / 2, h / 2);
  return finish(c);
}

/** Face texture for a skill cube. */
export function cubeTexture(label, color, text) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, s, s);
  // subtle bevel
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, s - 20, s - 20);
  ctx.fillStyle = text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(ctx, label, 800, 60, s * 0.82);
  ctx.fillText(label, s / 2, s / 2);
  return finish(c);
}

/** Office facade with a grid of windows. Returns { map, emissive }. */
export function facadeTextures(baseColor, floors, cols = 4) {
  const w = 256;
  const h = Math.max(256, floors * 64);
  const make = (lit) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = lit ? '#000' : baseColor;
    ctx.fillRect(0, 0, w, h);
    const fh = h / floors;
    const cw = w / cols;
    let seed = floors * 13 + cols;
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < cols; i++) {
        const on = rand() > 0.35;
        if (lit) ctx.fillStyle = on ? '#ffd27a' : '#000';
        else ctx.fillStyle = 'rgba(20,35,60,0.75)';
        ctx.fillRect(i * cw + cw * 0.18, f * fh + fh * 0.22, cw * 0.64, fh * 0.56);
        if (!lit) {
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(i * cw + cw * 0.18, f * fh + fh * 0.22, cw * 0.2, fh * 0.56);
        }
      }
    }
    return finish(c);
  };
  return { map: make(false), emissive: make(true) };
}

/** Project billboard screen: a stylised app mock-up. */
export function projectScreenTexture(p) {
  const w = 1024;
  const h = 640;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // browser bar
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, w, 56);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(34 + i * 30, 28, 9, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#1f2a44';
  roundRect(ctx, 140, 14, w - 180, 28, 14);
  ctx.fill();

  // title
  ctx.fillStyle = p.color;
  ctx.fillRect(56, 100, 10, 92);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText(p.title, 86, 100);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(p.date, 88, 170);

  // fake cards
  for (let i = 0; i < 3; i++) {
    const x = 56 + i * 310;
    ctx.fillStyle = '#243049';
    roundRect(ctx, x, 240, 286, 210, 18);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.25 + i * 0.2;
    roundRect(ctx, x + 16, 256, 254, 110, 12);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#475569';
    roundRect(ctx, x + 16, 382, 180, 18, 9);
    ctx.fill();
    roundRect(ctx, x + 16, 412, 120, 18, 9);
    ctx.fill();
  }

  // stack chips
  let x = 56;
  let y = 488;
  ctx.font = `700 26px ${FONT}`;
  for (const s of p.stack) {
    const tw = ctx.measureText(s).width + 36;
    if (x + tw > w - 40) {
      x = 56;
      y += 56;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, y, tw, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(s, x + 18, y + 8);
    x += tw + 12;
  }
  return finish(c);
}

/** Soft round sprite used for smoke / glow. */
export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return finish(c);
}

// ---------------------------------------------------------------------------
// v2 textures: floating labels, info boards, pads, banners, beams
// ---------------------------------------------------------------------------

/** Floating name tag (pill + pointer). Returns { tex, aspect }. */
export function labelTexture(text, color) {
  const w = 1024;
  const h = 260;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.font = `900 120px ${FONT}`;
  const size = fitFont(ctx, text, 900, 120, w - 140);
  const tw = Math.min(w - 40, ctx.measureText(text).width + 120);
  const x = (w - tw) / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = color;
  roundRect(ctx, x, 20, tw, 180, 90);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 26, 196);
  ctx.lineTo(w / 2 + 26, 196);
  ctx.lineTo(w / 2, 240);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  roundRect(ctx, x + 4, 24, tw - 8, 172, 86);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.fillText(text, w / 2, 112);
  return { tex: finish(c), aspect: w / h };
}

/**
 * Readable info board: coloured header + rows of { main, sub, right }.
 * Returns { tex, aspect }.
 */
export function boardTexture({ title, color, rows, footer }) {
  const w = 1024;
  const head = 150;
  const rowH = 128;
  const h = head + rows.length * rowH + (footer ? 84 : 26);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 0, 0, w, h, 34);
  ctx.fill();
  ctx.save();
  roundRect(ctx, 0, 0, w, h, 34);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, head);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  fitFont(ctx, title, 900, 76, w - 80);
  ctx.fillText(title, 44, head / 2 + 4);

  rows.forEach((r, i) => {
    const y = head + i * rowH;
    if (i) {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(44, y, w - 88, 3);
    }
    // bullet
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(62, y + rowH / 2, 12, 0, Math.PI * 2);
    ctx.fill();
    const rightW = r.right ? 250 : 0;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    fitFont(ctx, r.main, 800, r.sub ? 54 : 58, w - 140 - rightW);
    ctx.fillText(r.main, 96, y + (r.sub ? rowH * 0.36 : rowH / 2));
    if (r.sub) {
      ctx.fillStyle = '#475569';
      fitFont(ctx, r.sub, 600, 38, w - 140 - rightW);
      ctx.fillText(r.sub, 96, y + rowH * 0.72);
    }
    if (r.right) {
      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      fitFont(ctx, r.right, 800, 42, rightW - 20);
      ctx.fillText(r.right, w - 44, y + rowH / 2);
    }
  });
  if (footer) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    fitFont(ctx, footer, 700, 34, w - 80);
    ctx.fillText(footer, w / 2, h - 46);
  }
  return { tex: finish(c), aspect: w / h };
}

/** Chevron arrows for boost pads (tiles vertically). */
export function chevronTexture(color = '#22d3ee') {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 34;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(48, 170);
  ctx.lineTo(128, 90);
  ctx.lineTo(208, 170);
  ctx.stroke();
  const tex = finish(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Cloth banner towed by the plane. */
export function bannerTexture(text) {
  const w = 2048;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(ctx, text, 900, 150, w - 100);
  ctx.fillText(text, w / 2, h / 2 + 6);
  return finish(c);
}

/** Vertical fade used for light beams / beacons. */
export function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return finish(c);
}
