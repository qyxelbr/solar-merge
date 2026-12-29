// SOLAR MERGE — 5 níveis cósmicos vibrantes, planetas expressivos com olhos reativos, Agitar e Pix real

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
  shakeWorld,
  smashPlanetById,
  stepWorld,
  type Body,
  type SolarWorld,
} from './sim/engine.ts';
import { BOARD, PLANETS, getLevelForScore, getNextLevel } from './sim/planets.ts';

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
  size: number;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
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
let shakeCooldownSec = 0;
let hammerMode = false;
let shakeTime = 0;
let currentLevelNum = 1;
let levelFlashAlpha = 0;
let levelBannerText = '';
let levelBannerSub = '';
let levelBannerTimer = 0;
let particles: Particle[] = [];
let shockwaves: Shockwave[] = [];
let floats: FloatText[] = [];

// Campo estelar dinâmico animado em paralaxe
const stars: Star[] = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 67) % 100) * (BOARD.width / 100),
  y: ((i * 39) % 100) * (BOARD.height / 100),
  speed: 14 + (i % 5) * 9,
  size: 1.2 + (i % 3) * 0.9,
  phase: i * 0.8,
}));

function showToast(msg: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 2500);
}

function spawnBurst(x: number, y: number, color: string, count: number, maxR: number): void {
  shockwaves.push({ x, y, r: 10, maxR, color, alpha: 0.95 });
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 80 + Math.random() * 210;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color,
      life: 0.55 + Math.random() * 0.3,
      size: 2.5 + Math.random() * 3.5,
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
  const lvl = getLevelForScore(world.score);
  const isNewRecord = world.score >= save.bestScore && world.score > 0;
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box">
      <span class="badge ${isNewRecord ? 'gold' : ''}">${isNewRecord ? 'NOVO RECORDE' : `NÍVEL ${lvl.level} · ${lvl.name}`}</span>
      <div style="font-family:var(--display);font-size:38px;font-weight:800;margin:8px 0 2px;">${world.score}</div>
      <div class="small-muted" style="margin-bottom:14px;">Maior planeta: <strong style="color:${bestPlanet.midColor};">${bestPlanet.name}</strong> · Recorde: ${save.bestScore}</div>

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
      for (const b of cleared) spawnBurst(b.x, b.y, PLANETS[b.tier]!.midColor, 14, b.radius * 2);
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
    currentLevelNum = 1;
    hammerMode = false;
    renderHud();
  });

  modal.querySelector('#sm-share')?.addEventListener('click', () => {
    const text = `Cheguei ao Nível ${lvl.level} (${lvl.name}) com ${world.score} pontos e criei ${bestPlanet.name} no SOLAR MERGE! Duvido você criar o Sol: ${window.location.origin}`;
    if (navigator.share) {
      void navigator.share({ title: 'SOLAR MERGE', text, url: window.location.origin }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    }
  });
}

function renderHud(): void {
  const nextDef = PLANETS[world.nextTier]!;
  const lvl = getLevelForScore(world.score);
  const nextLvl = getNextLevel(world.score);
  const lvlPct = nextLvl
    ? Math.min(100, Math.round(((world.score - lvl.minScore) / Math.max(1, nextLvl.minScore - lvl.minScore)) * 100))
    : 100;

  canvas.style.borderColor = lvl.accent;
  canvas.style.boxShadow = `0 16px 48px ${lvl.nebulaA}`;

  const shakeReady = shakeCooldownSec <= 0;

  uiRoot.innerHTML = `
    <div class="evo-strip" title="Escala de evolução até o Sol">
      ${PLANETS.map((p) => {
        const unlocked = p.tier <= world.highestTier;
        const size = 9 + Math.round(p.tier * 0.9);
        return `<span class="evo-dot" style="width:${size}px;height:${size}px;background:${p.midColor};opacity:${unlocked ? 1 : 0.25};box-shadow:${unlocked ? `0 0 8px ${p.midColor}` : 'none'};"></span>`;
      }).join('')}
    </div>

    <div class="level-bar-wrap">
      <span class="level-tag" style="color:${lvl.accent};">NV.${lvl.level} · ${lvl.name}</span>
      <div class="level-track">
        <div class="level-fill" style="width:${lvlPct}%;background:${lvl.accent};"></div>
      </div>
      <span class="level-tag" style="color:var(--muted);">${nextLvl ? `${lvlPct}%` : 'MÁX'}</span>
    </div>

    <div class="hud-top">
      <div class="score-box">
        <div class="score-val">${world.score}</div>
        <div class="score-sub">REC ${save.bestScore} · PRÓX: <span style="color:${nextDef.midColor};">${nextDef.name.toUpperCase()}</span></div>
      </div>
      <div class="pill-row">
        <span class="pill cyan">${save.gems} Gemas</span>
        <button id="btn-shop" class="btn" style="padding:6px 11px;border-color:rgba(250,204,21,0.45);color:var(--gold);">Loja Pix</button>
      </div>
    </div>

    <div class="power-bar">
      <button id="btn-hammer" class="btn ${hammerMode ? 'active-tool' : ''}">Martelo (${save.hammers})</button>
      <button id="btn-pulse" class="btn">Pulso (${save.pulses})</button>
      <button id="btn-shake" class="btn" ${shakeReady ? '' : 'disabled'}>${shakeReady ? 'Agitar' : `${Math.ceil(shakeCooldownSec)}s`}</button>
      <button id="btn-reset" class="btn">Novo</button>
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
    shakeTime = 0.2;
    for (const b of removed) spawnBurst(b.x, b.y, PLANETS[b.tier]!.midColor, 12, b.radius * 2);
    renderHud();
  });

  uiRoot.querySelector('#btn-shake')?.addEventListener('click', () => {
    if (shakeCooldownSec > 0 || world.bodies.length === 0) return;
    audio.unlock();
    shakeWorld(world);
    audio.playPowerup();
    if (navigator.vibrate) navigator.vibrate([25, 20, 25]);
    shakeTime = 0.28;
    shakeCooldownSec = 12;
    renderHud();
  });

  uiRoot.querySelector('#btn-reset')?.addEventListener('click', () => {
    world = createWorld(Date.now());
    currentLevelNum = 1;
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
          shakeTime = 0.16;
          spawnBurst(smashed.x, smashed.y, PLANETS[smashed.tier]!.midColor, 22, smashed.radius * 2.6);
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
    dropCooldownSec = 0.28;
    renderHud();
  }
});

/** Desenha planeta vibrante com faixas, anéis, brilho solar e olhos reativos */
function drawPlanet(x: number, y: number, tier: number, alpha = 1, body?: Body): void {
  const def = PLANETS[tier]!;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Halo luminoso
  ctx.beginPath();
  ctx.arc(x, y, def.radius + (def.isStar ? 14 : 6), 0, Math.PI * 2);
  ctx.fillStyle = def.glowColor;
  ctx.fill();

  // Gradiente esférico vibrante
  const grad = ctx.createRadialGradient(
    x - def.radius * 0.34,
    y - def.radius * 0.34,
    def.radius * 0.1,
    x,
    y,
    def.radius,
  );
  grad.addColorStop(0, def.rimColor);
  grad.addColorStop(0.52, def.midColor);
  grad.addColorStop(1, def.coreColor);

  ctx.beginPath();
  ctx.arc(x, y, def.radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Faixas planetárias ou continentes recortados dentro da esfera
  if (def.stripeColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, def.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = def.stripeColor;
    ctx.fillRect(x - def.radius, y - def.radius * 0.32, def.radius * 2, def.radius * 0.22);
    ctx.fillRect(x - def.radius, y + def.radius * 0.2, def.radius * 2, def.radius * 0.18);
    ctx.restore();
  }

  // Brilho especular suave
  ctx.beginPath();
  ctx.ellipse(x - def.radius * 0.28, y - def.radius * 0.32, def.radius * 0.24, def.radius * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();

  // Anéis de Saturno
  if (def.hasRing) {
    ctx.beginPath();
    ctx.ellipse(x, y, def.radius * 1.38, def.radius * 0.32, -0.22, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }

  // Olhos expressivos que reagem ao perigo e dão vida aos planetas!
  if (def.radius >= 20) {
    const eyeSpread = def.radius * 0.27;
    const eyeR = Math.max(2.6, def.radius * 0.095);
    const lookX = body ? Math.max(-2, Math.min(2, body.vx * 0.015)) : 0;
    const lookY = body ? Math.max(-2, Math.min(2, body.vy * 0.01)) : 0;
    const panicking = Boolean(body && world.isDanger && body.y < BOARD.dangerLineY + 95);

    for (const dir of [-1, 1]) {
      const ex = x + dir * eyeSpread;
      const ey = y - def.radius * 0.04;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR * (panicking ? 1.25 : 1), 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + lookX * 0.4 + eyeR * 0.28, ey + lookY * 0.4 - eyeR * 0.25, eyeR * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // Boca sorridente (ou "O" assustado perto da linha de perigo)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, def.radius * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (panicking) {
      ctx.arc(x, y + def.radius * 0.22, eyeR * 0.8, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y + def.radius * 0.14, def.radius * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
  }

  ctx.restore();
}

let lastTime = performance.now();
let prevShakeInt = 0;

function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;

  dropCooldownSec = Math.max(0, dropCooldownSec - dt);
  shakeTime = Math.max(0, shakeTime - dt);
  levelFlashAlpha = Math.max(0, levelFlashAlpha - dt * 1.4);
  levelBannerTimer = Math.max(0, levelBannerTimer - dt);

  if (shakeCooldownSec > 0) {
    shakeCooldownSec = Math.max(0, shakeCooldownSec - dt);
    const curInt = Math.ceil(shakeCooldownSec);
    if (curInt !== prevShakeInt) {
      prevShakeInt = curInt;
      renderHud();
    }
  }

  stepWorld(world, dt);

  for (const ev of drainWorldEvents(world)) {
    if (ev.type === 'merge') {
      const def = PLANETS[ev.newTier]!;
      audio.playMerge(ev.newTier, ev.combo);
      if (navigator.vibrate) navigator.vibrate(ev.newTier >= 5 ? [20, 20, 35] : 14);
      shakeTime = ev.newTier >= 5 ? 0.18 : 0.09;
      spawnBurst(ev.x, ev.y, def.midColor, 16 + ev.newTier * 2, def.radius * 2.5);
      floats.push({
        x: ev.x,
        y: ev.y - 10,
        text: ev.createdSun ? 'SOL CRIADO! +6000' : ev.combo > 1 ? `FEBRE ${ev.combo}x +${ev.pointsGained}` : `+${ev.pointsGained}`,
        color: def.rimColor,
        alpha: 1,
        size: ev.combo > 1 ? 22 : 18,
      });

      if (world.score > save.bestScore) {
        save.bestScore = world.score;
        persistSave(save);
      }

      // Verifica mudança de Nível Cósmico!
      const newLvl = getLevelForScore(world.score);
      if (newLvl.level > currentLevelNum) {
        currentLevelNum = newLvl.level;
        levelFlashAlpha = 0.55;
        levelBannerText = `NÍVEL ${newLvl.level} · ${newLvl.name}`;
        levelBannerSub = newLvl.rewardGems > 0 ? `+${newLvl.rewardGems} GEMAS DE BÔNUS!` : 'NOVA GALÁXIA!';
        levelBannerTimer = 2.4;
        if (newLvl.rewardGems > 0) {
          save.gems += newLvl.rewardGems;
          persistSave(save);
        }
        audio.playLevelUp();
        if (navigator.vibrate) navigator.vibrate([25, 25, 45]);
        spawnBurst(BOARD.width / 2, BOARD.height * 0.38, newLvl.accent, 36, 170);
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

  const lvl = getLevelForScore(world.score);

  // Render Canvas 2D colorido por nível
  ctx.save();
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  // 1. Fundo de nebulosa gradiente do nível atual
  const bgGrad = ctx.createLinearGradient(0, 0, 0, BOARD.height);
  bgGrad.addColorStop(0, lvl.bgTop);
  bgGrad.addColorStop(1, lvl.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, BOARD.width, BOARD.height);

  // Nebulosas pulsantes em movimento
  const nebX1 = BOARD.width * 0.25 + Math.sin(now / 1800) * 35;
  const nebY1 = BOARD.height * 0.3 + Math.cos(now / 2100) * 28;
  const neb1 = ctx.createRadialGradient(nebX1, nebY1, 10, nebX1, nebY1, 190);
  neb1.addColorStop(0, lvl.nebulaA);
  neb1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, BOARD.width, BOARD.height);

  const nebX2 = BOARD.width * 0.78 + Math.cos(now / 1600) * 30;
  const nebY2 = BOARD.height * 0.72 + Math.sin(now / 1900) * 30;
  const neb2 = ctx.createRadialGradient(nebX2, nebY2, 10, nebX2, nebY2, 200);
  neb2.addColorStop(0, lvl.nebulaB);
  neb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, BOARD.width, BOARD.height);

  // 2. Estrelas dinâmicas
  for (const s of stars) {
    s.y += s.speed * dt * (1 + (lvl.level - 1) * 0.25);
    if (s.y > BOARD.height) s.y = -4;
    const twinkle = 0.35 + 0.55 * Math.abs(Math.sin(now / 600 + s.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = lvl.starColor;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 3. Linha de perigo no topo
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = world.isDanger ? 'rgba(244, 63, 94, 0.98)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = world.isDanger ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(BOARD.wallPad, BOARD.dangerLineY);
  ctx.lineTo(BOARD.width - BOARD.wallPad, BOARD.dangerLineY);
  ctx.stroke();
  ctx.restore();

  // 4. Guia de mira luminosa + planeta pronto para soltar
  if (!world.gameOver && !hammerMode) {
    const px = clampDropX(aimX, world.currentTier);
    ctx.strokeStyle = lvl.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, BOARD.dropY);
    ctx.lineTo(px, BOARD.height - BOARD.wallPad);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawPlanet(px, BOARD.dropY, world.currentTier, dropCooldownSec > 0 ? 0.45 : 0.98);
  }

  // 5. Planetas físicos
  for (const b of world.bodies) {
    drawPlanet(b.x, b.y, b.tier, 1, b);
  }

  // 6. Ondas de choque
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i]!;
    sw.r += (sw.maxR - sw.r) * 0.22;
    sw.alpha -= dt * 3;
    if (sw.alpha <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 7. Partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 8. Textos flutuantes
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]!;
    f.y -= 52 * dt;
    f.alpha -= dt * 1.5;
    if (f.alpha <= 0) {
      floats.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, f.alpha);
    ctx.font = `800 ${f.size}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  // 9. Flash e Banner de Novo Nível
  if (levelFlashAlpha > 0.01) {
    ctx.fillStyle = lvl.accent;
    ctx.globalAlpha = levelFlashAlpha * 0.45;
    ctx.fillRect(0, 0, BOARD.width, BOARD.height);
    ctx.globalAlpha = 1;
  }

  if (levelBannerTimer > 0) {
    const alpha = Math.min(1, levelBannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7, 10, 20, 0.85)';
    ctx.fillRect(24, BOARD.height * 0.32, BOARD.width - 48, 72);
    ctx.strokeStyle = lvl.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, BOARD.height * 0.32, BOARD.width - 48, 72);
    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = lvl.accent;
    ctx.fillText(levelBannerText, BOARD.width / 2, BOARD.height * 0.32 + 32);
    ctx.font = '700 12px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(levelBannerSub, BOARD.width / 2, BOARD.height * 0.32 + 54);
    ctx.restore();
  }

  ctx.restore();
  requestAnimationFrame(loop);
}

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
