export type KinematicsEquation = "velocity" | "displacement";
export type KinematicsUnknown = "initialVelocity" | "finalVelocity" | "acceleration" | "time" | "displacement";

export function solveKinematics(equation: KinematicsEquation, unknown: KinematicsUnknown, values: Record<KinematicsUnknown, number | null>) {
  const needed: KinematicsUnknown[] = equation === "velocity"
    ? ["initialVelocity", "finalVelocity", "acceleration", "time"]
    : ["initialVelocity", "acceleration", "time", "displacement"];
  if (!needed.includes(unknown)) throw new Error("That value is not part of the selected equation.");
  if (values[unknown] !== null || needed.some(key => key !== unknown && values[key] === null)) throw new Error("Leave the selected unknown blank and enter the other values.");
  if (needed.some(key => key !== unknown && !Number.isFinite(values[key]))) throw new Error("Known values must be finite numbers.");
  if (unknown !== "time" && values.time! < 0) throw new Error("Elapsed time must be nonnegative.");
  const value = (key: KinematicsUnknown) => values[key]!;
  let result: number;
  if (equation === "velocity") {
    if (unknown === "finalVelocity") result = value("initialVelocity") + value("acceleration") * value("time");
    else if (unknown === "initialVelocity") result = value("finalVelocity") - value("acceleration") * value("time");
    else if (unknown === "acceleration") { if (value("time") === 0) throw new Error("Time must be nonzero to solve for acceleration."); result = (value("finalVelocity") - value("initialVelocity")) / value("time"); }
    else { if (value("acceleration") === 0) throw new Error("Acceleration must be nonzero to solve for time."); result = (value("finalVelocity") - value("initialVelocity")) / value("acceleration"); }
  } else if (unknown === "displacement") result = value("initialVelocity") * value("time") + .5 * value("acceleration") * value("time") ** 2;
  else if (unknown === "initialVelocity") { if (value("time") === 0) throw new Error("Time must be nonzero."); result = (value("displacement") - .5 * value("acceleration") * value("time") ** 2) / value("time"); }
  else if (unknown === "acceleration") { if (value("time") === 0) throw new Error("Time must be nonzero."); result = 2 * (value("displacement") - value("initialVelocity") * value("time")) / value("time") ** 2; }
  else {
    const u = value("initialVelocity"), a = value("acceleration"), s = value("displacement");
    if (a === 0) { if (u === 0) throw new Error("A nonzero velocity or acceleration is required to solve for time."); result = s / u; }
    else {
      const d = u * u + 2 * a * s;
      if (!Number.isFinite(d)) throw new Error("The result is outside the supported numeric range.");
      if (d < 0) throw new Error("These values have no real time solution.");
      // Recover the second root from the product of roots, avoiding cancellation.
      const q = -u - (u < 0 ? -1 : 1) * Math.sqrt(d);
      const roots = (q === 0 ? [0] : [q / a, (-s / q) * 2]).filter(t => t >= 0 && Number.isFinite(t));
      if (!roots.length) throw new Error("These values have no nonnegative time solution.");
      result = Math.min(...roots);
    }
  }
  if (!Number.isFinite(result)) throw new Error("The result is outside the supported numeric range.");
  if (unknown === "time" && result < 0) throw new Error("These values have no nonnegative time solution.");
  return result;
}

export interface KinematicsProfile {
  solvedValue: number;
  initialVelocity: number;
  finalVelocity: number;
  acceleration: number;
  time: number;
  displacement: number;
  times: number[];
  positions: number[];
  velocities: number[];
}

export function solveKinematicsProfile(
  equation: KinematicsEquation,
  unknown: KinematicsUnknown,
  values: Record<KinematicsUnknown, number | null>,
): KinematicsProfile {
  const solvedValue = solveKinematics(equation, unknown, values);
  const full = { ...values, [unknown]: solvedValue };
  const u = full.initialVelocity!;
  const a = full.acceleration!;
  const t = full.time!;
  const v = equation === "velocity" ? full.finalVelocity! : u + a * t;
  const s = equation === "displacement" ? full.displacement! : u * t + 0.5 * a * t * t;
  const steps = 24;
  const times = Array.from({ length: steps + 1 }, (_, i) => t * (i / steps));
  const positions = times.map(tau => u * tau + 0.5 * a * tau * tau);
  const velocities = times.map(tau => u + a * tau);
  if (![v, s, ...times, ...positions, ...velocities].every(Number.isFinite)) {
    throw new Error("The motion profile is outside the supported numeric range.");
  }
  return { solvedValue, initialVelocity: u, finalVelocity: v, acceleration: a, time: t, displacement: s, times, positions, velocities };
}

export function calculateTorque(forceN: number, leverArmM: number, angleDegrees: number) {
  if (![forceN, leverArmM, angleDegrees].every(Number.isFinite) || forceN < 0 || leverArmM < 0 || angleDegrees < 0 || angleDegrees > 180) throw new Error("Enter nonnegative force and lever arm, and an angle from 0° to 180°.");
  if (angleDegrees === 0 || angleDegrees === 180 || forceN === 0 || leverArmM === 0) return 0;
  const torque = forceN * (leverArmM * Math.sin(angleDegrees * Math.PI / 180));
  if (!Number.isFinite(torque)) throw new Error("The result is outside the supported numeric range.");
  return torque;
}

export type StressInputUnits = "si" | "laboratory";
export function stressInputsToSI(values: [string, string, string, string], units: StressInputUnits): [number, number, number, number] {
  if (values.some(value => !value.trim())) throw new Error("Enter every measurement before calculating.");
  const numbers = values.map(value => {
    const literal = value.trim().replace(/−/g, "-");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(literal)) throw new Error("Use finite decimal measurements.");
    return Number(literal);
  }) as [number, number, number, number];
  const [force, area, length, extension] = numbers;
  const converted: [number, number, number, number] = units === "laboratory"
    ? [force, area / 1e6, length / 1000, extension / 1000] : numbers;
  if (converted.some((value, index) => !Number.isFinite(value) || (value === 0 && numbers[index] !== 0))) {
    throw new Error("The measurements are outside the supported numeric range.");
  }
  return converted;
}

export function calculateStressStrain(forceN: number, areaM2: number, originalLengthM: number, extensionM: number) {
  if (![forceN, areaM2, originalLengthM, extensionM].every(Number.isFinite) || forceN < 0 || areaM2 <= 0 || originalLengthM <= 0 || extensionM < 0) throw new Error("Use nonnegative load and extension with positive area and original length.");
  const stressPa = forceN / areaM2;
  const strain = extensionM / originalLengthM;
  const youngsModulusPa = strain === 0 ? null : stressPa / strain;
  if (!Number.isFinite(stressPa) || !Number.isFinite(strain) || (youngsModulusPa !== null && !Number.isFinite(youngsModulusPa))) throw new Error("The result is outside the supported numeric range.");
  return { stressPa, strain, youngsModulusPa };
}

export function calculatePipeReynolds(densityKgM3: number, velocityMs: number, diameterM: number, dynamicViscosityPaS: number) {
  if (![densityKgM3, velocityMs, diameterM, dynamicViscosityPaS].every(Number.isFinite) || densityKgM3 <= 0 || velocityMs < 0 || diameterM <= 0 || dynamicViscosityPaS <= 0) throw new Error("Density, diameter, and viscosity must be positive; velocity must be nonnegative.");
  const reynoldsNumber = densityKgM3 * velocityMs * diameterM / dynamicViscosityPaS;
  if (!Number.isFinite(reynoldsNumber)) throw new Error("The result is outside the supported numeric range.");
  return { reynoldsNumber, regime: reynoldsNumber < 2300 ? "Laminar" : reynoldsNumber <= 4000 ? "Transitional" : "Turbulent" } as const;
}

export function convertIntegerBase(input: string, fromBase: number, toBase: number) {
  if (![2, 8, 10, 16].includes(fromBase) || ![2, 8, 10, 16].includes(toBase)) throw new Error("Choose binary, octal, decimal, or hexadecimal.");
  const normalized = input.trim().replace(/\s+/g, "");
  const badInput = "Enter a whole number of at most 4096 characters using digits valid for the selected base.";
  if (!normalized || normalized.length > 4096) throw new Error(badInput);
  const sign = normalized.startsWith("-") ? -1n : 1n;
  let digits = normalized.replace(/^[+-]/, "");
  const prefix = digits.slice(0, 2).toLowerCase();
  if (prefix === "0x") {
    if (fromBase !== 16) throw new Error("The 0x prefix is only valid for hexadecimal input.");
    digits = digits.slice(2);
  } else if ((fromBase === 2 && prefix === "0b") || (fromBase === 8 && prefix === "0o")) {
    // In hex mode, 0B is valid hex data, not a binary prefix.
    digits = digits.slice(2);
  }
  if (!/^[0-9a-f]+$/i.test(digits)) throw new Error(badInput);
  const radix = BigInt(fromBase);
  let result = 0n;
  for (const char of digits.toLowerCase()) {
    const code = char >= "0" && char <= "9" ? char.charCodeAt(0) - 48 : char.charCodeAt(0) - 87;
    if (code >= fromBase) throw new Error(`Digit ${char} is not valid in base ${fromBase}.`);
    result = result * radix + BigInt(code);
  }
  return (result * sign).toString(toBase).toUpperCase();
}
