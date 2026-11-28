export type AtomWorkspaceMode = "standalone" | "embedded" | "readonly" | "demonstration" | "guided-practice" | "assessment";
export type AtomAssistance = {
  identifyElement: boolean; displayAtomicNumber: boolean; displayMassNumber: boolean; displayParticleCounts: boolean;
  displayCharge: boolean; displayIsotopeNotation: boolean; displayElectronConfiguration: boolean;
  arrangeElectrons: boolean; fillGroundState: boolean; enforceOrbitalRules: boolean; showOrbitalCapacity: boolean;
  showWarnings: boolean; immediateFeedback: boolean; allowExamples: boolean; allowPeriodicTable: boolean; allowImportExport: boolean;
};
export type AtomAssistancePreset = "guided" | "independent" | "assessment";

const guided: AtomAssistance = { identifyElement:true,displayAtomicNumber:true,displayMassNumber:true,displayParticleCounts:true,displayCharge:true,displayIsotopeNotation:true,displayElectronConfiguration:true,arrangeElectrons:true,fillGroundState:true,enforceOrbitalRules:true,showOrbitalCapacity:true,showWarnings:true,immediateFeedback:true,allowExamples:true,allowPeriodicTable:true,allowImportExport:true };
const independent: AtomAssistance = { ...guided, fillGroundState:false, enforceOrbitalRules:false, immediateFeedback:false };
const assessment: AtomAssistance = { identifyElement:false,displayAtomicNumber:false,displayMassNumber:false,displayParticleCounts:false,displayCharge:false,displayIsotopeNotation:false,displayElectronConfiguration:false,arrangeElectrons:true,fillGroundState:false,enforceOrbitalRules:false,showOrbitalCapacity:false,showWarnings:false,immediateFeedback:false,allowExamples:false,allowPeriodicTable:false,allowImportExport:false };

export function resolveAtomAssistance(mode: AtomWorkspaceMode, value?: AtomAssistancePreset | Partial<AtomAssistance>): AtomAssistance {
  const preset = typeof value === "string" ? value : mode === "assessment" ? "assessment" : mode === "guided-practice" ? "guided" : "guided";
  const base = preset === "assessment" ? assessment : preset === "independent" ? independent : guided;
  const modeDefaults = mode === "readonly" ? { allowExamples:false,allowPeriodicTable:false,allowImportExport:false } : {};
  return typeof value === "object" ? { ...base, ...modeDefaults, ...value } : { ...base, ...modeDefaults };
}
