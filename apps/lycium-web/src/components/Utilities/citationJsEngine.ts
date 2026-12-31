import { Cite, plugins } from "@citation-js/core";
import "@citation-js/plugin-bibtex";
import "@citation-js/plugin-csl";
import "@citation-js/plugin-ris";
import mlaStyle from "./modern-language-association.csl?raw";
import chicagoStyle from "./chicago-author-date.csl?raw";
import { validateCitationInput, type CitationInput, type CitationStyle } from "./AcademicAdvancedUtilityModel";

const STYLE_IDS: Record<CitationStyle, string> = { APA: "apa", MLA: "lycium-mla-9", Chicago: "lycium-chicago-author-date-18" };
const styleRegistry = plugins.config.get("@csl").styles;
if (!styleRegistry.has(STYLE_IDS.MLA)) styleRegistry.add(STYLE_IDS.MLA, mlaStyle);
if (!styleRegistry.has(STYLE_IDS.Chicago)) styleRegistry.add(STYLE_IDS.Chicago, chicagoStyle);

function parseAuthors(input: string) {
  return input.split(";").map(value => value.trim()).filter(Boolean).map(name => {
    const comma = name.indexOf(",");
    if (comma >= 0) return { family: name.slice(0, comma).trim(), given: name.slice(comma + 1).trim() };
    const parts = name.split(/\s+/);
    return parts.length > 1 ? { family: parts.pop()!, given: parts.join(" ") } : { family: name, given: "" };
  });
}

export function toCslItem(input: CitationInput) {
  validateCitationInput(input);
  const year = input.year.trim();
  const item: Record<string, unknown> = {
    id: input.id || "lycium-citation",
    type: input.type,
    author: parseAuthors(input.authors),
    title: input.title.trim(),
    issued: { "date-parts": [[Number(year.slice(0, 4))]] },
  };
  const values: Array<[string, string | undefined]> = [
    ["publisher", input.publisher], ["URL", input.url], ["DOI", input.doi], ["ISBN", input.isbn],
    ["container-title", input.containerTitle], ["volume", input.volume], ["issue", input.issue], ["page", input.pages],
  ];
  for (const [key, value] of values) if (value?.trim()) item[key] = value.trim();
  if (/[a-z]$/i.test(year)) item["year-suffix"] = year.slice(-1).toLowerCase();
  return item;
}

export function formatCslCitation(input: CitationInput, style: CitationStyle) {
  const citation = new Cite([toCslItem(input)]);
  return citation.format("bibliography", { format: "text", style: STYLE_IDS[style], lang: "en-US" }).trim();
}

export function formatCslInTextCitation(input: CitationInput, style: CitationStyle) {
  const citation = new Cite([toCslItem(input)]);
  return citation.format("citation", { format: "text", style: STYLE_IDS[style], lang: "en-US", entry: undefined, citationsPre: [], citationsPost: [] } as never).trim();
}

export function exportCslBibliography(inputs: CitationInput[], format: "APA" | "MLA" | "Chicago" | "BibTeX" | "RIS") {
  if (!inputs.length) throw new Error("Select at least one saved reference to export.");
  const citation = new Cite(inputs.map(toCslItem));
  if (format === "BibTeX") return citation.format("bibtex").trim() + "\n";
  if (format === "RIS") return citation.format("ris").trim() + "\n";
  return citation.format("bibliography", { format: "text", style: STYLE_IDS[format], lang: "en-US" }).trim();
}
