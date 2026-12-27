"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Eye, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import {
  DEFAULT_PASSWORD_OPTIONS,
  estimateEntropyBits,
  generateSecret,
  generateSecretBatch,
  strengthLabel,
  type PasswordMode,
  type PasswordOptions,
} from "./passwordGeneratorModel";
import "./studentUtilities.css";
import "./passwordGeneratorRefinements.css";

export function PasswordGeneratorUtility() {
  const [opts, setOpts] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [secret, setSecret] = useState("");
  const [masked, setMasked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bulkList, setBulkList] = useState<string[]>([]);
  const [batchSize, setBatchSize] = useState(5);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium-password-options-v1") || "null") as Partial<PasswordOptions> | null;
      if (saved && (saved.mode === "password" || saved.mode === "passphrase" || saved.mode === "pin")) {
        setOpts({ ...DEFAULT_PASSWORD_OPTIONS, ...saved, excludeCharacters: typeof saved.excludeCharacters === "string" ? saved.excludeCharacters : "" });
      }
    } catch { /* Keep defaults when saved options are unreadable. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lycium-password-options-v1", JSON.stringify(opts));
  }, [hydrated, opts]);

  const regenerate = useCallback((nextOpts: PasswordOptions) => {
    try {
      setError("");
      setSecret(generateSecret(nextOpts));
      setBulkList([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate password.");
    }
  }, []);

  useEffect(() => {
    // Secrets must be generated client-side; generating during SSR would hydrate different random output.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    regenerate(opts);
  }, [opts, regenerate]);

  const entropy = useMemo(() => estimateEntropyBits(opts), [opts]);
  const strength = useMemo(() => strengthLabel(entropy), [entropy]);

  const updateOpts = (patch: Partial<PasswordOptions>) => {
    const next = { ...opts, ...patch };
    setOpts(next);
  };

  const switchMode = (mode: PasswordMode) => {
    const length = mode === "pin" ? 6 : mode === "passphrase" ? 4 : 20;
    updateOpts({ mode, length });
  };

  const copySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const generateBulk = () => {
    try {
      setError("");
      setBulkList(generateSecretBatch(opts, batchSize));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate bulk passwords.");
    }
  };

  const downloadBulk = () => {
    const blob = new Blob([bulkList.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-generated-secrets.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const minLen = opts.mode === "pin" ? 4 : opts.mode === "passphrase" ? 3 : 8;
  const maxLen = opts.mode === "pin" ? 12 : opts.mode === "passphrase" ? 12 : 64;

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row" role="group" aria-label="Generator mode">
        <button type="button" className="utility-chip" aria-pressed={opts.mode === "password"} onClick={() => switchMode("password")}>Password</button>
        <button type="button" className="utility-chip" aria-pressed={opts.mode === "passphrase"} onClick={() => switchMode("passphrase")}>Passphrase</button>
        <button type="button" className="utility-chip" aria-pressed={opts.mode === "pin"} onClick={() => switchMode("pin")}>PIN</button>
      </div>

      <div className="password-result-card">
        <output className="password-result-value" aria-live="polite">
          {masked ? "•".repeat(Math.min(32, secret.length || 12)) : secret}
        </output>
        <div className="password-result-actions">
          <button type="button" className="utility-chip" aria-label={masked ? "Show password" : "Hide password"} onClick={() => setMasked((v) => !v)}>
            {masked ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
          <button type="button" className="utility-chip" aria-label="Regenerate" onClick={() => regenerate(opts)}>
            <RefreshCw size={15} />
          </button>
          <button type="button" className="utility-primary-button" onClick={() => void copySecret()}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <section className="password-strength-panel" aria-label="Estimated password strength">
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
          <strong style={{ color: strength.color }}>{strength.label}</strong>
          <span style={{ color: "var(--lycium-color-text-muted)" }}>{entropy} bits of theoretical entropy</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <span
              key={i}
              style={{
                height: 5,
                borderRadius: 999,
                background: i < strength.segments ? strength.color : "var(--lycium-color-border)",
              }}
            />
          ))}
        </div>
      </section>

      <label className="utility-chem-field">
        <span style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{opts.mode === "passphrase" ? "Word count" : opts.mode === "pin" ? "PIN length" : "Password length"}</span>
          <strong>{opts.length} {opts.mode === "passphrase" ? "words" : "characters"}</strong>
        </span>
        <input
          type="range"
          min={minLen}
          max={maxLen}
          value={opts.length}
          onChange={(e) => updateOpts({ length: Number(e.target.value) })}
        />
      </label>

      {opts.mode === "password" && (
        <div className="utility-subgrid">
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.uppercase} onChange={(e) => updateOpts({ uppercase: e.target.checked })} />
            Uppercase (A–Z)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.lowercase} onChange={(e) => updateOpts({ lowercase: e.target.checked })} />
            Lowercase (a–z)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.numbers} onChange={(e) => updateOpts({ numbers: e.target.checked })} />
            Numbers (0–9)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.symbols} onChange={(e) => updateOpts({ symbols: e.target.checked })} />
            Symbols (!@#$)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.excludeAmbiguous} onChange={(e) => updateOpts({ excludeAmbiguous: e.target.checked })} />
            Exclude ambiguous (0O1lI)
          </label>
          <label className="utility-chem-field">
            <span>Also exclude these characters</span>
            <input aria-label="Characters to exclude" value={opts.excludeCharacters} onChange={(e) => updateOpts({ excludeCharacters: e.target.value })} placeholder="e.g. {}[]" />
          </label>
          <label className="password-require-sets">
            <input type="checkbox" checked={opts.requireEachSet} onChange={(e) => updateOpts({ requireEachSet: e.target.checked })} />
            Require at least one character from each selected set
          </label>
        </div>
      )}

      {opts.mode === "passphrase" && (
        <div className="utility-subgrid">
          <label className="utility-chem-field">
            <span>Separator</span>
            <select value={opts.separator} onChange={(e) => updateOpts({ separator: e.target.value as PasswordOptions["separator"] })}>
              <option value="-">Hyphen (-)</option>
              <option value="_">Underscore (_)</option>
              <option value=".">Period (.)</option>
              <option value=" ">Space ( )</option>
            </select>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
            <input type="checkbox" checked={opts.capitalize} onChange={(e) => updateOpts({ capitalize: e.target.checked })} />
            Capitalize words
          </label>
        </div>
      )}

      <div className="utility-row-actions">
        <label className="utility-chem-field password-batch-size"><span>Batch size</span><select aria-label="Batch size" value={batchSize} onChange={event => setBatchSize(Number(event.target.value))}>{[3, 5, 10, 20].map(value => <option key={value} value={value}>{value} secrets</option>)}</select></label>
        <button type="button" className="utility-chem-action" onClick={generateBulk}>Generate {batchSize}</button>
      </div>

      {bulkList.length > 0 && (
        <div className="utility-list-card password-batch-results">
          <div className="utility-row-actions"><strong>{bulkList.length} secrets generated locally</strong><button type="button" className="utility-chip" onClick={() => setBulkList([])}>Clear batch</button><button type="button" className="utility-chip" onClick={downloadBulk}><Download size={13}/> Download .txt</button></div>
          {bulkList.map((item, idx) => (
            <div key={idx} className="utility-list-row" style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.84rem" }}>
              <span>{item}</span>
              <button type="button" className="utility-chip" onClick={() => void navigator.clipboard.writeText(item)}>Copy</button>
            </div>
          ))}
        </div>
      )}

      {error && <p role="alert">{error}</p>}
      <small style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--lycium-color-text-muted)" }}>
        <ShieldCheck size={14} /> Generated entirely on your device using Web Crypto. Nothing is stored or transmitted.
      </small>
    </div>
  );
}
