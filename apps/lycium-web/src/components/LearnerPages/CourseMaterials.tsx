import { ArrowUpRight, BookOpen } from "lucide-react";
import type { SourceRecord } from "../ContentView/contentViewTypes";
import { groupCourseBibliography, isExternalSourceUrl, sourceRecordMeta } from "../ContentView/sourceCitationUtils";

export default function CourseMaterials({ sources }: { sources: SourceRecord[] }) {
  if (!sources.length) return null;
  const bibliography = groupCourseBibliography(sources);
  return (
    <section id="materials" className="overview-materials" aria-labelledby="materials-title">
      <div className="overview-section-heading">
        <h2 id="materials-title">Course materials</h2>
        <span>{bibliography.length} {bibliography.length === 1 ? "reference" : "references"}</span>
      </div>
      <ol>
        {bibliography.map((entry) => {
          const source = entry.records[0];
          const meta = sourceRecordMeta(source);
          return (
            <li key={entry.id}>
              <BookOpen size={17} aria-hidden="true" />
              <div>
                {isExternalSourceUrl(source.sourceDocumentUrl || source.url) ? <a href={source.sourceDocumentUrl || source.url} target="_blank" rel="noreferrer">{entry.title}<ArrowUpRight size={14} aria-hidden="true" /></a> : <strong>{entry.title}</strong>}
                {meta && <p>{meta}</p>}
                {entry.records.length > 1 && <details className="overview-material-sections"><summary>{entry.records.length} assigned sections</summary><ul>{entry.records.map((record) => { const citation = record.citation ?? {}; const sectionTitle = typeof citation.sectionTitle === "string" ? citation.sectionTitle : record.title; const href = typeof citation.sourceUrl === "string" ? citation.sourceUrl : record.url; return <li key={record.id}>{isExternalSourceUrl(href) ? <a href={href} target="_blank" rel="noreferrer">{sectionTitle}<ArrowUpRight size={13} aria-hidden="true" /></a> : <span>{sectionTitle}</span>}</li>; })}</ul></details>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
