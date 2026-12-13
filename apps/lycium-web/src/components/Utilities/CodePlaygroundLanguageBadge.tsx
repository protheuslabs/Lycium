export function CodePlaygroundLanguageBadge({ lang }: { lang: "html" | "css" | "js" }) {
  const color = lang === "html" ? "#e34c26" : lang === "css" ? "#3b82f6" : "#eab308";
  const label = lang === "html" ? "<>" : lang === "css" ? "#" : "JS";
  return <span style={{ color, fontWeight: 700, fontSize: "10px", width: "16px", textAlign: "center" }}>{label}</span>;
}
