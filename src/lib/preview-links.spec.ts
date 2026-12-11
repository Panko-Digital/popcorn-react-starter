import { describe, expect, it } from "vitest";
import { previewCtaHref, previewLinkTarget } from "./preview-links";
import type { CMSPage, CMSElement, SiteMetadata } from "./api";

const site: SiteMetadata = {
  id: "site", name: "Studio", slug: "studio", description: null,
  locale: "en", locales: ["en"], boilerplateKey: "react-starter",
  blueprint: {} as SiteMetadata["blueprint"], homeSlug: "home",
  navigation: [], publishedUrl: null, publishedAt: null, paymentsEnabled: false,
};
const page = (slug: string, title = slug, ref?: string): CMSPage => ({
  id: slug, slug, title, description: null, publishedAt: "",
  blocks: ref ? [{ id: ref, ref, name: ref, order: 0, elements: [] }] : [],
});
const element = (content: string, link?: string): CMSElement => ({
  id: "cta", type: "button", content, order: 0, config: link ? { link } : null,
});
const preview = { site, pages: [page("home"), page("booking", "Appointments"), page("portfolio", "Our work", "selected-projects")] };

describe("preview CTA destinations", () => {
  it.each(["Sign up", "Sign-up", "Signup", "Register now", "Create an account"])("resolves %s to an existing registration route", label => {
    const snapshot = { site, pages: [...preview.pages, page("register", "Registration")] };
    expect(previewCtaHref(element(label), snapshot)).toBe("/register");
    expect(previewCtaHref(element(label, "/sign-up"), snapshot)).toBe("/register");
    expect(previewCtaHref(element(label), preview)).toBeUndefined();
  });

  it("prefers a dedicated quote route or section over an unrelated booking destination", () => {
    const snapshot = { site, pages: [...preview.pages, page("request-quote", "Request a quote")] };
    expect(previewCtaHref(element("Request a quote"), snapshot)).toBe("/request-quote");
    expect(previewCtaHref(element("Request a quote", "/quote"), snapshot)).toBe("/request-quote");
    const sections = { site, pages: [...preview.pages, page("services", "Services", "quote-form")] };
    expect(previewCtaHref(element("Request a quote"), sections)).toBe("/services#quote-form");
    expect(previewCtaHref(element("Request a quote"), { site, pages: [page("contact")] })).toBe("/contact");
  });

  it("preserves configured nested routes, query strings and section targets", () => {
    const snapshot = {
      site: { ...site, navigation: [{ slug: "register", title: "Sign up", label: "Sign up", path: "/account/register" }] },
      pages: [...preview.pages, page("register", "Registration", "signup-form")],
    };
    const href = "/account/register?plan=pro#signup-form";
    expect(previewLinkTarget(href, snapshot)).toBe(href);
    expect(previewCtaHref(element("Sign up", href), snapshot)).toBe(href);
    expect(previewCtaHref(element("Sign up"), snapshot)).toBe("/account/register");
  });

  it("resolves booking and work labels to actual pages, including a missing imported contact route", () => {
    expect(previewCtaHref(element("Book an appointment"), preview)).toBe("/booking");
    expect(previewCtaHref(element("Book an appointment", "/contact"), preview)).toBe("/booking");
    expect(previewCtaHref(element("View our work"), preview)).toBe("/portfolio");
  });

  it("resolves section-only sites and cross-page anchors", () => {
    const sections = { site: { ...site, sectionSlugs: ["portfolio"] }, pages: preview.pages };
    expect(previewCtaHref(element("View our work"), sections)).toBe("/#portfolio");
    expect(previewLinkTarget("#portfolio", sections)).toBe("/#portfolio");
    expect(previewLinkTarget("#selected-projects", preview)).toBe("/portfolio#selected-projects");
    expect(previewLinkTarget("/portfolio#selected-projects", preview)).toBe("/portfolio#selected-projects");
    expect(previewLinkTarget("/", preview)).toBe("/");
  });

  it("finds matching blocks and forms rather than inventing nonexistent routes", () => {
    const formPage = page("home", "Home", "appointment-form");
    formPage.blocks[0].elements = [{ ...element(""), type: "form" }];
    const snapshot = { site, pages: [formPage] };
    expect(previewCtaHref(element("Book an appointment"), snapshot)).toBe("/#appointment-form");
    expect(previewCtaHref(element("View our work"), snapshot)).toBeUndefined();
    expect(previewCtaHref(element("Read more"), snapshot)).toBeUndefined();
  });

  it.each(["https://booking.example.test", "mailto:studio@example.test", "tel:123456", "//example.test/book"])("preserves explicit destination %s", href => {
    expect(previewCtaHref(element("Book an appointment", href), preview)).toBe(href);
  });

  it("preserves authored local destinations and published behavior", () => {
    expect(previewCtaHref(element("Book an appointment", "/portfolio"), preview)).toBe("/portfolio");
    expect(previewCtaHref(element("View our work", "#selected-projects"), preview)).toBe("/portfolio#selected-projects");
    expect(previewCtaHref(element("Book an appointment"))).toBeUndefined();
    expect(previewCtaHref(element("Book an appointment", "/contact"))).toBe("/contact");
    expect(previewCtaHref(element("View our work", "javascript:alert(1)"), preview)).toBeUndefined();
    expect(previewCtaHref({ ...element("View our work"), type: "link", config: { href: "/portfolio", link: "/booking" } }, preview)).toBe("/portfolio");
    expect(previewCtaHref(element("Book an appointment", "/portfolio?project=1"), preview)).toBe("/portfolio?project=1");
  });

  it("normalizes authored destinations before resolving preview routes", () => {
    expect(previewCtaHref(element("View our work", "portfolio#selected-projects"), preview)).toBe("/portfolio#selected-projects");
    expect(previewCtaHref(element("Book an appointment", "booking"), preview)).toBe("/booking");
    expect(previewCtaHref(element("Visit", "www.example.com"), preview)).toBe("https://www.example.com");
    expect(previewCtaHref(element("View our work", "javascript:alert(1)"), preview)).toBeUndefined();
    expect(previewCtaHref(element("Visit", "contact"))).toBe("/contact");
  });
});
