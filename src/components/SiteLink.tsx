import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { anchorProps, type SafeLink } from "../lib/untrusted";

interface SiteLinkProps {
  link: SafeLink;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  children: ReactNode;
}

/** Link for a validated blueprint href: same-site paths use the router, everything else is a plain anchor. */
export function SiteLink({ link, className, style, onClick, children }: SiteLinkProps) {
  if (link.kind === "internal") {
    return (
      <Link reloadDocument to={link.href} className={className} style={style} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a {...anchorProps(link)} className={className} style={style} onClick={onClick}>
      {children}
    </a>
  );
}
