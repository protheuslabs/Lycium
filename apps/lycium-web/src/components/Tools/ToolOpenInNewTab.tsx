import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function ToolOpenInNewTab({ href, name, className = "", onClick }: { href: string; name: string; className?: string; onClick?: () => void }) {
  const standaloneHref = href.includes("standalone=") ? href : `${href}${href.includes("?") ? "&" : "?"}standalone=1`;
  return <Link href={standaloneHref} target="_blank" rel="noopener noreferrer" onClick={onClick} className={`tool-open-new-tab ${className}`.trim()} aria-label={`Open ${name} in a new tab`} title={`Open ${name} in a new tab`}><ArrowUpRight size={16} aria-hidden="true"/><span>Open in new tab</span></Link>;
}
