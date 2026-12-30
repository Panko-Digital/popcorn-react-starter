import { sharedText } from "./InlineText";
import { previewSnapshot } from "../lib/api";
import { createContext } from "react";
/**
 * SiteFooter
 *
 * Uses the blueprint's footer configuration and the site's own navigation.
 * Optional `linkGroups` and `contact` blocks come from imported sites, so every
 * value is validated before it reaches the page.
 */
import { Link } from "react-router-dom";
import type { SiteMetadata } from "../lib/api";
import { cleanText, isRecord, labelledLink, safeLink, type SafeLink } from "../lib/untrusted";
import { SiteLink } from "./SiteLink";
import { menuColours } from "../lib/menuContrast";

export const FooterSlot = createContext<HTMLDivElement | null>(null);

interface SiteFooterProps {
  signupRef?: (node: HTMLDivElement | null) => void;
  site?: SiteMetadata;
}

const MAX_LINK_GROUPS = 6;
const MAX_LINKS_PER_GROUP = 12;
const MAX_HOURS_LINES = 14;

interface FooterLinkGroup {
  index: number;
  title?: string;
  links: { index: number; label: string; link: SafeLink }[];
}

interface FooterContact {
  address?: string;
  phone?: string;
  email?: string;
  hours: { index: number; text: string }[];
}

function linkGroupsFrom(value: unknown): FooterLinkGroup[] {
  if (!Array.isArray(value)) return [];
  const groups: FooterLinkGroup[] = [];
  for (const [index, group] of value.entries()) {
    if (groups.length === MAX_LINK_GROUPS) break;
    if (!isRecord(group) || !Array.isArray(group.links)) continue;
    const links: FooterLinkGroup["links"] = [];
    for (const [linkIndex, item] of group.links.entries()) {
      if (links.length === MAX_LINKS_PER_GROUP) break;
      const link = labelledLink(item);
      if (link) links.push({ ...link, index: linkIndex });
    }
    if (links.length > 0) groups.push({ index, title: cleanText(group.title), links });
  }
  return groups;
}

function contactFrom(value: unknown): FooterContact | undefined {
  if (!isRecord(value)) return undefined;
  const hours: { index: number; text: string }[] = [];
  if (Array.isArray(value.hours)) {
    for (const [index, line] of value.hours.entries()) {
      const text = typeof line === "string" ? cleanText(line) : undefined;
      if (text) hours.push({ index, text });
      if (hours.length === MAX_HOURS_LINES) break;
    }
  }
  const contact = {
    address: cleanText(value.address),
    phone: cleanText(value.phone)?.replace(/^tel:/i, ""),
    email: cleanText(value.email)?.replace(/^mailto:/i, ""),
    hours,
  };
  return contact.address || contact.phone || contact.email || hours.length > 0 ? contact : undefined;
}

// Phone and email are only linked when they look like one; anything else stays plain text
function phoneHref(phone: string): string | undefined {
  if (!/^[+\d\s().-]{3,30}$/.test(phone)) return undefined;
  const dialable = phone.replace(/[^\d+]/g, "");
  return dialable ? `tel:${dialable}` : undefined;
}

const emailHref = (email: string) => /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(email) ? `mailto:${email}` : undefined;

export function SiteFooter({ site, signupRef }: SiteFooterProps) {
  if (!site) return null;

  const footer = site.blueprint?.footer || {};
  const brand = site.blueprint?.metadata?.title || site.name;
  const navigation = site.footerNavigation ?? site.navigation;
  const wordmark = footer.wordmark ?? (["editorial", "showcase", "cinematic"].includes(site.blueprint?.layout?.composition || "") ? brand : "");
  const copyright = footer.copyrightText || `© ${new Date().getFullYear()} ${brand}`;
  const socialLinks = (Array.isArray(footer.socialLinks) ? footer.socialLinks : []).flatMap((entry, index) => {
    const platform = isRecord(entry) ? cleanText(entry.platform) : undefined;
    const link = isRecord(entry) ? safeLink(entry.url) : undefined;
    return platform && link ? [{ index, platform, href: link.href }] : [];
  });
  const linkGroups = linkGroupsFrom(footer.linkGroups);
  const contact = contactFrom(footer.contact);
  const phone = contact?.phone ? phoneHref(contact.phone) : undefined;
  const email = contact?.email ? emailHref(contact.email) : undefined;

  // The site's quiet text colour is chosen for the page, so check it against this background.
  const colours = site.blueprint?.colours;
  const surface = footer.backgroundColour || colours?.muted;
  const quiet = colours?.mutedForeground;
  const quietIsReadable = !surface || !quiet || menuColours(surface, quiet).color === quiet.trim();
  const readable = quietIsReadable ? {} : {
    "--site-muted-foreground": menuColours(surface, footer.textColour || colours?.text).color,
    "--site-border": "color-mix(in srgb, currentColor 30%, transparent)",
  };

  return (
    <footer data-footer={site.blueprint?.layout?.composition}
      className="mt-auto px-4 py-12"
      style={{
        backgroundColor: footer.backgroundColour || "var(--site-muted)",
        color: footer.textColour || "var(--site-text)",
        borderTop: "1px solid var(--site-border)",
        ...readable,
      } as React.CSSProperties}
    >
      <div
        className="mx-auto w-full flex flex-col gap-8"
        style={{ maxWidth: "var(--site-max-width)" }}
      >
        {wordmark &&
          <div className="site-wordmark"
            style={{ fontSize: `${[16, 24, 32, 48].includes(footer.wordmarkSize ?? 0) ? footer.wordmarkSize! / 16 : 1.5}rem` }}
            aria-hidden="true">{wordmark}</div>}
        {signupRef && <div ref={signupRef} className="empty:hidden" />}
        {(linkGroups.length > 0 || contact) && (
          <div className="grid gap-8" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            {linkGroups.map((group, index) => (
              <div key={index}>
                {group.title && <h2 className="mb-3 text-sm font-semibold">{sharedText(`footer.linkGroups.${group.index}.title`, group.title)}</h2>}
                <ul className="flex flex-col gap-2 text-sm">
                  {group.links.map(({ label, link }, linkIndex) => (
                    <li key={linkIndex}>
                      <SiteLink link={link} className="hover:opacity-70 transition-opacity">
                        {sharedText(`footer.linkGroups.${group.index}.links.${group.links[linkIndex].index}.label`, label)}
                      </SiteLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {contact && (
              <address className="flex flex-col gap-2 text-sm not-italic">
                {contact.address && <p className="whitespace-pre-line">{sharedText('footer.contact.address', contact.address)}</p>}
                {contact.phone && (
                  <p>
                    {phone ? <a href={phone} className="hover:opacity-70 transition-opacity">{sharedText('footer.contact.phone', contact.phone)}</a> : sharedText('footer.contact.phone', contact.phone)}
                  </p>
                )}
                {contact.email && (
                  <p>
                    {email ? <a href={email} className="hover:opacity-70 transition-opacity">{sharedText('footer.contact.email', contact.email)}</a> : sharedText('footer.contact.email', contact.email)}
                  </p>
                )}
                {contact.hours.length > 0 && (
                  <ul className="flex flex-col gap-1" style={{ color: "var(--site-muted-foreground)" }}>
                    {contact.hours.map((line, index) => (
                      <li key={index}>{sharedText(`footer.contact.hours.${line.index}`, line.text)}</li>
                    ))}
                  </ul>
                )}
              </address>
            )}
          </div>
        )}

        {navigation.length > 0 && (
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {navigation.map((item) => (
                <li key={item.slug}>
                  <Link data-edit-menu={previewSnapshot ? "footerNavigation" : undefined} data-edit-slug={previewSnapshot ? item.slug : undefined} to={item.path} className="hover:opacity-70 transition-opacity">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {socialLinks.length > 0 && (
          <ul className="flex flex-wrap gap-4 text-sm">
            {socialLinks.map(({ platform, href, index }) => (
              <li key={`${sharedText(`footer.socialLinks.${index}.platform`, platform)}-${href}`}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-70 transition-opacity"
                >
                  {sharedText(`footer.socialLinks.${index}.platform`, platform)}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div
          className="flex flex-col sm:flex-row justify-between gap-2 text-sm pt-6"
          style={{ borderTop: "1px solid var(--site-border)", color: "var(--site-muted-foreground)" }}
        >
          <p>{sharedText('footer.copyrightText', copyright)}</p>
          <p>
            Powered by{" "}
            <a href="https://popcorncms.com" className="underline">
              Popcorn CMS
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
