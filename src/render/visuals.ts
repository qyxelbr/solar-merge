// Renderizador de cenários (10 padrões geométricos) e formatos de peça (10 formas) a 60fps leve

import type { Body } from '../sim/engine.ts';
import { BOARD, PLANETS } from '../sim/planets.ts';
import type { BgPattern, ShapeStyle } from '../sim/progression.ts';

export interface ActiveVisualStyle {
  bgTop: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  accent: string;
  bgPattern: BgPattern;
  shape: ShapeStyle;
  skinPrimary: string | null;
  skinSecondary: string | null;
}

/** Desenha o cenário dinâmico da Era ou Cenário customizado (zero flocos de neve, 60fps leve) */
export function drawCosmicScene(
  ctx: CanvasRenderingContext2D,
  style: ActiveVisualStyle,
  nowMs: number,
): void {
  const { width, height } = BOARD;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, style.bgTop);
  bgGrad.addColorStop(1, style.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Duas nebulosas suaves em respiração lenta
  const n1x = width * 0.28 + Math.sin(nowMs / 2100) * 32;
  const n1y = height * 0.32 + Math.cos(nowMs / 2400) * 24;
  const g1 = ctx.createRadialGradient(n1x, n1y, 8, n1x, n1y, 195);
  g1.addColorStop(0, style.nebulaA);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  const n2x = width * 0.75 + Math.cos(nowMs / 1900) * 28;
  const n2y = height * 0.74 + Math.sin(nowMs / 2200) * 26;
  const g2 = ctx.createRadialGradient(n2x, n2y, 8, n2x, n2y, 200);
  g2.addColorStop(0, style.nebulaB);
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  // Padrão geométrico próprio de cada Era/Cenário
  ctx.save();
  ctx.strokeStyle = style.accent;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1.3;

  switch (style.bgPattern) {
    case 'grid': {
      const step = 44;
      for (let x = step; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      break;
    }
    case 'waves': {
      for (let row = 1; row <= 6; row++) {
        ctx.beginPath();
        const baseY = row * 82;
        for (let x = 0; x <= width; x += 20) {
          const y = baseY + Math.sin(x * 0.025 + nowMs / 900 + row) * 14;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'hexmesh': {
      const r = 38;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 6; col++) {
          const cx = col * 72 + (row % 2) * 36;
          const cy = row * 68 + 40;
          drawPolygonPath(ctx, cx, cy, r, 6, 0);
          ctx.stroke();
        }
      }
      break;
    }
    case 'beams': {
      const cx = width / 2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 24, 0);
        ctx.lineTo(cx + i * 110, height);
        ctx.stroke();
      }
      break;
    }
    case 'pillars': {
      for (const px of [36, 92, width - 92, width - 36]) {
        ctx.strokeRect(px - 10, 24, 20, height - 48);
      }
      break;
    }
    case 'spiral': {
      const cx = width / 2;
      const cy = height * 0.55;
      const rot = nowMs / 3500;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 8; a += 0.25) {
        const rad = a * 9.5;
        const x = cx + Math.cos(a + rot) * rad;
        const y = cy + Math.sin(a + rot) * rad;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case 'flares': {
      for (let i = 0; i < 5; i++) {
        const y = height - ((nowMs / 18 + i * 120) % (height + 80));
        ctx.beginPath();
        ctx.arc(width / 2, y, 70 + i * 26, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'rings': {
      const cx = width / 2;
      const cy = height * 0.54;
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, i * 44, i * 22, (nowMs / 4000) * (i % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'prism': {
      const cx = width / 2;
      const cy = height * 0.54;
      const rot = nowMs / 3200;
      for (const r of [90, 155, 220]) {
        drawPolygonPath(ctx, cx, cy, r, 3, rot);
        ctx.stroke();
        drawPolygonPath(ctx, cx, cy, r, 3, rot + Math.PI);
        ctx.stroke();
      }
      break;
    }
    case 'orbits':
    default: {
      for (const r of [95, 165, 235]) {
        ctx.beginPath();
        ctx.arc(width / 2, height * 0.55, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  sides: number,
  rotation: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const ang = rotation + (Math.PI * 2 * i) / sides;
    const vx = x + Math.cos(ang) * r;
    const vy = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points: number,
  rotation: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = rotation + (Math.PI * i) / points;
    const vx = x + Math.cos(ang) * r;
    const vy = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

/** Desenha o planeta aplicando o formato dinâmico da Era/Customização + Skin + olhos reativos */
export function drawStyledPlanet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tier: number,
  style: ActiveVisualStyle,
  nowMs: number,
  isDanger: boolean,
  alpha = 1,
  body?: Body,
): void {
  const def = PLANETS[tier]!;
  const r = def.radius;
  const rot = ((body?.id ?? 0) * 0.6 + nowMs / 2400) % (Math.PI * 2);

  const rim = style.skinSecondary ?? def.rimColor;
  const mid = def.midColor;
  const core = style.skinPrimary ?? def.coreColor;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Halo luminoso
  ctx.beginPath();
  ctx.arc(x, y, r + (def.isStar ? 12 : 5), 0, Math.PI * 2);
  ctx.fillStyle = def.glowColor;
  ctx.fill();

  // Traçado do formato principal (muda conforme avança nos 300 níveis ou escolhe em Customizar!)
  switch (style.shape) {
    case 'hex':
      drawPolygonPath(ctx, x, y, r, 6, rot * 0.35);
      break;
    case 'octagon':
      drawPolygonPath(ctx, x, y, r, 8, rot * 0.3);
      break;
    case 'star':
      drawStarPath(ctx, x, y, r + 2, r * 0.78, 8, rot * 0.45);
      break;
    case 'crown':
      drawStarPath(ctx, x, y, r + 3, r * 0.82, 12, rot * 0.4);
      break;
    case 'divine':
      drawPolygonPath(ctx, x, y, r, 6, rot * 0.5);
      break;
    default:
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      break;
  }

  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
  grad.addColorStop(0, rim);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, core);
  ctx.fillStyle = grad;
  ctx.fill();

  // Detalhes extras para formatos especiais (cyber, plasma, rune, vortex, divine)
  if (style.shape === 'cyber') {
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, rot, rot + Math.PI * 1.2);
    ctx.stroke();
  } else if (style.shape === 'plasma') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style.shape === 'rune') {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    drawPolygonPath(ctx, x, y, r * 0.74, 3, rot * 0.6);
    ctx.stroke();
  } else if (style.shape === 'vortex') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, rot + k * Math.PI, rot + k * Math.PI + 1.8);
      ctx.stroke();
    }
  } else if (style.shape === 'divine') {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    drawPolygonPath(ctx, x, y, r * 0.78, 6, -rot * 0.5 + Math.PI / 6);
    ctx.stroke();
  }

  // Brilho especular
  ctx.beginPath();
  ctx.ellipse(x - r * 0.26, y - r * 0.3, r * 0.22, r * 0.13, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fill();

  if (def.hasRing) {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.38, r * 0.32, -0.22, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Olhos expressivos que reagem ao movimento e ao perigo
  if (r >= 20) {
    const eyeSpread = r * 0.26;
    const eyeR = Math.max(2.5, r * 0.09);
    const lookX = body ? Math.max(-2, Math.min(2, body.vx * 0.015)) : 0;
    const lookY = body ? Math.max(-2, Math.min(2, body.vy * 0.01)) : 0;
    const panicking = Boolean(body && isDanger && body.y < BOARD.dangerLineY + 95);

    for (const dir of [-1, 1]) {
      const ex = x + dir * eyeSpread;
      const ey = y - r * 0.04;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR * (panicking ? 1.25 : 1), 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + lookX * 0.4 + eyeR * 0.28, ey + lookY * 0.4 - eyeR * 0.25, eyeR * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, r * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (panicking) {
      ctx.arc(x, y + r * 0.22, eyeR * 0.8, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y + r * 0.14, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
  }

  ctx.restore();
}
