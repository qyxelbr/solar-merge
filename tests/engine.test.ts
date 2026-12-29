import { describe, expect, it } from 'vitest';
import { CUSTOM_CATALOG, getCatalogByCategory } from '../src/meta/catalog.ts';
import {
  clearSmallPlanets,
  createWorld,
  drainWorldEvents,
  dropPlanet,
  reviveWorld,
  smashPlanetById,
  stepWorld,
} from '../src/sim/engine.ts';
import { MAX_LEVEL, getLevelConfig } from '../src/sim/progression.ts';

describe('SOLAR MERGE engine', () => {
  it('funde dois planetas de mesmo tier ao colidir e incrementa pontuação', () => {
    const w = createWorld(42);
    w.currentTier = 0;
    w.nextTier = 0;
    dropPlanet(w, 200);
    dropPlanet(w, 200);

    for (let i = 0; i < 90; i++) {
      stepWorld(w, 1 / 60);
    }

    const events = drainWorldEvents(w);
    expect(events.some((e) => e.type === 'merge' && e.newTier === 1)).toBe(true);
    expect(w.score).toBeGreaterThan(0);
    expect(w.bodies.length).toBe(1);
    expect(w.bodies[0]?.tier).toBe(1);
  });

  it('power-ups Martelo, Pulso Solar e Revive funcionam corretamente', () => {
    const w = createWorld(7);
    w.currentTier = 0;
    w.nextTier = 1;
    const b1 = dropPlanet(w, 100)!;
    dropPlanet(w, 200);
    w.currentTier = 4;
    dropPlanet(w, 300);

    expect(smashPlanetById(w, b1.id)?.id).toBe(b1.id);
    const removedSmall = clearSmallPlanets(w);
    expect(removedSmall.length).toBe(1); // removeu o tier 1, manteve o tier 4
    expect(w.bodies.length).toBe(1);

    w.gameOver = true;
    reviveWorld(w);
    expect(w.gameOver).toBe(false);
  });

  it('suporta 300 níveis com dificuldade progressiva justa e 120 customizações', () => {
    const l1 = getLevelConfig(1);
    const l150 = getLevelConfig(150);
    const l300 = getLevelConfig(MAX_LEVEL);

    expect(l1.level).toBe(1);
    expect(l300.level).toBe(300);
    expect(l300.targetScore).toBeGreaterThan(l150.targetScore);
    expect(l300.gravityScale).toBeGreaterThan(l1.gravityScale);
    expect(l300.gravityScale).toBeLessThanOrEqual(1.4); // desafiador sem ficar impossível
    expect(l1.era.shape).not.toBe(l300.era.shape);

    expect(CUSTOM_CATALOG.length).toBe(120);
    expect(getCatalogByCategory('skin').length).toBe(30);
    expect(getCatalogByCategory('shape').length).toBe(30);
    expect(getCatalogByCategory('scene').length).toBe(30);
    expect(getCatalogByCategory('fx').length).toBe(30);
  });
});
