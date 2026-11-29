import { MAX_IONIC_CHARGE, MAX_REACTION_COEFFICIENT, type ReactionDocument, type ReactionSpecies } from "./reactionModel";

export type ReactionWorkspaceMode = "standalone" | "embedded" | "readonly" | "assessment";
export type ReactionCapabilities = {
  automaticBalance: boolean; balanceIndicators: boolean; elementCounts: boolean; particleResults: boolean;
  calculations: boolean; examples: boolean; importExport: boolean; formulaEditing: boolean;
  coefficientEditing: boolean; documentEditing: boolean;
};

const PRESETS: Record<ReactionWorkspaceMode, ReactionCapabilities> = {
  standalone: { automaticBalance:true,balanceIndicators:true,elementCounts:true,particleResults:true,calculations:true,examples:true,importExport:true,formulaEditing:true,coefficientEditing:true,documentEditing:true },
  embedded: { automaticBalance:true,balanceIndicators:true,elementCounts:true,particleResults:true,calculations:true,examples:false,importExport:false,formulaEditing:true,coefficientEditing:true,documentEditing:true },
  readonly: { automaticBalance:false,balanceIndicators:true,elementCounts:true,particleResults:true,calculations:true,examples:false,importExport:false,formulaEditing:false,coefficientEditing:false,documentEditing:false },
  assessment: { automaticBalance:false,balanceIndicators:false,elementCounts:false,particleResults:false,calculations:false,examples:false,importExport:false,formulaEditing:true,coefficientEditing:true,documentEditing:true },
};

export function resolveReactionCapabilities(mode: ReactionWorkspaceMode, overrides?: Partial<ReactionCapabilities>): ReactionCapabilities {
  const resolved = { ...PRESETS[mode], ...overrides };
  if (!resolved.documentEditing) return { ...resolved, formulaEditing:false, coefficientEditing:false, automaticBalance:false, examples:false, importExport:false };
  return resolved;
}

const boundedSpecies = (entry: ReactionSpecies): ReactionSpecies => ({
  ...entry,
  coefficient: Math.max(1, Math.min(MAX_REACTION_COEFFICIENT, Math.trunc(entry.coefficient) || 1)),
  charge: Math.max(-MAX_IONIC_CHARGE, Math.min(MAX_IONIC_CHARGE, Math.trunc(entry.charge) || 0)),
});

export function enforceReactionCapabilities(current: ReactionDocument, proposed: ReactionDocument, capabilities: ReactionCapabilities): ReactionDocument {
  if (!capabilities.documentEditing) return current;
  const enforceSide = (existing: ReactionSpecies[], next: ReactionSpecies[]) => {
    if (!capabilities.formulaEditing) return existing.map(entry => capabilities.coefficientEditing
      ? { ...entry, coefficient: boundedSpecies(next.find(candidate => candidate.id === entry.id) ?? entry).coefficient }
      : entry);
    return next.map(entry => {
      const bounded = boundedSpecies(entry);
      if (capabilities.coefficientEditing) return bounded;
      return { ...bounded, coefficient: existing.find(candidate => candidate.id === entry.id)?.coefficient ?? 1 };
    });
  };
  return { ...proposed, reactants: enforceSide(current.reactants, proposed.reactants), products: enforceSide(current.products, proposed.products) };
}
