export type ParticlePlacement = "random" | "left" | "right";
export type ParticlePopulation = {
  id: string;
  name: string;
  color: string;
  count: number;
  radius: number;
  mass: number;
  temperature: number;
  placement: ParticlePlacement;
};
export type InitialParticle = { id: string; populationId: string; x: number; y: number; vx: number; vy: number };
export type ParticleStudioDocument = {
  version: 1;
  id: string;
  title: string;
  description: string;
  seed: string;
  container: { width: number; height: number };
  populations: ParticlePopulation[];
  divider: { enabled: boolean; x: number; gap: number };
  simulation: { timeStep: number };
  display: { showMeasurements: boolean; showVelocityVectors: boolean; showTrails: boolean };
  playback: { speed: number };
  initialParticles?: InitialParticle[];
};

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const COLORS = /^#[0-9a-fA-F]{6}$/;
const clone = <T,>(value: T): T => structuredClone(value);

export function createParticleDocument(title = "Gas in a Box", options: Partial<ParticleStudioDocument> = {}): ParticleStudioDocument {
  const fallbackId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `particle-${Date.now()}`;
  return parseParticleDocument({
    version: 1, id: fallbackId, title, description: "Explore idealized two-dimensional gas behavior.", seed: "lycium-particle-v1",
    container: { width: 900, height: 560 },
    populations: [{ id: "gas", name: "Gas particles", color: "#3982d1", count: 90, radius: 5, mass: 1, temperature: 3, placement: "random" }],
    divider: { enabled: false, x: 450, gap: 48 }, simulation: { timeStep: 1 / 120 },
    display: { showMeasurements: true, showVelocityVectors: false, showTrails: false }, playback: { speed: 1 },
    ...options,
  });
}

export function parseParticleDocument(value: unknown): ParticleStudioDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Particle Studio document.");
  if (JSON.stringify(value).length > 1_000_000) throw new Error("Particle Studio documents are limited to 1 MB.");
  const doc = value as Partial<ParticleStudioDocument>;
  if (doc.version !== 1 || typeof doc.id !== "string" || !ID.test(doc.id) || typeof doc.title !== "string" || !doc.title.trim() || doc.title.length > 160 || typeof doc.description !== "string" || doc.description.length > 2000) throw new Error("Particle Studio document metadata is invalid.");
  if (typeof doc.seed !== "string" || !doc.seed.trim() || doc.seed.length > 80) throw new Error("Particle random seed must contain 1–80 characters.");
  const { width, height } = doc.container ?? {} as ParticleStudioDocument["container"];
  if (![width, height].every(Number.isFinite) || width < 360 || width > 1200 || height < 320 || height > 900) throw new Error("Container dimensions are outside supported bounds.");
  if (!Array.isArray(doc.populations) || !doc.populations.length || doc.populations.length > 8) throw new Error("Add between 1 and 8 particle populations.");
  const populationIds = new Set<string>(); let total = 0, occupied = 0;
  for (const population of doc.populations) {
    if (!population || typeof population !== "object" || !ID.test(population.id) || populationIds.has(population.id) || typeof population.name !== "string" || !population.name.trim() || population.name.length > 50 || !COLORS.test(population.color) || !Number.isInteger(population.count) || population.count < 1 || population.count > 300 || !Number.isFinite(population.radius) || population.radius < 2 || population.radius > 14 || !Number.isFinite(population.mass) || population.mass < 0.01 || population.mass > 1000 || !Number.isFinite(population.temperature) || population.temperature < 0 || population.temperature > 50 || !["random", "left", "right"].includes(population.placement)) throw new Error("A particle population has invalid configuration.");
    populationIds.add(population.id); total += population.count; occupied += population.count * Math.PI * population.radius ** 2;
  }
  if (total > 300) throw new Error("The supported maximum is 300 particles in total.");
  if (occupied / (width * height) > 0.24) throw new Error("Particle density is too high for the configured container and radii.");
  const divider = doc.divider, simulation = doc.simulation, display = doc.display, playback = doc.playback;
  if (!divider || typeof divider.enabled !== "boolean" || !Number.isFinite(divider.x) || divider.x < 100 || divider.x > width - 100 || !Number.isFinite(divider.gap) || divider.gap < 0 || divider.gap > height * 0.8) throw new Error("Divider configuration is invalid.");
  if (!simulation || !Number.isFinite(simulation.timeStep) || simulation.timeStep < 1 / 1000 || simulation.timeStep > 1 / 30) throw new Error("Simulation fixed timestep must be between 1/1000 and 1/30 second.");
  if (!display || ![display.showMeasurements, display.showVelocityVectors, display.showTrails].every(item => typeof item === "boolean") || !playback || !Number.isFinite(playback.speed) || playback.speed < 0.25 || playback.speed > 4) throw new Error("Visualization or playback preferences are invalid.");
  if (doc.initialParticles !== undefined) {
    if (!Array.isArray(doc.initialParticles) || doc.initialParticles.length !== total) throw new Error("Explicit initial state must contain exactly one entry per particle.");
    const seen = new Set<string>(), counts = new Map<string, number>();
    for (const particle of doc.initialParticles) {
      if (!particle || typeof particle !== "object") throw new Error("Explicit initial particle state is invalid.");
      const radius = doc.populations.find(population => population.id === particle.populationId)?.radius ?? 0;
      if (typeof particle.id !== "string" || !ID.test(particle.id) || seen.has(particle.id) || !populationIds.has(particle.populationId) || ![particle.x, particle.y, particle.vx, particle.vy].every(Number.isFinite) || particle.x < radius || particle.x > width - radius || particle.y < radius || particle.y > height - radius || Math.abs(particle.vx) > 40 || Math.abs(particle.vy) > 40) throw new Error("Explicit initial particle state is invalid.");
      seen.add(particle.id);
      counts.set(particle.populationId, (counts.get(particle.populationId) ?? 0) + 1);
    }
    if (doc.populations.some(population => counts.get(population.id) !== population.count)) throw new Error("Explicit initial state must match each population's configured count.");
    const radiusById = new Map(doc.populations.map(population => [population.id, population.radius]));
    for (let i = 0; i < doc.initialParticles.length; i++) for (let j = i + 1; j < doc.initialParticles.length; j++) {
      const a = doc.initialParticles[i]!, b = doc.initialParticles[j]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < radiusById.get(a.populationId)! + radiusById.get(b.populationId)! - 1e-7) throw new Error("Explicit initial particle arrangement contains overlaps.");
    }
  }
  return clone(doc as ParticleStudioDocument);
}

function preset(id: string, title: string, description: string, changes: Partial<ParticleStudioDocument>): ParticleStudioDocument {
  const base = createParticleDocument(title, { id, seed: `particle-${id}`, description, ...changes });
  return parseParticleDocument(base);
}

const elasticCollisionParticles: InitialParticle[] = [
  { id: "light-a", populationId: "light", x: 410, y: 280, vx: 5, vy: 0 },
  { id: "heavy-b", populationId: "heavy", x: 490, y: 280, vx: 0, vy: 0 },
];

export const PARTICLE_PRESETS: ParticleStudioDocument[] = [
  preset("gas-in-a-box", "Gas in a Box", "Seeded gas motion, elastic collisions, and pressure from wall momentum transfer.", {}),
  preset("diffusion", "Diffusion", "Two particle populations begin on opposite sides of a removable divider.", { seed: "diffusion-v1", populations: [{ id: "red", name: "Population A", color: "#df6d72", count: 55, radius: 5, mass: 1, temperature: 3, placement: "left" }, { id: "blue", name: "Population B", color: "#3b82d0", count: 55, radius: 5, mass: 1, temperature: 3, placement: "right" }], divider: { enabled: true, x: 450, gap: 0 } }),
  preset("heating-a-gas", "Heating a Gas", "Change target kinetic temperature and observe the resulting speed distribution.", { seed: "heating-v1", populations: [{ id: "gas", name: "Gas particles", color: "#e29a38", count: 90, radius: 5, mass: 1, temperature: 1.5, placement: "random" }] }),
  preset("gas-compression", "Gas Compression", "Adjust the container width and observe density and measured wall pressure. Width changes are geometric, not a moving-piston model.", { seed: "compression-v1", populations: [{ id: "gas", name: "Gas particles", color: "#43a084", count: 90, radius: 5, mass: 1, temperature: 3, placement: "random" }] }),
  preset("heavy-and-light-particles", "Heavy and Light Particles", "Compare speed and energy exchange for different particle masses at matched initial kinetic temperature.", { seed: "mass-comparison-v1", populations: [{ id: "light", name: "Light particles", color: "#e28754", count: 35, radius: 5, mass: 0.5, temperature: 3, placement: "left" }, { id: "heavy", name: "Heavy particles", color: "#4584c8", count: 35, radius: 5, mass: 4, temperature: 3, placement: "right" }], divider: { enabled: false, x: 450, gap: 48 } }),
  preset("elastic-collision", "Elastic Collision", "A reproducible unequal-mass two-particle collision in an otherwise empty container.", { seed: "elastic-collision-v1", populations: [{ id: "light", name: "Light particle", color: "#e28754", count: 1, radius: 14, mass: 1, temperature: 0, placement: "random" }, { id: "heavy", name: "Heavy particle", color: "#4584c8", count: 1, radius: 14, mass: 3, temperature: 0, placement: "random" }], initialParticles: elasticCollisionParticles }),
];

export function particlePreset(id: string): ParticleStudioDocument | undefined { const found = PARTICLE_PRESETS.find(item => item.id === id); return found ? clone(found) : undefined; }

// A preset's identifier describes the template, never a stored experiment.
export function instantiateParticlePreset(preset: ParticleStudioDocument): ParticleStudioDocument {
  return parseParticleDocument({ ...preset, id: crypto.randomUUID() });
}

export function nextParticlePopulation(populations: ParticlePopulation[]): ParticlePopulation {
  let n = populations.length + 1;
  while (populations.some(item => item.id === `population-${n}`)) n++;
  return { id: `population-${n}`, name: `Population ${n}`, color: n % 2 ? "#df6d72" : "#3b82d0", count: 25, radius: 5, mass: 1, temperature: 3, placement: "random" };
}
