// SOLAR MERGE — Loop principal 60fps Canvas 2D + física de fusão + power-ups + Pix real

import './styles.css';
import { SolarAudio } from './audio.ts';
import { SOLAR_OFFERS, getSolarOffer } from './meta/offers.ts';
import { checkPendingPixRecovery, runPixCheckout } from './pix.ts';
import {
  clampDropX,
  clearSmallPlanets,
  createWorld,
  drainWorldEvents,
  dropPlanet,
  reviveWorld,
  smashPlanetById,
  stepWorld,
  type SolarWorld,
} from './sim/engine.ts';
import { BOARD, PLANETS } from './sim/planets.ts';

interface SaveData {
  bestScore: number;
  gems: number;
  hammers: number;
  pulses: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

const SAVE_KEY = 'solar_merge_profile_v1';

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        bestScore: parsed.bestScore ?? 0,
        gems: parsed.gems ?? 30,
        // Progresso dotado: começa com 1 Martelo e 1 Pulso grátis para sentir o poder!
        hammers: parsed.hammers ?? 1,
        pulses: parsed.pulses ?? 1,
      };
    }
  } catch {
    // Fallback
  }
  return { bestScore: 0, gems: 30, hammers: 1, pulses: 1 };
}

function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignora
  }
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;
const ctx = canvas.getContext('2d')!;

const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = BOARD.width * dpr;
canvas.height = BOARD.height * dpr;
ctx.scale(dpr, dpr);

const audio = new SolarAudio();
let save = loadSave();
let world: SolarWorld = createWorld();
let aimX = BOARD.width / 2;
let dropCooldownSec = 0;
let hammerMode = false;
let shakeTime = 0;
let particles: Particle[] = [];
let shockwaves: Shockwave[] = [];
let floats: FloatText[] = [];

function showToast(msg: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 2600);
}

function spawnBurst(x: number, y: number, color: string, count: number, maxR: number): void {
  shockwaves.push({ x, y, r: 10, maxR, color, alpha: 0.95 });
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 70 + Math.random() * 190;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color,
      life: 0.55 + Math.random() * 0.25,
      size: 2.5 + Math.random() * 3,
    });
  }
}

function applyOfferToSave(offerId: string): void {
  const offer = getSolarOffer(offerId);
  if (!offer) return;
  save.gems += offer.gems;
  save.hammers += offer.hammers;
  save.pulses += offer.pulses;
  persistSave(save);
  renderHud();
}

function openShopModal(): void {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;font-family:var(--display);font-size:19px;">Loja · Pix Instantâneo</h3>
        <button id="sm-shop-close" class="btn" style="padding:6px 10px;">Fechar</button>
      </div>
      ${SOLAR_OFFERS.map(
        (o) => `
        <div class="offer-row ${o.isBest ? 'best' : ''}">
          <div>
            ${o.badge ? `<span class="badge gold">${o.badge}</span>` : ''}
            <div style="font-weight:700;font-size:13.5px;margin-top:3px;">${o.title}</div>
            <div class="small-muted">${o.subtitle}</div>
          </div>
          <button class="btn btn-primary sm-buy" data-id="${o.id}" style="width:auto;padding:9px 12px;font-size:12.5px;flex-shrink:0;">${o.priceDisplay}</button>
        </div>
      `,
      ).join('')}
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector('#sm-shop-close')?.addEventListener('click', () => modal.remove());
  modal.querySelectorAll('.sm-buy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = (btn as HTMLElement).dataset.id!;
      modal.remove();
      const res = await runPixCheckout(id);
      if (res.approved) {
        applyOfferToSave(id);
        showToast('Pix confirmado! Itens liberados na hora.');
      } else if (res.error) {
        showToast(res.error);
      }
    });
  });
}

function openGameOverModal(): void {
  const bestPlanet = PLANETS[world.highestTier]!;
  const isNewRecord = world.score >= save.bestScore && world.score > 0;
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box">
      <span class="badge ${isNewRecord ? 'gold' : ''}">${isNewRecord ? 'NOVO RECORDE' : 'CÂMARA TRANSBORDOU'}</span>
      <div style="font-family:var(--display);font-size:38px;font-weight:800;margin:8px 0 2px;">${world.score}</div>
      <div class="small-muted" style="margin-bottom:14px;">Maior planeta: <strong style="color:${bestPlanet.coreColor};">${bestPlanet.name}</strong> · Recorde: ${save.bestScore}</div>

      <button id="sm-revive-pix" class="btn btn-primary" style="margin-bottom:8px;">
        Resgate Solar (Limpar Topo + 2 Martelos) · Pix R$ 2,90
      </button>
      <button id="sm-restart" class="btn" style="width:100%;margin-bottom:8px;padding:12px;">Jogar de novo</button>
      <button id="sm-share" class="btn" style="width:100%;border-color:rgba(34,197,94,0.4);color:var(--green);">Desafiar amigo no WhatsApp</button>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector('#sm-revive-pix')?.addEventListener('click', async () => {
    const res = await runPixCheckout('solar_rescue_290');
    if (res.approved) {
      applyOfferToSave('solar_rescue_290');
      const cleared = reviveWorld(world);
      for (const b of cleared) spawnBurst(b.x, b.y, PLANETS[b.tier]!.coreColor, 12, b.radius * 2);
      audio.playPowerup();
      modal.remove();
      showToast('Topo limpo! Continue até o Sol!');
    } else if (res.error) {
      showToast(res.error);
    }
  });

  modal.querySelector('#sm-restart')?.addEventListener('click', () => {
    modal.remove();
    world = createWorld(Date.now());
    hammerMode = false;
    renderHud();
  });

  modal.querySelector('#sm-share')?.addEventListener('click', () => {
    const text = `Fiz ${world.score} pontos e cheguei em ${bestPlanet.name} no SOLAR MERGE! Duvido você criar o Sol: ${window.location.origin}`;
    if (navigator.share) {
      void navigator.share({ title: 'SOLAR MERGE', text, url: window.location.origin }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    }
  });
}

function renderHud(): void {
  const nextDef = PLANETS[world.nextTier]!;
  uiRoot.innerHTML = `
    <div class="hud-top">
      <div class="score-box">
        <div class="score-val">${world.score}</div>
        <div class="score-sub">RECORDE ${save.bestScore} · PRÓX: <span style="color:${nextDef.coreColor};">${nextDef.name.toUpperCase()}</span></div>
      </div>
      <div class="pill-row">
        <span class="pill cyan">${save.gems} Gemas</span>
        <button id="btn-shop" class="btn" style="padding:6px 11px;">Loja Pix</button>
      </div>
    </div>
    <div class="power-bar">
      <button id="btn-hammer" class="btn ${hammerMode ? 'active-tool' : ''}">
        Martelo (${save.hammers})
      </button>
      <button id="btn-pulse" class="btn">
        Pulso (${save.pulses})
      </button>
      <button id="btn-reset" class="btn">
        Reiniciar
      </button>
    </div>
  `;

  uiRoot.querySelector('#btn-shop')?.addEventListener('click', openShopModal);

  uiRoot.querySelector('#btn-hammer')?.addEventListener('click', async () => {
    if (save.hammers <= 0) {
      const res = await runPixCheckout('solar_rescue_290');
      if (res.approved) {
        applyOfferToSave('solar_rescue_290');
        showToast('Pix confirmado: +2 Martelos e +1 Pulso!');
      } else if (res.error) showToast(res.error);
      return;
    }
    hammerMode = !hammerMode;
    renderHud();
    if (hammerMode) showToast('Toque em qualquer planeta para destruir');
  });

  uiRoot.querySelector('#btn-pulse')?.addEventListener('click', async () => {
    if (save.pulses <= 0) {
      const res = await runPixCheckout('solar_rescue_290');
      if (res.approved) {
        applyOfferToSave('solar_rescue_290');
        showToast('Pix confirmado: +1 Pulso e +2 Martelos!');
      } else if (res.error) showToast(res.error);
      return;
    }
    const removed = clearSmallPlanets(world);
    if (removed.length === 0) {
      showToast('Nenhum planeta pequeno para limpar');
      return;
    }
    save.pulses -= 1;
    persistSave(save);
    audio.playPowerup();
    for (const b of removed) spawnBurst(b.x, b.y, PLANETS[b.tier]!.coreColor, 10, b.radius * 2);
    renderHud();
  });

  uiRoot.querySelector('#btn-reset')?.addEventListener('click', () => {
    world = createWorld(Date.now());
    hammerMode = false;
    renderHud();
  });
}

function getCanvasCoords(ev: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * BOARD.width,
    y: ((ev.clientY - rect.top) / rect.height) * BOARD.height,
  };
}

canvas.addEventListener('pointermove', (ev) => {
  const pt = getCanvasCoords(ev);
  aimX = clampDropX(pt.x, world.currentTier);
});

canvas.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  const pt = getCanvasCoords(ev);
  aimX = clampDropX(pt.x, world.currentTier);

  if (hammerMode && save.hammers > 0) {
    // Procura planeta tocado
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      const b = world.bodies[i]!;
      const dx = pt.x - b.x;
      const dy = pt.y - b.y;
      if (dx * dx + dy * dy <= (b.radius + 10) * (b.radius + 10)) {
        const smashed = smashPlanetById(world, b.id);
        if (smashed) {
          save.hammers -= 1;
          persistSave(save);
          hammerMode = false;
          audio.playPowerup();
          spawnBurst(smashed.x, smashed.y, PLANETS[smashed.tier]!.coreColor, 20, smashed.radius * 2.5);
          renderHud();
        }
        return;
      }
    }
    return;
  }

  if (dropCooldownSec <= 0 && !world.gameOver) {
    dropPlanet(world, aimX);
    audio.playDrop();
    dropCooldownSec = 0.32;
    renderHud();
  }
});

function drawPlanet(x: number, y: number, tier: number, alpha = 1): void {
  const def = PLANETS[tier]!;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Brilho externo
  ctx.beginPath();
  ctx.arc(x, y, def.radius + 5, 0, Math.PI * 2);
  ctx.fillStyle = def.glowColor;
  ctx.fill();

  // Gradiente esférico 3D
  const grad = ctx.createRadialGradient(
    x - def.radius * 0.32,
    y - def.radius * 0.32,
    def.radius * 0.12,
    x,
    y,
    def.radius,
  );
  grad.addColorStop(0, def.rimColor);
  grad.addColorStop(0.65, def.coreColor);
  grad.addColorStop(1, '#0b1020');

  ctx.beginPath();
  ctx.arc(x, y, def.radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  if (def.hasRing) {
    ctx.beginPath();
    ctx.ellipse(x, y, def.radius * 1.32, def.radius * 0.32, -0.22, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.75)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.restore();
}

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;

  dropCooldownSec = Math.max(0, dropCooldownSec - dt);
  shakeTime = Math.max(0, shakeTime - dt);

  stepWorld(world, dt);

  for (const ev of drainWorldEvents(world)) {
    if (ev.type === 'merge') {
      const def = PLANETS[ev.newTier]!;
      audio.playMerge(ev.newTier, ev.combo);
      if (navigator.vibrate) navigator.vibrate(ev.newTier >= 5 ? [20, 20, 35] : 14);
      shakeTime = ev.newTier >= 5 ? 0.16 : 0.08;
      spawnBurst(ev.x, ev.y, def.coreColor, 14 + ev.newTier * 2, def.radius * 2.4);
      floats.push({
        x: ev.x,
        y: ev.y - 10,
        text: ev.createdSun ? 'SOL CRIADO! +5000' : ev.combo > 1 ? `${ev.combo}x +${ev.pointsGained}` : `+${ev.pointsGained}`,
        color: def.rimColor,
        alpha: 1,
      });
      if (world.score > save.bestScore) {
        save.bestScore = world.score;
        persistSave(save);
      }
      renderHud();
    } else if (ev.type === 'gameover') {
      if (world.score > save.bestScore) {
        save.bestScore = world.score;
        persistSave(save);
      }
      renderHud();
      openGameOverModal();
    }
  }

  // Render Canvas 2D
  ctx.save();
  ctx.clearRect(0, 0, BOARD.width, BOARD.height);
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  }

  // Linha de perigo no topo
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = world.isDanger ? 'rgba(244, 63, 94, 0.95)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = world.isDanger ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(BOARD.wallPad, BOARD.dangerLineY);
  ctx.lineTo(BOARD.width - BOARD.wallPad, BOARD.dangerLineY);
  ctx.stroke();
  ctx.restore();

  // Guia de queda + planeta pronto para soltar
  if (!world.gameOver && !hammerMode) {
    const px = clampDropX(aimX, world.currentTier);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, BOARD.dropY);
    ctx.lineTo(px, BOARD.height - BOARD.wallPad);
    ctx.stroke();
    drawPlanet(px, BOARD.dropY, world.currentTier, dropCooldownSec > 0 ? 0.45 : 0.95);
  }

  // Planetas físicos
  for (const b of world.bodies) {
    drawPlanet(b.x, b.y, b.tier);
  }

  // Ondas de choque
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i]!;
    sw.r += (sw.maxR - sw.r) * 0.2;
    sw.alpha -= dt * 3.2;
    if (sw.alpha <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life * 1.5);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Textos flutuantes
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]!;
    f.y -= 48 * dt;
    f.alpha -= dt * 1.6;
    if (f.alpha <= 0) {
      floats.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, f.alpha);
    ctx.font = '800 18px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  requestAnimationFrame(loop);
}

// Recupera Pix pago caso o WebView tenha recarregado ao voltar do banco
void checkPendingPixRecovery().then((offerId) => {
  if (offerId) {
    applyOfferToSave(offerId);
    showToast('Pix confirmado! Itens liberados.');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    void checkPendingPixRecovery().then((offerId) => {
      if (offerId) {
        applyOfferToSave(offerId);
        showToast('Pix confirmado! Itens liberados.');
      }
    });
  }
});

renderHud();
requestAnimationFrame(loop);
