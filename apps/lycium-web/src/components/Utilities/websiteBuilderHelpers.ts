export type SectionKind = "navbar" | "hero" | "features" | "pricing" | "cta" | "footer";

export interface SiteSection {
  id: string;
  kind: SectionKind;
  heading: string;
  body: string;
  ctaText?: string;
}

export interface SiteConfig {
  title: string;
  accent: string;
  dark: boolean;
  sections: SiteSection[];
}

export const DEFAULT_SITE: SiteConfig = {
  title: "Lycium App",
  accent: "#2563eb",
  dark: false,
  sections: [
    { id: "nav", kind: "navbar", heading: "Acme Studio", body: "Features · Pricing · Docs", ctaText: "Get Started" },
    { id: "hero", kind: "hero", heading: "Ship your next idea in minutes", body: "A modern visual + AI website builder running locally in your browser.", ctaText: "Start Building" },
    { id: "feat", kind: "features", heading: "Built for speed and clarity", body: "Responsive sections|Instant HTML export|AI-ready architecture" },
    { id: "price", kind: "pricing", heading: "Simple, transparent pricing", body: "Starter: $0/mo|Pro: $19/mo|Team: $49/mo" },
    { id: "cta", kind: "cta", heading: "Ready to launch?", body: "Export clean HTML/CSS anytime with zero lock-in.", ctaText: "Launch Now" },
    { id: "foot", kind: "footer", heading: "Acme Studio", body: "© 2026 Built with Lycium Website Builder" },
  ],
};

export function generateSiteFromPrompt(prompt: string, current: SiteConfig): SiteConfig {
  const clean = prompt.trim();
  if (!clean) return current;
  const lower = clean.toLowerCase();
  const dark = lower.includes("dark") || lower.includes("saas") || lower.includes("ai");
  const accent = lower.includes("green") ? "#10b981" : lower.includes("purple") ? "#7c3aed" : current.accent;
  return {
    ...current,
    dark,
    accent,
    sections: current.sections.map((s) =>
      s.kind === "hero" ? { ...s, heading: clean.slice(0, 64), body: `Generated layout tailored for: "${clean}". Edit any section or connect an AI provider.` } : s
    ),
  };
}

export function renderSiteHtml(site: SiteConfig): string {
  const bg = site.dark ? "#101010" : "#ffffff";
  const surface = site.dark ? "#181818" : "#f7f7f8";
  const text = site.dark ? "#f5f5f5" : "#171717";
  const muted = site.dark ? "#a3a3a3" : "#525252";
  const border = site.dark ? "#2e2e2e" : "#e2e2e5";

  const bodyHtml = site.sections
    .map((s) => {
      if (s.kind === "navbar") {
        return `<header style="display:flex;align-items:center;justify-content:space-between;padding:16px 32px;border-bottom:1px solid ${border};background:${bg}">
          <strong style="font-size:1.05rem">${s.heading}</strong>
          <nav style="font-size:0.875rem;color:${muted}">${s.body}</nav>
          ${s.ctaText ? `<a href="#cta" style="background:${site.accent};color:#fff;padding:8px 16px;border-radius:8px;text-decoration:none;font-size:0.85rem;font-weight:600">${s.ctaText}</a>` : ""}
        </header>`;
      }
      if (s.kind === "hero") {
        return `<section style="padding:72px 24px;text-align:center;max-width:760px;margin:0 auto">
          <h1 style="font-size:2.5rem;line-height:1.15;margin:0 0 16px;font-weight:800">${s.heading}</h1>
          <p style="font-size:1.1rem;color:${muted};margin:0 0 28px">${s.body}</p>
          ${s.ctaText ? `<a href="#pricing" style="display:inline-block;background:${site.accent};color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${s.ctaText}</a>` : ""}
        </section>`;
      }
      if (s.kind === "features" || s.kind === "pricing") {
        const items = s.body.split("|").map((x) => x.trim()).filter(Boolean);
        return `<section id="${s.kind}" style="padding:56px 24px;background:${surface};border-top:1px solid ${border};border-bottom:1px solid ${border}">
          <div style="max-width:960px;margin:0 auto">
            <h2 style="text-align:center;font-size:1.6rem;margin:0 0 28px">${s.heading}</h2>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
              ${items.map((item) => `<div style="background:${bg};border:1px solid ${border};border-radius:10px;padding:20px;font-weight:600;text-align:center">${item}</div>`).join("")}
            </div>
          </div>
        </section>`;
      }
      if (s.kind === "cta") {
        return `<section id="cta" style="padding:64px 24px;text-align:center">
          <h2 style="font-size:1.8rem;margin:0 0 10px">${s.heading}</h2>
          <p style="color:${muted};margin:0 0 22px">${s.body}</p>
          ${s.ctaText ? `<a href="#" style="display:inline-block;background:${site.accent};color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${s.ctaText}</a>` : ""}
        </section>`;
      }
      return `<footer style="padding:24px 32px;border-top:1px solid ${border};display:flex;justify-content:space-between;font-size:0.85rem;color:${muted}">
        <strong>${s.heading}</strong><span>${s.body}</span>
      </footer>`;
    })
    .join("\n");

  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${site.title}</title></head><body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:${bg};color:${text}">${bodyHtml}</body></html>`;
}
