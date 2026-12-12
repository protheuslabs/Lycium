"use client";

import { Check, CircleAlert, LoaderCircle, Play, RotateCcw, Sparkles } from "lucide-react";
import { formatSpeechTime } from "./textToSpeechReaderSettings";
import { sectionDurationSeconds, type SpeechSection, type SpeechSectionStatus } from "./textToSpeechSections";

type Props = {
  sections: readonly SpeechSection[];
  selectedIds: ReadonlySet<string>;
  activeSectionIndex: number;
  isGenerating: boolean;
  canGenerate: boolean;
  onToggleSelect: (id: string) => void;
  onSelectModifiedAndPending: () => void;
  onClearSelection: () => void;
  onRegenerateSelected: () => void;
  onRegenerateSection: (index: number) => void;
  onPlaySection: (index: number) => void;
};

const STATUS_LABELS: Record<SpeechSectionStatus, string> = {
  generated: "Generated",
  modified: "Modified",
  pending: "Pending",
  generating: "Generating",
  error: "Error",
};

export default function SpeechSectionList({
  sections,
  selectedIds,
  activeSectionIndex,
  isGenerating,
  canGenerate,
  onToggleSelect,
  onSelectModifiedAndPending,
  onClearSelection,
  onRegenerateSelected,
  onRegenerateSection,
  onPlaySection,
}: Props) {
  if (!sections.length) return null;

  const generatedCount = sections.filter(section => section.status === "generated").length;
  const modifiedCount = sections.filter(section => section.status === "modified").length;
  const pendingCount = sections.filter(section => section.status === "pending" || section.status === "error").length;
  const selectedCount = selectedIds.size;

  return (
    <section className="tts-sections-panel" aria-label="Script sections">
      <div className="tts-sections-head">
        <div className="tts-section-counts">
          <strong>Sections ({sections.length})</strong>
          <span className="tts-status-pill is-generated">{generatedCount} generated</span>
          {modifiedCount > 0 && <span className="tts-status-pill is-modified">{modifiedCount} modified</span>}
          {pendingCount > 0 && <span className="tts-status-pill is-pending">{pendingCount} pending</span>}
        </div>
        <div className="tts-section-bulk">
          {(modifiedCount > 0 || pendingCount > 0) && (
            <button type="button" className="tts-quiet-button" onClick={onSelectModifiedAndPending} disabled={isGenerating}>
              Select stale ({modifiedCount + pendingCount})
            </button>
          )}
          {selectedCount > 0 && (
            <>
              <button type="button" className="tts-quiet-button" onClick={onClearSelection} disabled={isGenerating}>
                Clear
              </button>
              <button type="button" className="tts-secondary-button" onClick={onRegenerateSelected} disabled={isGenerating || !canGenerate}>
                <RotateCcw size={13} aria-hidden="true" />
                Regenerate selected ({selectedCount})
              </button>
            </>
          )}
        </div>
      </div>

      <ul className="tts-section-list">
        {sections.map((section, index) => {
          const duration = sectionDurationSeconds(section);
          const words = section.text.trim().split(/\s+/u).filter(Boolean).length;
          const isCurrent = index === activeSectionIndex;
          const isReady = section.status === "generated";
          return (
            <li key={section.id} className={`tts-section-item is-${section.status}${isCurrent ? " is-current" : ""}`}>
              <label className="tts-section-check">
                <input
                  type="checkbox"
                  checked={selectedIds.has(section.id)}
                  disabled={isGenerating}
                  aria-label={`Select section ${index + 1}`}
                  onChange={() => onToggleSelect(section.id)}
                />
                <span className="tts-section-index">§{index + 1}</span>
              </label>
              <div className="tts-section-body">
                <p className="tts-section-snippet">{section.text}</p>
                <span className="tts-section-meta">
                  <span className={`tts-status-pill is-${section.status}`}>
                    {section.status === "generated" && <Check size={11} aria-hidden="true" />}
                    {section.status === "generating" && <LoaderCircle size={11} className="tts-spin" aria-hidden="true" />}
                    {section.status === "error" && <CircleAlert size={11} aria-hidden="true" />}
                    {STATUS_LABELS[section.status]}
                  </span>
                  <span>{words} words</span>
                  {duration > 0 && <span>{formatSpeechTime(duration)}</span>}
                </span>
              </div>
              <div className="tts-section-actions">
                {isReady && (
                  <button
                    type="button"
                    className="tts-quiet-button"
                    aria-label={`Play section ${index + 1}`}
                    onClick={() => onPlaySection(index)}
                  >
                    <Play size={13} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="tts-quiet-button"
                  aria-label={`${isReady ? "Regenerate" : "Generate"} section ${index + 1}`}
                  disabled={isGenerating || !canGenerate}
                  onClick={() => onRegenerateSection(index)}
                >
                  {isReady ? <RotateCcw size={13} aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
                  <span>{isReady ? "Regen" : "Generate"}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
