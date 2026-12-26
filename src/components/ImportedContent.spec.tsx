import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { BlockElement } from "./ContentBlock";
import { Section, inferSectionLayout } from "./Section";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import type { CMSBlock, CMSElement, SiteBlueprint, SiteMetadata } from "../lib/api";

// Lets one test open the header's mobile menu, which is closed on first render
const menu = vi.hoisted(() => ({ forceOpen: false }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: ((initial: unknown) =>
      actual.useState(menu.forceOpen && initial === false ? true : initial)) as typeof actual.useState,
  };
});

let nextOrder = 0;
const element = (
  type: string,
  content: string,
  config: Record<string, unknown> | null = null,
  extra: Partial<CMSElement> = {},
): CMSElement => ({ id: `el-${nextOrder}`, type, content, order: nextOrder++, config, ...extra });

const block = (elements: CMSElement[], role?: string): CMSBlock =>
  ({ id: "block", ref: "block", name: "Block", order: 0, role, elements }) as CMSBlock;

const renderElement = (el: CMSElement) => renderToStaticMarkup(<BlockElement el={el} />);
const renderRouted = (ui: ReactElement) => renderToStaticMarkup(<MemoryRouter>{ui}</MemoryRouter>);

/** The opening tag plus text of the anchor with this exact label. */
const anchor = (html: string, label: string) => html.match(new RegExp(`<a [^>]*>${label}</a>`))?.[0] ?? "";

const siteWith = (blueprint: Record<string, unknown>): SiteMetadata => ({
  id: "site",
  name: "Cafe",
  slug: "cafe",
  description: null,
  locale: "en",
  locales: ["en"],
  boilerplateKey: "react-starter",
  homeSlug: "home",
  publishedUrl: null,
  publishedAt: null,
  paymentsEnabled: false,
  navigation: [
    { label: "Home", title: "Home", slug: "home", path: "/" },
    { label: "Menu", title: "Menu", slug: "menu", path: "/menu" },
  ],
  blueprint: blueprint as unknown as SiteBlueprint,
});

describe("quote element", () => {
  it("renders the quote with its author, role, avatar and an accessible rating", () => {
    const html = renderElement(
      element("quote", "Best pizza in town.", { author: "Jane Doe", role: "Regular", rating: 4 }, { mediaUrl: "https://cdn.example/jane.jpg" }),
    );
    expect(html).toContain("<figure");
    expect(html).toContain("<blockquote");
    expect(html).toContain("<figcaption");
    expect(html).toContain("Best pizza in town.");
    expect(html).toContain("Jane Doe");
    expect(html).toContain("Regular");
    expect(html).toContain('aria-label="Rated 4 out of 5"');
    expect(html).toContain('src="https://cdn.example/jane.jpg"');
    expect(html).toContain("site-card");
  });

  it("renders nothing without a quote and ignores unusable extras", () => {
    expect(renderElement(element("quote", "  ", { author: "Jane" }))).toBe("");

    const html = renderElement(
      element("quote", "Great", { author: { name: "x" }, rating: 9 }, { mediaUrl: "javascript:alert(1)" }),
    );
    expect(html).toContain("Great");
    expect(html).not.toContain("Rated");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<figcaption");
  });

  it("escapes markup in scraped text", () => {
    const html = renderElement(element("quote", "<script>alert(1)</script>", { author: "<img src=x onerror=alert(1)>" }));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("pricing element", () => {
  const tier = {
    price: "$29",
    period: "/month",
    description: "For small teams",
    features: ["Unlimited pages", "Email support"],
    ctaLabel: "Get started",
    href: "/signup",
  };

  it("renders the plan, price, features and call to action", () => {
    const html = renderElement(element("pricing", "Starter", tier));
    expect(html).toContain("Starter");
    expect(html).toContain("$29");
    expect(html).toContain("/month");
    expect(html).toContain("For small teams");
    expect(html).toContain("Unlimited pages");
    expect(html.match(/lucide-check/g)).toHaveLength(2);
    expect(anchor(html, "Get started")).toContain('href="/signup"');
    expect(html).not.toContain("data-highlighted");
  });

  it("marks the highlighted tier with a primary border and its badge", () => {
    const html = renderElement(element("pricing", "Pro", { ...tier, highlighted: true, badge: "Most popular" }));
    expect(html).toContain('data-highlighted="true"');
    expect(html).toContain("border-color:var(--site-primary)");
    expect(html).toContain("Most popular");
  });

  it("drops an unsafe href, ignores non-string features and caps the list at 12", () => {
    const features = ["One", 2, null, { text: "x" }, ...Array.from({ length: 20 }, (_, i) => `Extra ${i}`)];
    const html = renderElement(element("pricing", "Pro", { ...tier, href: "javascript:alert(1)", features }));
    expect(html).toContain("Get started");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<a ");
    expect(html.match(/<li/g)).toHaveLength(12);
    expect(html).not.toContain(">2<");
  });

  it("renders nothing without a plan name or price", () => {
    expect(renderElement(element("pricing", "", { features: ["Only a feature"] }))).toBe("");
  });
});

describe("embed element", () => {
  it("renders an allowed URL as a sandboxed lazy iframe", () => {
    const html = renderElement(element("embed", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", { title: "Our story" }));
    expect(html).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ"');
    expect(html).toContain('title="Our story"');
    expect(html).toContain('sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"');
    expect(html).toContain('loading="lazy"');
    expect(html).toMatch(/referrerPolicy="strict-origin-when-cross-origin"/i);
    expect(html).toContain("aspect-video");
  });

  it("gives booking providers a tall frame and honours an aspect hint", () => {
    expect(renderElement(element("embed", "https://calendly.com/acme/30min"))).toContain("min-h-[640px]");
    expect(renderElement(element("embed", "https://www.youtube.com/embed/dQw4w9WgXcQ", { aspect: "1:1" }))).toContain("aspect-square");
  });

  it("never frames a URL that is not allowlisted", () => {
    const html = renderElement(element("embed", "https://www.instagram.com/p/abc123/", { title: "Our Instagram" }));
    expect(html).not.toContain("<iframe");
    const link = anchor(html, "Our Instagram");
    expect(link).toContain('href="https://www.instagram.com/p/abc123/"');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<b>x</b>",
    "http://www.youtube.com/embed/dQw4w9WgXcQ",
    "https://www.youtube.com@evil.example/embed/dQw4w9WgXcQ",
    "not a url",
  ])("renders nothing for %s", (url) => {
    expect(renderElement(element("embed", url))).toBe("");
  });

  it("lands in the section's free-form content rather than a card grid", () => {
    const html = renderRouted(
      <Section
        block={block([
          element("heading", "Find us"),
          element("text", "Come by"),
          element("embed", "https://www.google.com/maps/embed?pb=abc", { title: "Map" }),
        ])}
        index={1}
      />,
    );
    expect(html).toContain("<iframe");
    expect(html).toContain("aspect-[4/3]");
  });
});

describe("icon-text element", () => {
  it("renders a mapped icon, a tel: link and keeps line breaks", () => {
    const html = renderElement(
      element("icon-text", "Call us\nMon-Fri", { label: "Phone", icon: "phone", href: "tel:+61255501234" }),
    );
    expect(html).toContain("lucide-phone");
    expect(html).not.toContain("w-2.5");
    expect(html).toContain('href="tel:+61255501234"');
    expect(html).not.toContain("_blank");
    expect(html).toContain("whitespace-pre-line");
    expect(html).toContain("Call us\nMon-Fri");
  });

  it("keeps the dot for unknown icons and never links an unsafe href", () => {
    const html = renderElement(element("icon-text", "Visit us", { icon: "../../etc/passwd", href: "javascript:alert(1)" }));
    expect(html).toContain("w-2.5");
    expect(html).toContain("Visit us");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("<svg");
  });
});

describe("section layouts for imported content", () => {
  const quotes = [1, 2, 3].map((n) => element("quote", `Quote ${n}`, { author: `Person ${n}` }));
  const tiers = (count: number) =>
    Array.from({ length: count }, (_, i) => element("pricing", `Plan ${i}`, { price: `$${i}` }));

  it("infers logos from the role and cards-grid for a run of quotes or tiers", () => {
    expect(inferSectionLayout(block([element("image", "Acme", null, { mediaUrl: "https://cdn.example/acme.svg" })], "logos"), 1)).toBe("logos");
    expect(inferSectionLayout(block(quotes), 1)).toBe("cards-grid");
    expect(inferSectionLayout(block(tiers(3)), 1)).toBe("cards-grid");
  });

  it("gives each pricing tier a column, up to four, unless the blueprint decides", () => {
    const render = (count: number, columns?: number) =>
      renderRouted(
        <Section
          block={block(tiers(count), "pricing")}
          index={1}
          blueprint={{ sections: columns ? [{ ref: "block", columns }] : [] } as unknown as SiteBlueprint}
        />,
      );
    expect(render(2)).toContain("md:grid-cols-2");
    expect(render(3)).toContain("lg:grid-cols-3");
    expect(render(4)).toContain("lg:grid-cols-4");
    expect(render(5)).toContain("lg:grid-cols-4");
    expect(render(4, 2)).toContain("md:grid-cols-2");
  });

  const logos = [
    element("heading", "Trusted by"),
    element("image", "Acme", null, { mediaUrl: "https://cdn.example/acme.svg", caption: "Acme Corp" }),
    element("image", "Globex", null, { mediaUrl: "/uploads/globex.png" }),
    element("image", "Broken", null, { mediaUrl: "javascript:alert(1)" }),
  ];

  it("renders logos as a centred strip of muted, lazy, non-linking images", () => {
    const html = renderRouted(<Section block={block(logos, "logos")} index={1} />);
    expect(html).toContain("Trusted by");
    expect(html).toContain('alt="Acme Corp"');
    expect(html).toContain('alt="Globex"');
    expect(html).toContain("justify-center");
    expect(html).toContain("object-contain");
    expect(html).toContain("opacity-70");
    expect(html).toContain('loading="lazy"');
    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("javascript:");
  });

  it("accepts logos as an explicit blueprint layout", () => {
    const html = renderRouted(
      <Section
        block={block(logos.slice(1))}
        index={1}
        blueprint={{ sections: [{ ref: "block", layout: "logos" }] } as unknown as SiteBlueprint}
      />,
    );
    expect(html).toContain("opacity-70");
  });
});

describe("site header call to action", () => {
  const renderHeader = (cta: unknown) =>
    renderRouted(<SiteHeader site={siteWith({ header: { style: "horizontal", cta } })} />);

  it("corrects matching menu colours and checks a light CTA separately", () => {
    const html = renderRouted(<SiteHeader site={siteWith({
      colours: { primary: "#ffdf00" },
      header: { backgroundColour: "#111", textColour: "#111", cta: { label: "Book", href: "/book" } },
    })} />);
    expect(html).toContain("background-color:#111111;color:#ffffff");
    expect(anchor(html, "Book")).toContain("background-color:#ffdf00;color:#000000");
  });

  it("renders header.cta as a primary button link after the navigation", () => {
    const html = renderHeader({ label: "Book now", href: "/contact" });
    const cta = anchor(html, "Book now");
    expect(cta).toContain('href="/contact"');
    expect(cta).toContain("hidden md:inline-flex");
    expect(cta).toContain("background-color:#4f46e5;color:#ffffff");
    expect(cta).toContain("border-radius:var(--site-button-radius)");
    expect(html.indexOf("Book now")).toBeGreaterThan(html.indexOf("</nav>"));
  });

  it("opens a new tab only for absolute https destinations", () => {
    expect(anchor(renderHeader({ label: "Order", href: "https://order.example.com/menu" }), "Order")).toContain(
      'target="_blank" rel="noopener noreferrer"',
    );
    const phone = anchor(renderHeader({ label: "Call", href: "tel:+61255501234" }), "Call");
    expect(phone).toContain('href="tel:+61255501234"');
    expect(phone).not.toContain("_blank");
  });

  it("repeats the call to action as a full-width button in the open mobile menu", () => {
    menu.forceOpen = true;
    try {
      const html = renderHeader({ label: "Book now", href: "/contact" });
      expect(html).toContain('id="site-mobile-nav"');
      const ctas = html.match(/<a [^>]*>Book now<\/a>/g) ?? [];
      expect(ctas).toHaveLength(2);
      expect(ctas[1]).toContain("w-full");
      expect(ctas[1]).toContain("md:hidden");
    } finally {
      menu.forceOpen = false;
    }
  });

  it("shows the call to action even when the site has no navigation", () => {
    const site = { ...siteWith({ header: { cta: { label: "Book now", href: "/contact" } } }), navigation: [] };
    const html = renderRouted(<SiteHeader site={site} />);
    expect(anchor(html, "Book now")).toContain("inline-flex");
    expect(html).not.toContain("Open menu");
  });

  it.each([
    ["a non-string label", { label: 42, href: "/contact" }],
    ["an unsafe href", { label: "Go", href: "javascript:alert(1)" }],
    ["credentials in the URL", { label: "Go", href: "https://good.example@evil.example/" }],
    ["no href", { label: "Go" }],
    ["a bare string", "Go"],
    ["null", null],
  ])("renders no button for malformed data (%s)", (_name, cta) => {
    const html = renderHeader(cta);
    expect(html).toContain("<header");
    expect(html).toContain("Menu");
    expect(html).not.toContain("var(--site-primary)");
    expect(html).not.toContain(">Go<");
    expect(html).not.toContain(">42<");
  });
});

describe("site footer for imported sites", () => {
  const footer = {
    linkGroups: [
      {
        title: "Company",
        links: [
          { label: "About", href: "/about" },
          { label: "Jobs", href: "https://jobs.example.com/acme" },
          { label: "Bad", href: "javascript:alert(1)" },
          { label: 7, href: "/seven" },
        ],
      },
      { title: "Unusable", links: [{ label: "Nope", href: "javascript:alert(1)" }] },
      "not a group",
    ],
    contact: {
      address: "1 High St\nSydney NSW 2000",
      phone: "+61 2 5550 1234",
      email: "hello@example.com",
      hours: ["Mon–Fri 9–5", "Sat 10–2"],
    },
  };

  it("renders link groups as columns with safe links only", () => {
    const html = renderRouted(<SiteFooter site={siteWith({ footer })} />);
    expect(html).toContain(">Company</h2>");
    expect(anchor(html, "About")).toContain('href="/about"');
    expect(anchor(html, "About")).not.toContain("_blank");
    expect(anchor(html, "Jobs")).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).not.toContain("Bad");
    expect(html).not.toContain("Unusable");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("seven");
  });

  it("limits the number of groups and links", () => {
    const links = Array.from({ length: 20 }, (_, i) => ({ label: `Link ${i}`, href: `/l${i}` }));
    const linkGroups = Array.from({ length: 9 }, (_, i) => ({ title: `Group ${i}`, links }));
    const html = renderRouted(<SiteFooter site={siteWith({ footer: { linkGroups } })} />);
    expect(html.match(/<h2/g)).toHaveLength(6);
    expect(html.match(/Link \d+/g)).toHaveLength(6 * 12);
  });

  it("renders the contact block with address line breaks, tel: and mailto: links and hours", () => {
    const html = renderRouted(<SiteFooter site={siteWith({ footer })} />);
    expect(html).toContain("<address");
    expect(html).toContain('<p class="whitespace-pre-line">1 High St\nSydney NSW 2000</p>');
    expect(anchor(html, "\\+61 2 5550 1234")).toContain('href="tel:+61255501234"');
    expect(anchor(html, "hello@example.com")).toContain('href="mailto:hello@example.com"');
    expect(html).toContain("<li>Mon–Fri 9–5</li>");
    expect(html).toContain("<li>Sat 10–2</li>");
  });

  it("keeps hostile contact values as plain text", () => {
    const contact = { phone: "javascript:alert(1)", email: "x@y.z\" onmouseover=\"alert(1)", hours: [1, null, "Open daily"] };
    const html = renderRouted(<SiteFooter site={siteWith({ footer: { contact } })} />);
    expect(html).not.toContain("href=\"javascript:");
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("tel:");
    expect(html).toContain("<li>Open daily</li>");
    expect(html).not.toContain("<li>1</li>");
  });

  it("renders as before when the new fields are absent", () => {
    const html = renderRouted(
      <SiteFooter
        site={siteWith({
          footer: {
            copyrightText: "© Cafe",
            socialLinks: [
              { platform: "Facebook", url: "https://facebook.com/cafe" },
              { platform: "Evil", url: "javascript:alert(1)" },
              null,
            ],
          },
        })}
      />,
    );
    expect(html).toContain('aria-label="Footer"');
    expect(html).toContain("© Cafe");
    expect(anchor(html, "Facebook")).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).not.toContain("Evil");
    expect(html).not.toContain("<address");
    expect(html).not.toContain("<h2");
  });
});
