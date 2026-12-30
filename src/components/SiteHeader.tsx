import { sharedText } from "./InlineText";
/**
 * SiteHeader
 *
 * Brand and navigation come from the API, not hardcoded strings. Renders
 * nothing until site metadata resolves, so no placeholder brand ever flashes.
 */
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Pencil, X } from "lucide-react";
import { previewSnapshot, type SiteMetadata } from "../lib/api";
import { labelledLink } from "../lib/untrusted";
import { menuColours } from "../lib/menuContrast";
import { SiteLink } from "./SiteLink";

interface SiteHeaderProps {
  site?: SiteMetadata;
}

// Same look as the primary `button` element
const CTA_CLASS = "items-center justify-center rounded-md px-5 py-2 text-sm font-medium whitespace-nowrap hover:underline underline-offset-4";
export function SiteHeader({ site }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  if (!site) return null;

  const { blueprint, homeSlug } = site;
  const navigation = site.headerNavigation ?? site.navigation;
  const header = blueprint?.header || {};
  const palette = blueprint?.colours;
  const menu = menuColours(header.backgroundColour, header.textColour || palette?.text || "#111827", palette?.background);
  const brand = blueprint?.metadata?.title || site.name;
  const cta = labelledLink(header.cta);

  const sticky = header.sticky !== false;
  const showBorder = header.borderBottom !== false;
  const style = header.style || "horizontal";
  const effect = blueprint?.theme?.linkHoverEffect;
  const family = blueprint?.layout?.composition && blueprint.theme?.visualStyle;
  const sidebar = style === "sidebar";
  const compact = style === "hamburger" || style === "minimal";
  const centered = style === "centered";

  const logo = header.hasLogo && header.logoUrl;
  const chooseLogo = () => window.parent.postMessage({
    type: "popcorn-preview-action", action: "select-image", elementId: "logo",
  }, "*");
  const logoImage = logo && <img src={logo} alt={brand} className="site-header-logo" />;

  const isActive = (path: string, slug: string) =>
    `${location.pathname}${location.hash}` === path ||
    (location.pathname === "/" && !location.hash && slug === homeSlug);

  const ctaLink = (className: string, onClick?: () => void) => cta && (
    <SiteLink link={cta.link} className={`${className} ${CTA_CLASS}`} style={{
      ...menuColours(palette?.primary, "#ffffff", "#4f46e5"),
      borderRadius: "var(--site-button-radius)",
      outlineColor: menu.color,
      border: "1px solid currentColor",
    }} onClick={onClick}>
      {sharedText('header.cta.label', cta.label)}
    </SiteLink>
  );

  const menuButton = (
    <button
      type="button"
      className={`${compact ? "" : sidebar ? "lg:hidden" : "md:hidden"} p-3 -mr-2 shrink-0`}
      aria-expanded={open}
      aria-controls="site-mobile-nav"
      aria-label={open ? "Close menu" : "Open menu"}
      onClick={() => setOpen((v) => !v)}
    >
      {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
    </button>
  );

  return (
    <header
      data-header-style={style}
      data-menu-family={family || undefined}
      data-link-effect={typeof effect === "string" ? effect : undefined}
      className={`${sidebar ? "max-h-dvh overflow-y-auto lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:self-start lg:z-40" : ""} ${sticky ? "sticky top-0 z-40" : ""} ${header.blur ? "backdrop-blur" : ""} ${style === "floating" ? "mx-4 my-3 rounded-2xl shadow-lg" : ""}`}
      style={{
        ...menu,
        borderBottom: showBorder && !sidebar ? "1px solid var(--site-border)" : undefined,
      }}
    >
      <div
        className={`mx-auto w-full px-4 py-4 flex items-center gap-6 ${sidebar ? "lg:flex-col lg:items-start lg:gap-10 lg:px-7 lg:py-10" : ""} ${centered ? "flex-col justify-center" : "justify-between"}`}
        style={{ maxWidth: "var(--site-max-width)" }}
      >
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {previewSnapshot && logo ? (
            <button type="button" aria-label="Change logo" title="Change logo"
              className="group relative max-w-full" onClick={chooseLogo}>
              {logoImage}
              <span className="absolute bottom-0 right-0 rounded-full bg-white p-1.5 text-gray-800 shadow ring-1 ring-black/10 group-hover:bg-gray-100">
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <Link to="/" className="flex max-w-full items-center gap-2 font-semibold text-lg break-words" onClick={() => setOpen(false)}>
              {logoImage || (previewSnapshot && header.hasLogo ? <span className="inline-flex h-14 items-center rounded border border-dashed px-4 text-sm">Logo placeholder</span> : (
                <span style={{ fontFamily: "var(--site-heading-font)" }}>{sharedText('metadata.title', brand)}</span>
              ))}
            </Link>
          )}
          {previewSnapshot && !logo && (
            <button type="button" className="rounded border border-dashed bg-white px-3 py-2 text-xs text-gray-800"
              onClick={chooseLogo}>
              Choose logo
            </button>
          )}
        </div>

        {navigation.length > 0 ? (
          <>
            <nav aria-label="Main" className={compact ? "hidden" : sidebar ? "hidden w-full lg:block" : "hidden md:block"}>
              <ul className={sidebar ? "flex flex-col gap-1 break-words text-base" : "flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm"}>
                {navigation.map((item) => (
                  <li key={item.slug}>
                    <Link
                      data-edit-menu={previewSnapshot ? "headerNavigation" : undefined} data-edit-slug={previewSnapshot ? item.slug : undefined} to={item.path}
                      aria-current={isActive(item.path, item.slug) ? "page" : undefined}
                      className="site-nav-link"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {cta ? (
              <div className="flex items-center gap-4">
                {ctaLink(sidebar ? "hidden lg:inline-flex" : "hidden md:inline-flex")}
                {menuButton}
              </div>
            ) : menuButton}
          </>
        ) : ctaLink("inline-flex")}
      </div>

      {open && navigation.length > 0 && (
        <nav
          id="site-mobile-nav"
          aria-label="Main"
          className={`${compact ? "" : sidebar ? "lg:hidden" : "md:hidden"} px-4 pb-4`}
          style={{ borderTop: "1px solid var(--site-border)" }}
        >
          <ul className="flex flex-col gap-1 pt-3">
            {navigation.map((item) => (
              <li key={item.slug}>
                <Link
                  data-edit-menu={previewSnapshot ? "headerNavigation" : undefined} data-edit-slug={previewSnapshot ? item.slug : undefined} to={item.path}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.path, item.slug) ? "page" : undefined}
                  className="site-nav-link block py-2 text-sm"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {ctaLink(sidebar ? "mt-3 flex w-full lg:hidden" : "mt-3 flex w-full md:hidden", () => setOpen(false))}
        </nav>
      )}
    </header>
  );
}
