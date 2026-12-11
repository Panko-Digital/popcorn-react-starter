import type { CMSPage, CMSElement, SiteMetadata } from "./api";
import { resolveHref } from "./content-utils";

type Preview = { site: SiteMetadata; pages: CMSPage[] };

function pagePath(page: CMSPage, site: SiteMetadata): string {
  return site.navigation.find(item => item.slug === page.slug)?.path ||
    (site.sectionSlugs?.includes(page.slug) ? `/#${page.slug}` :
      page.slug === site.homeSlug ? "/" : `/${page.slug}`);
}

export function previewLinkTarget(href: string, preview: Preview): string | undefined {
  if (href.startsWith("/") && !href.startsWith("//")) {
    const path = href.split(/[?#]/)[0];
    const item = preview.site.navigation.find(item => !item.path.includes("#") && item.path === path);
    if (item && preview.pages.some(page => page.slug === item.slug)) return href;
  }
  const match = href.match(/^(?:\/([^/?#]*)|#([^?#]+))(?:#([^?#]+))?$/);
  if (!match) return undefined;
  const [, path, anchor, section] = match;
  if (path === "" && section && (section === preview.site.homeSlug || preview.site.sectionSlugs?.includes(section))) return href;
  const slug = path || anchor;
  const page = preview.pages.find(page => page.slug === slug);
  if (page) return section ? `${pagePath(page, preview.site).split("#")[0]}#${section}` : pagePath(page, preview.site);
  if (path === "" && !section) return "/";
  const ref = section || anchor;
  const owner = ref && preview.pages.find(page => page.blocks.some(block => block.ref === ref));
  return owner ? `${pagePath(owner, preview.site).split("#")[0]}#${ref}` : undefined;
}

export function previewCtaHref(el: CMSElement, preview?: Preview): string | undefined {
  const raw = el.type === "link"
    ? el.config?.href || el.config?.link || el.config?.url
    : el.config?.link || el.config?.href || el.config?.url;
  const href = resolveHref(raw);
  if (typeof raw === "string" && raw.trim() && !href) return undefined;
  if (!preview) return href;
  if (href) {
    const target = previewLinkTarget(href, preview);
    if (target) return target;
    if ((!href.startsWith("/") && !href.startsWith("#")) || href.startsWith("//") || href.includes("?")) return href;
  }

  const normalise = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const label = normalise(el.content);
  const signupPattern = /\b(sign up|signup|register|registration|join)\b|\bcreate (?:an )?account\b/;
  const signup = signupPattern.test(label);
  const quote = /\bquote\b/.test(label);
  const contact = /\b(contact|book|booking|appointment|appointments|enquire|enquiry|quote|demo)\b|\bget in touch\b/.test(label);
  const work = /\b(work|portfolio|projects|gallery)\b/.test(label);
  const group = signup ? signupPattern : contact ? /\b(contact|book|booking|appointment|appointments|enquiry|quote|demo)\b/ :
    work ? /\b(work|portfolio|projects|gallery)\b/ : undefined;
  const pages = preview.pages;
  if (quote) {
    const page = pages.find(page => /\bquote\b/.test(normalise(`${page.slug} ${page.title}`)));
    if (page) return pagePath(page, preview.site);
    for (const page of pages) {
      const block = page.blocks.find(block => /\bquote\b/.test(normalise(`${block.ref} ${block.name}`)));
      if (block?.ref) return `${pagePath(page, preview.site).split("#")[0]}#${block.ref}`;
    }
  }
  if (group) {
    const page = pages.find(page => group.test(normalise(`${page.slug} ${page.title}`)));
    if (page) return pagePath(page, preview.site);
    for (const page of pages) {
      const block = page.blocks.find(block => group.test(normalise(`${block.ref} ${block.name}`)) ||
        contact && block.elements.some(element => element.type === "form") ||
        work && block.elements.some(element => element.type === "gallery"));
      if (block?.ref) return `${pagePath(page, preview.site).split("#")[0]}#${block.ref}`;
    }
  }
  const words = label.split(" ").filter(word => !["see", "view", "go", "to", "visit", "explore", "browse", "read", "our", "the", "full", "all", "more", "now", "today", "an", "a"].includes(word));
  const matches = (text: string) => words.length > 0 && words.every(word => normalise(text).split(" ").includes(word));
  const page = pages.find(page => matches(`${page.slug} ${page.title}`));
  if (page) return pagePath(page, preview.site);
  for (const page of pages) {
    const block = page.blocks.find(block => matches(`${block.ref} ${block.name}`));
    if (block?.ref) return `${pagePath(page, preview.site).split("#")[0]}#${block.ref}`;
  }
  return href || undefined;
}
