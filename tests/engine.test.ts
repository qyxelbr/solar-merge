import { describe, expect, it } from 'vitest';
import {
  clearSmallPlanets,
  createWorld,
  drainWorldEvents,
  dropPlanet,
  reviveWorld,
  smashPlanetById,
  stepWorld,
} from '../src/sim/engine.ts';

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
});
