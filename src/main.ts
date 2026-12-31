// SOLAR MERGE — 300 níveis em 10 Eras, 120 customizações combináveis, 60fps leve e Pix real

import './styles.css';
import { SolarAudio } from './audio.ts';
import {
  CUSTOM_CATALOG,
  getCatalogByCategory,
  getCustomItem,
  type CustomCategory,
} from './meta/catalog.ts';
import { SOLAR_OFFERS, getSolarOffer } from './meta/offers.ts';
import { checkPendingPixRecovery, restorePixByPaymentId, runPixCheckout } from './pix.ts';
import { drawCosmicScene, drawStyledPlanet, type ActiveVisualStyle } from './render/visuals.ts';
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
  type SolarWorld,
} from './sim/engine.ts';
import { BOARD, PLANETS } from './sim/planets.ts';
import { MAX_LEVEL, getLevelConfig } from './sim/progression.ts';

interface SaveData {
  bestScore: number;
  level: number;
  gems: number;
  hammers: number;
  pulses: number;
  ownedItems: string[];
  equipped: {
    skin: string;
    shape: string;
    scene: string;
    fx: string;
  };
  restoredPaymentIds: string[];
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

const SAVE_KEY = 'solar_merge_profile_v2';
const MAX_PARTICLES = 60;

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      return {
        bestScore: p.bestScore ?? 0,
        level: Math.max(1, Math.min(MAX_LEVEL, p.level ?? 1)),
        gems: p.gems ?? 45,
        hammers: p.hammers ?? 1,
        pulses: p.pulses ?? 1,
        ownedItems: Array.isArray(p.ownedItems)
          ? p.ownedItems
          : ['skin_0', 'shape_0', 'scene_0', 'fx_0'],
        equipped: {
          skin: p.equipped?.skin ?? 'skin_0',
          shape: p.equipped?.shape ?? 'shape_0',
          scene: p.equipped?.scene ?? 'scene_0',
          fx: p.equipped?.fx ?? 'fx_0',
        },
        restoredPaymentIds: Array.isArray(p.restoredPaymentIds) ? p.restoredPaymentIds : [],
      };
    }
  } catch {
    // Fallback
  }
  return {
    bestScore: 0,
    level: 1,
    gems: 45,
    hammers: 1,
    pulses: 1,
    ownedItems: ['skin_0', 'shape_0', 'scene_0', 'fx_0'],
    equipped: { skin: 'skin_0', shape: 'shape_0', scene: 'scene_0', fx: 'fx_0' },
    restoredPaymentIds: [],
  };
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
let world: SolarWorld = createWorld(Date.now(), save.level);
let aimX = BOARD.width / 2;
let dropCooldownSec = 0;
let shakeCooldownSec = 0;
let hammerMode = false;
let shakeTime = 0;
let levelFlashAlpha = 0;
let levelBannerText = '';
let levelBannerSub = '';
let levelBannerTimer = 0;
let particles: Particle[] = [];
let shockwaves: Shockwave[] = [];
let floats: FloatText[] = [];

function showToast(msg: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 2500);
}

/** Resolve o visual ativo combinando a Era do nível (1..300) + customizações equipadas */
function getActiveVisualStyle(): ActiveVisualStyle {
  const cfg = getLevelConfig(world.level);
  const era = cfg.era;
  const skin = getCustomItem(save.equipped.skin);
  const shapeItem = getCustomItem(save.equipped.shape);
  const sceneItem = getCustomItem(save.equipped.scene);

  const customSceneActive = sceneItem && sceneItem.id !== 'scene_0';
  const customShapeActive = shapeItem && shapeItem.id !== 'shape_0';
  const customSkinActive = skin && skin.id !== 'skin_0';

  return {
    bgTop: customSceneActive ? sceneItem.primaryColor : era.bgTop,
    bgBottom: era.bgBottom,
    nebulaA: era.nebulaA,
    nebulaB: era.nebulaB,
    accent: customSceneActive ? sceneItem.secondaryColor : era.accent,
    bgPattern: customSceneActive && sceneItem.bgPattern ? sceneItem.bgPattern : era.bgPattern,
    shape: customShapeActive && shapeItem.shapeStyle ? shapeItem.shapeStyle : era.shape,
    skinPrimary: customSkinActive ? skin.primaryColor : null,
    skinSecondary: customSkinActive ? skin.secondaryColor : null,
  };
}

function spawnBurst(x: number, y: number, fallbackColor: string, count: number, maxR: number): void {
  const fx = getCustomItem(save.equipped.fx);
  const color = fx && fx.id !== 'fx_0' ? fx.primaryColor : fallbackColor;
  const mode = fx?.fxMode ?? 'ring';

  shockwaves.push({ x, y, r: 10, maxR, color, alpha: 0.95 });
  if (mode === 'double' || mode === 'prism') {
    shockwaves.push({ x, y, r: 4, maxR: maxR * 1.35, color: fx?.secondaryColor ?? '#ffffff', alpha: 0.85 });
  }

  const budget = Math.min(count, Math.max(0, MAX_PARTICLES - particles.length));
  for (let i = 0; i < budget; i++) {
    const angle = (Math.PI * 2 * i) / Math.max(1, budget) + Math.random() * 0.4;
    const spd = 75 + Math.random() * 195;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color: i % 2 === 0 ? color : fx?.secondaryColor ?? '#ffffff',
      life: 0.48 + Math.random() * 0.25,
      size: 2.2 + Math.random() * 3,
    });
  }
}

function applyOfferToSave(offerId: string, paymentId?: string): void {
  const offer = getSolarOffer(offerId);
  if (!offer) return;
  if (paymentId && save.restoredPaymentIds.includes(paymentId)) return;
  save.gems += offer.gems;
  save.hammers += offer.hammers;
  save.pulses += offer.pulses;
  if (paymentId) save.restoredPaymentIds.push(paymentId);
  persistSave(save);
  renderHud();
}

function openCustomizeModal(initialTab: CustomCategory = 'skin'): void {
  const modal = document.createElement('div');
  modal.className = 'modal';
  let activeTab: CustomCategory = initialTab;

  const tabMeta: Array<{ id: CustomCategory; label: string }> = [
    { id: 'skin', label: 'Skins (30)' },
    { id: 'shape', label: 'Formatos (30)' },
    { id: 'scene', label: 'Cenários (30)' },
    { id: 'fx', label: 'Efeitos (30)' },
  ];

  const renderModal = () => {
    const items = getCatalogByCategory(activeTab);
    modal.innerHTML = `
      <div class="modal-box" style="width:min(95vw,410px);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;font-family:var(--display);font-size:18px;">Customizar · ${CUSTOM_CATALOG.length} itens</h3>
          <button id="cm-close" class="btn" style="padding:5px 10px;">Fechar</button>
        </div>
        <div class="small-muted" style="margin-bottom:8px;">Saldo: <strong style="color:var(--cyan);">${save.gems} Gemas</strong> · Desbloqueio permanente</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:10px;">
          ${tabMeta
            .map(
              (t) =>
                `<button class="btn cm-tab ${t.id === activeTab ? 'active-tool' : ''}" data-tab="${t.id}" style="padding:6px 4px;font-size:10.5px;">${t.label}</button>`,
            )
            .join('')}
        </div>
        <div style="max-height:54vh;overflow-y:auto;padding-right:2px;">
          ${items
            .map((item) => {
              const owned = save.ownedItems.includes(item.id);
              const equipped = save.equipped[activeTab] === item.id;
              return `
                <div class="offer-row ${equipped ? 'best' : ''}" style="padding:8px 10px;">
                  <div style="display:flex;align-items:center;gap:9px;">
                    <span style="width:24px;height:24px;border-radius:${activeTab === 'shape' ? '6px' : '50%'};background:radial-gradient(circle at 30% 30%, ${item.secondaryColor}, ${item.primaryColor});box-shadow:0 0 10px ${item.primaryColor};flex-shrink:0;"></span>
                    <div>
                      <div style="font-weight:700;font-size:12.5px;">${item.name} ${equipped ? '<span class="badge">ATIVO</span>' : ''}</div>
                      <div class="small-muted" style="font-size:10.5px;">${owned ? 'Desbloqueado' : `${item.gemCost} Gemas ou Pix ${item.pixDisplay}`}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    ${
                      owned
                        ? `<button class="btn cm-equip" data-id="${item.id}" style="padding:6px 9px;font-size:11px;">${equipped ? 'Usando' : 'Usar'}</button>`
                        : `
                          <button class="btn cm-buy-gem" data-id="${item.id}" style="padding:6px 8px;font-size:10.5px;">${item.gemCost}G</button>
                          <button class="btn btn-primary cm-buy-pix" data-id="${item.id}" style="width:auto;padding:6px 8px;font-size:10.5px;">${item.pixDisplay}</button>
                        `
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    modal.querySelector('#cm-close')?.addEventListener('click', () => modal.remove());
    modal.querySelectorAll('.cm-tab').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = (b as HTMLElement).dataset.tab as CustomCategory;
        renderModal();
      });
    });

    modal.querySelectorAll('.cm-equip').forEach((b) => {
      b.addEventListener('click', () => {
        const id = (b as HTMLElement).dataset.id!;
        save.equipped[activeTab] = id;
        persistSave(save);
        renderHud();
        renderModal();
      });
    });

    modal.querySelectorAll('.cm-buy-gem').forEach((b) => {
      b.addEventListener('click', () => {
        const item = getCustomItem((b as HTMLElement).dataset.id!);
        if (!item) return;
        if (save.gems < item.gemCost) {
          showToast(`Faltam ${item.gemCost - save.gems} gemas — desbloqueie no Pix!`);
          return;
        }
        save.gems -= item.gemCost;
        if (!save.ownedItems.includes(item.id)) save.ownedItems.push(item.id);
        save.equipped[item.category] = item.id;
        persistSave(save);
        audio.playLevelUp();
        renderHud();
        renderModal();
        showToast(`${item.name} equipado!`);
      });
    });

    modal.querySelectorAll('.cm-buy-pix').forEach((b) => {
      b.addEventListener('click', async () => {
        const item = getCustomItem((b as HTMLElement).dataset.id!);
        if (!item) return;
        modal.remove();
        const res = await runPixCheckout(item.pixOfferId);
        if (res.approved) {
          applyOfferToSave(item.pixOfferId, res.paymentId);
          if (!save.ownedItems.includes(item.id)) save.ownedItems.push(item.id);
          save.equipped[item.category] = item.id;
          persistSave(save);
          audio.playLevelUp();
          renderHud();
          showToast(`Pix confirmado! ${item.name} equipado!`);
        } else if (res.error) {
          showToast(res.error);
        }
      });
    });
  };

  document.body.appendChild(modal);
  renderModal();
}

function openShopModal(): void {
  const packOffers = SOLAR_OFFERS.filter((o) => !o.id.startsWith('skin_'));
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;font-family:var(--display);font-size:19px;">Loja · Pix Instantâneo</h3>
        <button id="sm-shop-close" class="btn" style="padding:6px 10px;">Fechar</button>
      </div>
      ${packOffers
        .map(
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
        )
        .join('')}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);text-align:left;">
        <div class="small-muted" style="margin-bottom:6px;">Trocou de celular? Restaure pelo nº da transação Pix:</div>
        <div style="display:flex;gap:6px;">
          <input id="sm-restore-id" type="text" placeholder="Ex: 196829341111" style="flex:1;background:#070a14;color:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:8px 10px;font-size:12px;" />
          <button id="sm-restore-btn" class="btn" style="padding:8px 12px;">Restaurar</button>
        </div>
      </div>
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
        applyOfferToSave(id, res.paymentId);
        showToast(`Pix confirmado! Recibo #${res.paymentId ?? ''}`);
      } else if (res.error) showToast(res.error);
    });
  });

  modal.querySelector('#sm-restore-btn')?.addEventListener('click', async () => {
    const input = modal.querySelector('#sm-restore-id') as HTMLInputElement | null;
    const pid = input?.value.trim() ?? '';
    const r = await restorePixByPaymentId(pid);
    if (r.ok && r.offerId) {
      applyOfferToSave(r.offerId, pid.replace(/\D/g, ''));
      modal.remove();
      showToast(r.message);
    } else showToast(r.message);
  });
}

function openGameOverModal(): void {
  const bestPlanet = PLANETS[world.highestTier]!;
  const cfg = getLevelConfig(world.level);
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box">
      <span class="badge gold">NÍVEL ${cfg.level}/300 · ${cfg.era.name}</span>
      <div style="font-family:var(--display);font-size:38px;font-weight:800;margin:8px 0 2px;">${world.score}</div>
      <div class="small-muted" style="margin-bottom:14px;">Maior planeta: <strong style="color:${bestPlanet.midColor};">${bestPlanet.name}</strong> · Recorde: ${save.bestScore}</div>

      <button id="sm-revive-pix" class="btn btn-primary" style="margin-bottom:8px;">
        Resgate Solar (Limpar Topo + 2 Martelos) · Pix R$ 2,90
      </button>
      <button id="sm-restart" class="btn" style="width:100%;margin-bottom:8px;padding:12px;">Jogar de novo (Nível ${save.level})</button>
      <button id="sm-share" class="btn" style="width:100%;border-color:rgba(34,197,94,0.4);color:var(--green);">Desafiar amigo no WhatsApp</button>
      <a href="https://qyxelbr.itch.io/" target="_blank" rel="noopener noreferrer" class="small-muted" style="display:block;text-align:center;margin-top:10px;text-decoration:none;opacity:0.85;">Mais jogos grátis da Qyxel →</a>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector('#sm-revive-pix')?.addEventListener('click', async () => {
    const res = await runPixCheckout('solar_rescue_290');
    if (res.approved) {
      applyOfferToSave('solar_rescue_290', res.paymentId);
      const cleared = reviveWorld(world);
      for (const b of cleared) spawnBurst(b.x, b.y, PLANETS[b.tier]!.midColor, 10, b.radius * 2);
      audio.playPowerup();
      modal.remove();
      showToast('Topo limpo! Continue subindo!');
    } else if (res.error) showToast(res.error);
  });

  modal.querySelector('#sm-restart')?.addEventListener('click', () => {
    modal.remove();
    world = createWorld(Date.now(), save.level);
    hammerMode = false;
    renderHud();
  });

  modal.querySelector('#sm-share')?.addEventListener('click', () => {
    const text = `Cheguei ao Nível ${cfg.level}/300 (${cfg.era.name}) com ${world.score} pontos no SOLAR MERGE! Duvido passar de mim: ${window.location.origin}`;
    if (navigator.share) {
      void navigator.share({ title: 'SOLAR MERGE', text, url: window.location.origin }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    }
  });
}

function renderHud(): void {
  const nextDef = PLANETS[world.nextTier]!;
  const cfg = getLevelConfig(world.level);
  const style = getActiveVisualStyle();
  const lvlPct = Math.min(100, Math.round((world.score / Math.max(1, cfg.targetScore)) * 100));

  canvas.style.borderColor = style.accent;
  canvas.style.boxShadow = `0 14px 44px ${style.nebulaA}`;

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
      <span class="level-tag" style="color:${style.accent};">NV.${cfg.level}/300 · ${cfg.era.name.toUpperCase()}</span>
      <div class="level-track">
        <div class="level-fill" style="width:${lvlPct}%;background:${style.accent};"></div>
      </div>
      <span class="level-tag" style="color:var(--muted);">${lvlPct}%</span>
    </div>

    <div class="hud-top">
      <div class="score-box">
        <div class="score-val">${world.score}</div>
        <div class="score-sub">META ${cfg.targetScore} · PRÓX: <span style="color:${nextDef.midColor};">${nextDef.name.toUpperCase()}</span></div>
      </div>
      <div class="pill-row">
        <span class="pill cyan">${save.gems}G</span>
        <button id="btn-custom" class="btn" style="padding:6px 9px;">Customizar</button>
        <button id="btn-shop" class="btn" style="padding:6px 10px;border-color:rgba(250,204,21,0.45);color:var(--gold);">Loja Pix</button>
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
  uiRoot.querySelector('#btn-custom')?.addEventListener('click', () => openCustomizeModal('skin'));

  uiRoot.querySelector('#btn-hammer')?.addEventListener('click', async () => {
    if (save.hammers <= 0) {
      const res = await runPixCheckout('solar_rescue_290');
      if (res.approved) {
        applyOfferToSave('solar_rescue_290', res.paymentId);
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
        applyOfferToSave('solar_rescue_290', res.paymentId);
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
    for (const b of removed) spawnBurst(b.x, b.y, PLANETS[b.tier]!.midColor, 10, b.radius * 2);
    renderHud();
  });

  uiRoot.querySelector('#btn-shake')?.addEventListener('click', () => {
    if (shakeCooldownSec > 0 || world.bodies.length === 0) return;
    audio.unlock();
    shakeWorld(world);
    audio.playPowerup();
    if (navigator.vibrate) navigator.vibrate([25, 20, 25]);
    shakeTime = 0.26;
    shakeCooldownSec = 12;
    renderHud();
  });

  uiRoot.querySelector('#btn-reset')?.addEventListener('click', () => {
    world = createWorld(Date.now(), save.level);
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
  aimX = clampDropX(getCanvasCoords(ev).x, world.currentTier);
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
          spawnBurst(smashed.x, smashed.y, PLANETS[smashed.tier]!.midColor, 18, smashed.radius * 2.5);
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
    dropCooldownSec = 0.26;
    renderHud();
  }
});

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
      shakeTime = ev.newTier >= 5 ? 0.16 : 0.08;
      spawnBurst(ev.x, ev.y, def.midColor, 14 + ev.newTier, def.radius * 2.4);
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
      }

      // Verifica avanço nos 300 níveis!
      const curCfg = getLevelConfig(world.level);
      if (world.score >= curCfg.targetScore && world.level < MAX_LEVEL) {
        world.level += 1;
        save.level = Math.max(save.level, world.level);
        save.gems += curCfg.rewardGems;
        const nextCfg = getLevelConfig(world.level);
        const eraChanged = nextCfg.era.eraIndex !== curCfg.era.eraIndex;
        levelFlashAlpha = eraChanged ? 0.65 : 0.4;
        levelBannerText = `NÍVEL ${nextCfg.level}/300 · ${nextCfg.era.name.toUpperCase()}`;
        levelBannerSub = eraChanged
          ? `NOVA ERA E NOVO FORMATO! +${curCfg.rewardGems} GEMAS`
          : `+${curCfg.rewardGems} GEMAS DE BÔNUS`;
        levelBannerTimer = 2.3;
        audio.playLevelUp();
        if (navigator.vibrate) navigator.vibrate([25, 25, 45]);
        spawnBurst(BOARD.width / 2, BOARD.height * 0.36, nextCfg.era.accent, 28, 165);
      }

      persistSave(save);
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

  const style = getActiveVisualStyle();

  ctx.save();
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
  }

  // 1. Cenário dinâmico (sem flocos de neve)
  drawCosmicScene(ctx, style, now);

  // 2. Linha de perigo
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = world.isDanger ? 'rgba(244, 63, 94, 0.98)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = world.isDanger ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(BOARD.wallPad, BOARD.dangerLineY);
  ctx.lineTo(BOARD.width - BOARD.wallPad, BOARD.dangerLineY);
  ctx.stroke();
  ctx.restore();

  // 3. Mira e peça pronta para soltar
  if (!world.gameOver && !hammerMode) {
    const px = clampDropX(aimX, world.currentTier);
    ctx.strokeStyle = style.accent;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, BOARD.dropY);
    ctx.lineTo(px, BOARD.height - BOARD.wallPad);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawStyledPlanet(ctx, px, BOARD.dropY, world.currentTier, style, now, false, dropCooldownSec > 0 ? 0.45 : 0.98);
  }

  // 4. Peças físicas com formato dinâmico
  for (const b of world.bodies) {
    drawStyledPlanet(ctx, b.x, b.y, b.tier, style, now, world.isDanger, 1, b);
  }

  // 5. Ondas de choque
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
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 6. Partículas (limitadas a 60 para 60fps liso em celulares de entrada)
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

  // 7. Textos flutuantes
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]!;
    f.y -= 50 * dt;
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

  // 8. Flash e Banner de Nível
  if (levelFlashAlpha > 0.01) {
    ctx.fillStyle = style.accent;
    ctx.globalAlpha = levelFlashAlpha * 0.42;
    ctx.fillRect(0, 0, BOARD.width, BOARD.height);
    ctx.globalAlpha = 1;
  }

  if (levelBannerTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, levelBannerTimer * 1.4);
    ctx.fillStyle = 'rgba(7, 10, 20, 0.88)';
    ctx.fillRect(20, BOARD.height * 0.32, BOARD.width - 40, 72);
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, BOARD.height * 0.32, BOARD.width - 40, 72);
    ctx.font = '800 18px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = style.accent;
    ctx.fillText(levelBannerText, BOARD.width / 2, BOARD.height * 0.32 + 31);
    ctx.font = '700 11.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(levelBannerSub, BOARD.width / 2, BOARD.height * 0.32 + 53);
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
