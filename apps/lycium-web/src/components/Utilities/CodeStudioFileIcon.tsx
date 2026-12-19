import { FileJson, FileCode2, FileText } from "lucide-react";
export function FileIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  const color = lower.endsWith(".html") || lower.endsWith(".htm") ? "#e34c26" : lower.endsWith(".css") ? "#3b82f6" : lower.endsWith(".json") ? "#eab308" : "#a3a3a3";
  const Icon = lower.endsWith(".json") ? FileJson : /\.(html?|css|js|mjs|ts|tsx|jsx)$/.test(lower) ? FileCode2 : FileText;
  return <Icon aria-hidden="true" size={14} style={{ flex: "0 0 14px", color }} />;
}


