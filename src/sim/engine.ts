// Motor de física 2D e fusão determinístico (zero DOM, 60fps suave, testável em Node)

import { BOARD, PLANETS } from './planets.ts';
import { getLevelConfig, type LevelConfig } from './progression.ts';

export interface Body {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ageSec: number;
}

export interface MergeEvent {
  type: 'merge';
  x: number;
  y: number;
  newTier: number;
  pointsGained: number;
  combo: number;
  createdSun: boolean;
}

export interface GameOverEvent {
  type: 'gameover';
  score: number;
  highestTier: number;
}

export type SimEvent = MergeEvent | GameOverEvent;

export interface SolarWorld {
  bodies: Body[];
  nextId: number;
  score: number;
  level: number;
  highestTier: number;
  currentTier: number;
  nextTier: number;
  combo: number;
  comboTimerSec: number;
  overflowTimerSec: number;
  isDanger: boolean;
  gameOver: boolean;
  rngState: number;
  events: SimEvent[];
}

function nextRand(world: SolarWorld): number {
  world.rngState = (world.rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(world.rngState ^ (world.rngState >>> 15), 1 | world.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rollSpawnTier(world: SolarWorld): number {
  const cfg = getLevelConfig(world.level);
  const r = nextRand(world);
  if (r < 0.34) return 0;
  if (r < 0.62) return 1;
  if (r < 0.82) return 2;
  if (r < 0.94) return 3;
  return Math.min(cfg.maxSpawnTier, 4 + (cfg.maxSpawnTier >= 5 && r > 0.98 ? 1 : 0));
}

export function createWorld(seed = Date.now(), startLevel = 1): SolarWorld {
  const world: SolarWorld = {
    bodies: [],
    nextId: 1,
    score: 0,
    level: Math.max(1, startLevel),
    highestTier: 0,
    currentTier: 0,
    nextTier: 1,
    combo: 0,
    comboTimerSec: 0,
    overflowTimerSec: 0,
    isDanger: false,
    gameOver: false,
    rngState: seed >>> 0,
    events: [],
  };
  world.currentTier = rollSpawnTier(world);
  world.nextTier = rollSpawnTier(world);
  return world;
}

export function drainWorldEvents(world: SolarWorld): SimEvent[] {
  if (world.events.length === 0) return [];
  const out = world.events;
  world.events = [];
  return out;
}

export function clampDropX(x: number, tier: number): number {
  const r = PLANETS[tier]!.radius;
  const minX = BOARD.wallPad + r + 2;
  const maxX = BOARD.width - BOARD.wallPad - r - 2;
  return Math.max(minX, Math.min(maxX, x));
}

/** Solta o planeta atual na coordenada X informada */
export function dropPlanet(world: SolarWorld, rawX: number): Body | null {
  if (world.gameOver) return null;
  const tier = world.currentTier;
  const def = PLANETS[tier]!;
  const x = clampDropX(rawX, tier);
  const body: Body = {
    id: world.nextId++,
    tier,
    x,
    y: BOARD.dropY,
    vx: (nextRand(world) - 0.5) * 14,
    vy: 20,
    radius: def.radius,
    ageSec: 0,
  };
  world.bodies.push(body);
  world.currentTier = world.nextTier;
  world.nextTier = rollSpawnTier(world);
  return body;
}

/** Power-up Martelo: vaporiza um planeta específico por ID */
export function smashPlanetById(world: SolarWorld, id: number): Body | null {
  const idx = world.bodies.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const [removed] = world.bodies.splice(idx, 1);
  world.overflowTimerSec = 0;
  return removed ?? null;
}

/** Power-up Pulso Solar: remove todos os planetas pequenos (tiers 0..2) */
export function clearSmallPlanets(world: SolarWorld): Body[] {
  const removed: Body[] = [];
  world.bodies = world.bodies.filter((b) => {
    if (b.tier <= 2) {
      removed.push(b);
      return false;
    }
    return true;
  });
  world.overflowTimerSec = 0;
  return removed;
}

/** Poder interativo Agitar: aplica impulso caótico nos planetas para destravar fusões em cadeia */
export function shakeWorld(world: SolarWorld): void {
  if (world.gameOver) return;
  for (const b of world.bodies) {
    b.vx += (nextRand(world) - 0.5) * 420;
    b.vy -= 180 + nextRand(world) * 190;
  }
}

/** Revive Anti-Transbordo: remove os planetas mais altos e retoma a partida */
export function reviveWorld(world: SolarWorld): Body[] {
  const sorted = [...world.bodies].sort((a, b) => a.y - b.y);
  const removeCount = Math.max(3, Math.ceil(sorted.length * 0.38));
  const idsToRemove = new Set(sorted.slice(0, removeCount).map((b) => b.id));
  const removed: Body[] = [];
  world.bodies = world.bodies.filter((b) => {
    if (idsToRemove.has(b.id)) {
      removed.push(b);
      return false;
    }
    return true;
  });
  world.gameOver = false;
  world.overflowTimerSec = 0;
  world.isDanger = false;
  return removed;
}

/** Avança a simulação de física + fusões em dtSec segundos com curva justa de dificuldade por nível */
export function stepWorld(world: SolarWorld, dtSec: number): void {
  if (world.gameOver) return;
  const safeDt = Math.min(dtSec, 0.033);
  const lvlCfg: LevelConfig = getLevelConfig(world.level);
  const gravity = BOARD.gravity * lvlCfg.gravityScale;
  const restitution = lvlCfg.restitution;

  if (world.comboTimerSec > 0) {
    world.comboTimerSec = Math.max(0, world.comboTimerSec - safeDt);
    if (world.comboTimerSec === 0) world.combo = 0;
  }

  const subDt = safeDt / BOARD.substeps;
  const minX = BOARD.wallPad;
  const maxX = BOARD.width - BOARD.wallPad;
  const maxY = BOARD.height - BOARD.wallPad;

  for (let step = 0; step < BOARD.substeps; step++) {
    // 1. Integração
    for (const b of world.bodies) {
      b.ageSec += subDt;
      b.vy += gravity * subDt;
      b.vx *= BOARD.damping;
      b.vy *= BOARD.damping;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Colisão com paredes e chão
      if (b.x - b.radius < minX) {
        b.x = minX + b.radius;
        b.vx = Math.abs(b.vx) * restitution;
      } else if (b.x + b.radius > maxX) {
        b.x = maxX - b.radius;
        b.vx = -Math.abs(b.vx) * restitution;
      }
      if (b.y + b.radius > maxY) {
        b.y = maxY - b.radius;
        b.vy = -Math.abs(b.vy) * restitution;
        b.vx *= 0.94;
      }
    }

    // 2. Colisões círculo-círculo e detecção de fusão
    const mergedIds = new Set<number>();
    const spawned: Body[] = [];

    for (let i = 0; i < world.bodies.length; i++) {
      const a = world.bodies[i]!;
      if (mergedIds.has(a.id)) continue;

      for (let j = i + 1; j < world.bodies.length; j++) {
        const b = world.bodies[j]!;
        if (mergedIds.has(b.id)) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        const minDist = a.radius + b.radius;

        if (distSq < minDist * minDist) {
          // Mesma categoria -> FUSÃO!
          if (a.tier === b.tier && a.tier < PLANETS.length - 1) {
            mergedIds.add(a.id);
            mergedIds.add(b.id);
            const newTier = a.tier + 1;
            const def = PLANETS[newTier]!;
            const mx = clampDropX((a.x + b.x) / 2, newTier);
            const my = Math.min(maxY - def.radius, (a.y + b.y) / 2);

            world.combo += 1;
            world.comboTimerSec = 1.6;
            const pointsGained = Math.round(def.points * (1 + (world.combo - 1) * 0.25));
            world.score += pointsGained;
            if (newTier > world.highestTier) {
              world.highestTier = newTier;
            }

            spawned.push({
              id: world.nextId++,
              tier: newTier,
              x: mx,
              y: my,
              vx: (a.vx + b.vx) * 0.25,
              vy: Math.min(-75, (a.vy + b.vy) * 0.25),
              radius: def.radius,
              ageSec: 0.4,
            });

            world.events.push({
              type: 'merge',
              x: mx,
              y: my,
              newTier,
              pointsGained,
              combo: world.combo,
              createdSun: newTier === PLANETS.length - 1,
            });
            break;
          }

          // Separação física elástica/amortecida
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          const massA = a.radius * a.radius;
          const massB = b.radius * b.radius;
          const totalMass = massA + massB;
          const ratioA = massB / totalMass;
          const ratioB = massA / totalMass;

          a.x -= nx * overlap * ratioA;
          a.y -= ny * overlap * ratioA;
          b.x += nx * overlap * ratioB;
          b.y += ny * overlap * ratioB;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = -(1 + restitution) * velAlongNormal;
            a.vx -= impulse * nx * ratioA;
            a.vy -= impulse * ny * ratioA;
            b.vx += impulse * nx * ratioB;
            b.vy += impulse * ny * ratioB;
          }
        }
      }
    }

    if (mergedIds.size > 0) {
      world.bodies = world.bodies.filter((b) => !mergedIds.has(b.id));
      world.bodies.push(...spawned);
    }
  }

  // 3. Verificação da linha de perigo no topo (só conta planetas já assentados > 0.85s)
  let anyAboveDanger = false;
  for (const b of world.bodies) {
    if (b.ageSec > 0.85 && b.y - b.radius < BOARD.dangerLineY) {
      anyAboveDanger = true;
      break;
    }
  }

  world.isDanger = anyAboveDanger;
  if (anyAboveDanger) {
    world.overflowTimerSec += safeDt;
    if (world.overflowTimerSec >= lvlCfg.overflowGraceSec) {
      world.gameOver = true;
      world.events.push({
        type: 'gameover',
        score: world.score,
        highestTier: world.highestTier,
      });
    }
  } else {
    world.overflowTimerSec = Math.max(0, world.overflowTimerSec - safeDt * 1.5);
  }
}
