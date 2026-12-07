import type { ParticlePopulation, ParticleStudioDocument, InitialParticle } from "./particleModel";

export type SimulatedParticle = InitialParticle & { mass: number; radius: number };
export type ParticleSimulationState = {
  width: number;
  height: number;
  divider: { enabled: boolean; x: number; gap: number };
  timeStep: number;
  particles: SimulatedParticle[];
  elapsed: number;
  wallCollisions: number;
  measuredPressure: number;
  pressureSampleTime: number;
  pressureSampleImpulse: number;
};

function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function gaussian(random: () => number): number { const u = Math.max(random(), Number.EPSILON), v = random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

function temperature(particles: readonly SimulatedParticle[]) {
  return particles.length ? particles.reduce((sum, p) => sum + 0.5 * p.mass * (p.vx * p.vx + p.vy * p.vy), 0) / particles.length : 0;
}

function scaleTemperature(particles: SimulatedParticle[], target: number) {
  if (!particles.length) return;
  if (target === 0) { for (const particle of particles) { particle.vx = 0; particle.vy = 0; } return; }
  const current = temperature(particles);
  if (current === 0) { const random = seededRandom(particles.map(p => p.id).join("|")); for (const p of particles) { p.vx = gaussian(random); p.vy = gaussian(random); } return scaleTemperature(particles, target); }
  const factor = Math.sqrt(target / current);
  for (const particle of particles) { particle.vx *= factor; particle.vy *= factor; }
}

function boundsFor(population: ParticlePopulation, doc: ParticleStudioDocument) {
  const { width, height } = doc.container;
  const divider = doc.divider.enabled ? doc.divider.x : width / 2;
  const left = population.placement === "left" ? [0, divider] : population.placement === "right" ? [divider, width] : [0, width];
  return { minX: Math.max(population.radius, left[0] + population.radius), maxX: Math.min(width - population.radius, left[1] - population.radius), minY: population.radius, maxY: height - population.radius };
}

export function initializeParticleSimulation(doc: ParticleStudioDocument): ParticleSimulationState {
  const random = seededRandom(doc.seed), particles: SimulatedParticle[] = [];
  if (doc.initialParticles) {
    const byId = new Map(doc.initialParticles.map(item => [item.populationId, item]));
    for (const population of doc.populations) for (const source of doc.initialParticles.filter(item => item.populationId === population.id)) particles.push({ ...source, mass: population.mass, radius: population.radius });
    if (particles.length !== doc.initialParticles.length || byId.size > doc.populations.length) throw new Error("Explicit initial conditions refer to unknown populations.");
  } else {
    for (const population of doc.populations) {
      const bounds = boundsFor(population, doc);
      if (bounds.maxX - bounds.minX < population.radius * 2 || bounds.maxY - bounds.minY < population.radius * 2) throw new Error("Population placement region is too small for its particles.");
      const created: SimulatedParticle[] = [];
      for (let index = 0; index < population.count; index++) {
        let position: { x: number; y: number } | null = null;
        for (let attempt = 0; attempt < 30_000; attempt++) {
          const candidate = { x: bounds.minX + random() * (bounds.maxX - bounds.minX), y: bounds.minY + random() * (bounds.maxY - bounds.minY) };
          if ([...particles, ...created].every(other => Math.hypot(other.x - candidate.x, other.y - candidate.y) >= other.radius + population.radius)) { position = candidate; break; }
        }
        if (!position) throw new Error("Could not place the requested non-overlapping particles. Reduce their count or radius.");
        created.push({ id: `${population.id}-${index + 1}`, populationId: population.id, ...position, vx: gaussian(random), vy: gaussian(random), mass: population.mass, radius: population.radius });
      }
      scaleTemperature(created, population.temperature);
      particles.push(...created);
    }
  }
  for (let i = 0; i < particles.length; i++) for (let j = i + 1; j < particles.length; j++) if (Math.hypot(particles[i]!.x - particles[j]!.x, particles[i]!.y - particles[j]!.y) < particles[i]!.radius + particles[j]!.radius - 1e-7) throw new Error("Initial particle arrangement contains overlaps.");
  return { width: doc.container.width, height: doc.container.height, divider: { ...doc.divider }, timeStep: doc.simulation.timeStep, particles, elapsed: 0, wallCollisions: 0, measuredPressure: 0, pressureSampleTime: 0, pressureSampleImpulse: 0 };
}

function collidePair(a: SimulatedParticle, b: SimulatedParticle) {
      const dx = b.x - a.x, dy = b.y - a.y;
  const distanceSquared = dx * dx + dy * dy, minDistance = a.radius + b.radius;
  if (distanceSquared >= minDistance * minDistance) return;
  const distance = Math.sqrt(distanceSquared) || 1e-9, nx = distance === 1e-9 ? 1 : dx / distance, ny = distance === 1e-9 ? 0 : dy / distance;
  const overlap = Math.max(0, minDistance - distance), inverseA = 1 / a.mass, inverseB = 1 / b.mass, inverseTotal = inverseA + inverseB;
  a.x -= nx * overlap * inverseA / inverseTotal; a.y -= ny * overlap * inverseA / inverseTotal;
  b.x += nx * overlap * inverseB / inverseTotal; b.y += ny * overlap * inverseB / inverseTotal;
  const relativeNormalVelocity = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relativeNormalVelocity < 0) {
    const impulse = -2 * relativeNormalVelocity / inverseTotal;
    a.vx -= impulse * inverseA * nx; a.vy -= impulse * inverseA * ny;
    b.vx += impulse * inverseB * nx; b.vy += impulse * inverseB * ny;
  }
}

function reflectDivider(state: ParticleSimulationState, particle: SimulatedParticle, previousX: number) {
  if (!state.divider.enabled) return;
  const leftSide = previousX < state.divider.x;
  const outsideGap = Math.abs(particle.y - state.height / 2) > state.divider.gap / 2 - particle.radius;
  if (!outsideGap) return;
  if (leftSide && particle.x + particle.radius > state.divider.x) { particle.x = state.divider.x - particle.radius; particle.vx = -Math.abs(particle.vx); state.wallCollisions++; }
  else if (!leftSide && particle.x - particle.radius < state.divider.x) { particle.x = state.divider.x + particle.radius; particle.vx = Math.abs(particle.vx); state.wallCollisions++; }
}

function reflectWalls(state: ParticleSimulationState, particle: SimulatedParticle) {
  if (particle.x < particle.radius) { state.pressureSampleImpulse += 2 * particle.mass * Math.abs(particle.vx); particle.x = particle.radius; particle.vx = Math.abs(particle.vx); state.wallCollisions++; }
  if (particle.x > state.width - particle.radius) { state.pressureSampleImpulse += 2 * particle.mass * Math.abs(particle.vx); particle.x = state.width - particle.radius; particle.vx = -Math.abs(particle.vx); state.wallCollisions++; }
  if (particle.y < particle.radius) { state.pressureSampleImpulse += 2 * particle.mass * Math.abs(particle.vy); particle.y = particle.radius; particle.vy = Math.abs(particle.vy); state.wallCollisions++; }
  if (particle.y > state.height - particle.radius) { state.pressureSampleImpulse += 2 * particle.mass * Math.abs(particle.vy); particle.y = state.height - particle.radius; particle.vy = -Math.abs(particle.vy); state.wallCollisions++; }
}

export function advanceParticleSimulation(state: ParticleSimulationState, steps = 1): ParticleSimulationState {
  if (!Number.isInteger(steps) || steps < 0 || steps > 1_000_000) throw new Error("Advance between 0 and 1,000,000 fixed steps.");
  const next: ParticleSimulationState = { ...state, divider: { ...state.divider }, particles: state.particles.map(p => ({ ...p })) };
  for (let step = 0; step < steps; step++) {
    const maxSpeed = next.particles.reduce((max, p) => Math.max(max, Math.hypot(p.vx, p.vy)), 0);
    const minimumDiameter = Math.min(...next.particles.map(p => p.radius * 2));
    const substeps = Math.max(1, Math.min(16, Math.ceil(maxSpeed * next.timeStep / Math.max(1, minimumDiameter * 0.45))));
    const dt = next.timeStep / substeps;
    for (let substep = 0; substep < substeps; substep++) {
      for (const particle of next.particles) { const previousX=particle.x; particle.x += particle.vx * dt; particle.y += particle.vy * dt; reflectWalls(next, particle); reflectDivider(next,particle,previousX); }
      const collisionSides=next.particles.map(particle=>particle.x);
      for (let i = 0; i < next.particles.length; i++) for (let j = i + 1; j < next.particles.length; j++) collidePair(next.particles[i]!, next.particles[j]!);
      for (let index=0;index<next.particles.length;index++){const particle=next.particles[index]!;reflectWalls(next,particle);reflectDivider(next,particle,collisionSides[index]!);}
    }
    next.elapsed += next.timeStep;
    next.pressureSampleTime += next.timeStep;
    if (next.pressureSampleTime >= 0.5) {
      next.measuredPressure = next.pressureSampleImpulse / (2 * (next.width + next.height) * next.pressureSampleTime);
      next.pressureSampleImpulse = 0; next.pressureSampleTime = 0;
    }
  }
  if (next.particles.some(p => ![p.x, p.y, p.vx, p.vy].every(Number.isFinite))) throw new Error("Numerical instability detected; reset the experiment.");
  return next;
}

export function setParticleDivider(state: ParticleSimulationState, enabled: boolean): ParticleSimulationState {
  const next = { ...state, divider: { ...state.divider, enabled }, particles: state.particles.map(p => ({ ...p })) };
  if (enabled) for (const p of next.particles) if (Math.abs(p.x - next.divider.x) < p.radius) p.x = p.x < next.divider.x ? next.divider.x - p.radius : next.divider.x + p.radius;
  return next;
}

export function setParticleTemperature(state: ParticleSimulationState, populations: readonly ParticlePopulation[], target: number, populationId?: string): ParticleSimulationState {
  if (!Number.isFinite(target) || target < 0 || target > 50) throw new Error("Target kinetic temperature must be between 0 and 50 reduced units.");
  const next = { ...state, particles: state.particles.map(p => ({ ...p })) };
  const selected = new Set(populationId ? [populationId] : populations.map(p => p.id));
  for (const population of populations) if (selected.has(population.id)) scaleTemperature(next.particles.filter(p => p.populationId === population.id), target);
  return next;
}

/** Immediate geometry edit for the V1 container-width control (not a moving piston). */
export function resizeParticleContainer(state: ParticleSimulationState, width: number): ParticleSimulationState {
  if (!Number.isFinite(width) || width < 360 || width > 1200) throw new Error("Container width must be between 360 and 1,200 reduced distance units.");
  const scale = width / state.width;
  const next = { ...state, width, divider: { ...state.divider, x: state.divider.x * scale }, particles: state.particles.map(p => ({ ...p, x: Math.max(p.radius, Math.min(width - p.radius, p.x * scale)) })) };
  return next;
}

export function particleMeasurements(state: ParticleSimulationState, populations: readonly ParticlePopulation[]) {
  const totalEnergy = state.particles.reduce((sum, p) => sum + 0.5 * p.mass * (p.vx * p.vx + p.vy * p.vy), 0);
  const populationData = populations.map(population => { const items = state.particles.filter(p => p.populationId === population.id); return { id: population.id, count: items.length, meanSpeed: items.length ? items.reduce((sum, p) => sum + Math.hypot(p.vx, p.vy), 0) / items.length : 0, meanKineticEnergy: items.length ? items.reduce((sum, p) => sum + 0.5 * p.mass * (p.vx * p.vx + p.vy * p.vy), 0) / items.length : 0 }; });
  return { count: state.particles.length, area: state.width * state.height, numberDensity: state.particles.length / (state.width * state.height), meanSpeed: state.particles.length ? state.particles.reduce((sum, p) => sum + Math.hypot(p.vx, p.vy), 0) / state.particles.length : 0, totalKineticEnergy: totalEnergy, meanKineticEnergy: state.particles.length ? totalEnergy / state.particles.length : 0, kineticTemperature: state.particles.length ? totalEnergy / state.particles.length : 0, wallCollisions: state.wallCollisions, pressure2D: state.measuredPressure, elapsed: state.elapsed, populationData };
}

export function particleMomentum(state: ParticleSimulationState) { return state.particles.reduce((total, particle) => ({ x: total.x + particle.mass * particle.vx, y: total.y + particle.mass * particle.vy }), { x: 0, y: 0 }); }
export function particleKineticEnergy(state: ParticleSimulationState) { return state.particles.reduce((sum, particle) => sum + 0.5 * particle.mass * (particle.vx * particle.vx + particle.vy * particle.vy), 0); }
