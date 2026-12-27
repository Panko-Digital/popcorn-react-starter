import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SiteHeader } from "./SiteHeader";
import { Section } from "./Section";
import { BlockElement } from "./ContentBlock";
import { ImageGallery } from "./ImageGallery";
import { SiteDesignContext, blueprintToCssVariables } from "../lib/blueprint";
import type { CMSBlock, SiteBlueprint, SiteMetadata } from "../lib/api";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  previewSnapshot: {
    fieldVersions: { "item:art:caption": 7, "element:feature:description": 3 },
    site: { homeSlug: "home", navigation: [], sectionSlugs: [] },
    pages: [
      { slug: "booking", title: "Appointments", blocks: [] },
      { slug: "portfolio", title: "Our work", blocks: [] },
      { slug: "register", title: "Registration", blocks: [] },
      { slug: "request-quote", title: "Request a quote", blocks: [] },
    ],
  },
}));

describe("builder component composition", () => {
  it.each([
    ["Book an appointment", "/booking"],
    ["View our work", "/portfolio"],
    ["Sign up", "/register"],
    ["Request a quote", "/request-quote"],
  ])("renders %s as an interactive preview CTA", (content, href) => {
    const html = renderToStaticMarkup(
      <BlockElement el={{ id: "cta", type: "button", content, order: 0, config: null }} />,
    );
    expect(html).toContain(`<a href="${href}"`);
    expect(html).toContain("cursor-pointer");
    expect(html).not.toContain("<span");
  });

  it("renders normalized authored links in preview", () => {
    const html = renderToStaticMarkup(<>
      <BlockElement el={{ id: "cta", type: "button", content: "View our work", order: 0, config: { link: "portfolio" } }} />
      <BlockElement el={{ id: "link", type: "link", content: "Book", order: 1, config: { href: "booking" } }} />
    </>);
    expect(html).toContain('href="/portfolio"');
    expect(html).toContain('href="/booking"');
  });

  const block: CMSBlock = {
    id: "intro",
    ref: "intro",
    name: "Introduction",
    order: 0,
    elements: [
      { id: "text", type: "text", content: "Our business", order: 0 },
      { id: "photo", type: "image", content: "Team photo", order: 1 },
    ],
  };

  it.each(["hero", "hero-split", "cta", "cards-grid", "steps", "contact-split", "grid", "logos", "two-column"])(
    "preserves interleaved editor order in %s", layout => {
      const html = renderToStaticMarkup(
        <Section index={0} blueprint={{ sections: [{ ref: block.ref, layout }] } as SiteBlueprint}
          block={{ ...block, elements: [
            { id: "title", type: "heading", content: "Late heading", order: 2 },
            { id: "action", type: "button", content: "Middle action", order: 1 },
            ...block.elements.map(el => el.type === "image" ? { ...el, order: 3 } : el),
          ] }} />,
      );
      expect(html).toMatch(/Our business[\s\S]*Middle action[\s\S]*Late heading/);
    },
  );

  it("renders a visible editable image slot alongside existing text", () => {
    const html = renderToStaticMarkup(
      <Section
        block={block}
        index={0}
        blueprint={
          {
            sections: [{ ref: "intro", layout: "two-column" }],
          } as SiteBlueprint
        }
      />,
    );
    expect(html).toContain("md:grid-cols-2");
    expect(html).toContain("Our business");
    expect(html).toContain("Image placeholder: Team photo");
    expect(html).toContain("Change image");
  });

  it("renders API elements with nullable config instead of losing the section", () => {
    const html = renderToStaticMarkup(
      <Section
        block={{
          ...block,
          elements: block.elements.map((element) => ({
            ...element,
            config: null,
          })),
        }}
        index={0}
      />,
    );
    expect(html).toContain("Our business");
    expect(html).toContain("Image placeholder: Team photo");
  });

  it("renders background media and its selection control", () => {
    const html = renderToStaticMarkup(
      <Section
        block={block}
        index={0}
        blueprint={
          {
            sections: [
              {
                ref: "intro",
                backgroundImage: "https://example.test/background.jpg",
              },
            ],
          } as SiteBlueprint
        }
      />,
    );
    expect(html).toContain("background-image:");
    expect(html).toContain("background.jpg");
    expect(html).toContain("Change background image");
    expect(html).toContain("Our business");
    expect(html).toContain("rgba(0,0,0,0.8)");
    expect(html).toContain("--site-image-foreground:#ffffff");
    expect(html).toContain('value="dark" selected=""');
  });

  it.each([
    ["light", "rgba(255,255,255,0.9)", "#111111"],
    ["light-gradient", "rgba(255,255,255,0.9)", "#111111"],
    ["gradient", "rgba(0,0,0,0.8)", "#ffffff"],
  ])("renders the %s background treatment", (treatment, overlay, foreground) => {
    const html = renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{ sections: [{
        ref: "intro", backgroundImage: "/image.jpg", backgroundTreatment: treatment,
      }] } as SiteBlueprint} />,
    );
    expect(html).toContain(overlay);
    expect(html).toContain(`--site-image-foreground:${foreground}`);
  });

  it("opts generated sections into the theme without changing CMS markup", () => {
    const render = (composition?: string) => renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{
        layout: { composition }, theme: { visualStyle: "editorial" },
        sections: [{ ref: "intro", layout: "hero-split", heroVariant: "split-left" }],
      } as SiteBlueprint} />,
    );
    const generated = render("editorial");
    expect(generated).toContain('data-art="editorial"');
    expect(generated.replace(/ data-(art|layout|composition|surface)="[^"]*"/g, "")).toBe(render());
  });

  it("keeps ornaments decorative and leaves authored surfaces alone", () => {
    const render = (backgroundColour?: string) => renderToStaticMarkup(
      <Section index={0} block={{ ...block, elements: [
        { id: "title", type: "heading", content: "Garden studio", order: 0 },
      ] }} blueprint={{
        layout: { composition: "editorial" },
        theme: { visualStyle: "warm", texture: "paper" },
        sections: [{ ref: "intro", layout: "hero", backgroundColour }],
      } as unknown as SiteBlueprint} />,
    );
    expect(render()).toContain('aria-hidden="true" class="site-ornament"');
    expect(render()).toContain('data-texture="paper"');
    expect(render("#ffeecc")).not.toContain("data-surface");
    expect(render("#ffeecc")).toContain("Garden studio");
  });

  it.each(["dark", "light"])("pins %s gradients across the section or full-bleed image", tone => {
    for (const layout of ["single-column", "hero-split"]) {
      for (const [pin, stop] of [["top", "30%"], ["middle", "65%"], ["bottom", "70%"]]) {
        const html = renderToStaticMarkup(
          <Section block={block} index={0} blueprint={{ sections: [{
            ref: "intro", layout, heroVariant: "full-bleed", backgroundImage: "/image.jpg",
            backgroundTreatment: `${tone}-gradient-${pin}`,
          }] } as SiteBlueprint} />,
        );
        expect(html).toContain("linear-gradient(to bottom");
        expect(html).toContain(stop);
        expect(html).toContain(`--site-image-foreground:${tone === "light" ? "#111111" : "#ffffff"}`);
      }
    }
  });

  it.each(["single-column", "hero-split"])("fades the %s gradient outside the protected content", (layout) => {
    const html = renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{ sections: [{
        ref: "intro", layout, heroVariant: "full-bleed",
        backgroundImage: "/image.jpg", backgroundTreatment: "gradient",
      }] } as SiteBlueprint} />,
    );
    expect(html).toContain("linear-gradient(to bottom, rgba(0,0,0,0) 0, rgba(0,0,0,0.8) 4rem, rgba(0,0,0,0.8) calc(100% - 4rem), rgba(0,0,0,0) 100%)");
    expect(html).toContain("-inset-y-16");
    expect(html).toContain('class="relative">');
    expect(html).not.toContain("linear-gradient(90deg");
  });

  it.each(["dark", "light", "gradient"])("keeps %s content backdrop above 4.5:1 against worst-case image pixels", (treatment) => {
    const html = renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{ sections: [{
        ref: "intro", backgroundImage: "/image.jpg", backgroundTreatment: treatment,
      }] } as SiteBlueprint} />,
    );
    const stops = [...html.matchAll(/rgba\((\d+),\d+,\d+,([\d.]+)\)/g)];
    expect(stops.length).toBeGreaterThan(0);
    const luminance = (channel: number) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    for (const [, colour, opacity] of stops) {
      // Transparent gradient stops sit outside the content's bounding box.
      if (treatment === "gradient" && Number(opacity) === 0) continue;
      const light = Number(colour) === 255;
      const alpha = Number(opacity);
      const background = luminance(light ? alpha : 1 - alpha);
      const text = luminance(light ? 17 / 255 : 1);
      const contrast = (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("allows an untreated background and an empty image-only divider", () => {
    const blueprint = { sections: [{
      ref: "intro", backgroundImage: "/image.jpg", backgroundTreatment: "none",
    }] } as SiteBlueprint;
    const html = renderToStaticMarkup(<Section block={block} index={0} blueprint={blueprint} />);
    expect(html).not.toContain("linear-gradient");
    expect(html).toContain("None · check contrast");
    const divider = renderToStaticMarkup(<Section block={{ ...block, elements: [] }} index={0} blueprint={blueprint} />);
    expect(divider).toContain("min-h-64");
    expect(divider).toContain("/image.jpg");
    expect(divider).not.toContain("linear-gradient");
    expect(divider).not.toContain("Background style:");
    const placeholder = renderToStaticMarkup(<Section block={{ ...block, elements: [] }} index={0}
      blueprint={{ sections: [{ ref: "intro", backgroundImagePlaceholder: true }] } as SiteBlueprint} />);
    expect(placeholder).toContain("Choose background image");
    expect(placeholder).toContain("min-h-64");
    const imageOnly = renderToStaticMarkup(<Section block={{ ...block, elements: [{ ...block.elements[1], mediaUrl: "/photo.jpg" }] }} index={0}
      blueprint={{ sections: [{ ref: "intro", backgroundImage: "/image.jpg" }] } as SiteBlueprint} />);
    expect(imageOnly).not.toContain("linear-gradient");
  });

  it("keeps collection cards on their own readable surface over a background", () => {
    const html = renderToStaticMarkup(<Section block={{ ...block, elements: [{
      id: "collection", type: "collection", order: 0, content: "Items", config: { display: "cards" },
      list: { id: "items", items: [{ id: "item", title: "Item", content: "Details", mediaUrl: null, position: 0 }] },
    }] }} index={0} blueprint={{ sections: [{ ref: "intro", backgroundImage: "/image.jpg" }] } as SiteBlueprint} />);
    expect(html).toContain('data-image-protected="true"');
    expect(html).toContain("background-color:var(--site-card);color:var(--site-text)");
    expect(html).toContain("Details");
  });

  it("centers reading-width text within a centered single-column section", () => {
    const html = renderToStaticMarkup(
      <Section block={{ ...block, elements: [block.elements[0]] }} index={1}
        blueprint={{ sections: [{ ref: "intro", layout: "single-column", textAlignment: "center" }] } as SiteBlueprint} />,
    );
    expect(html).toContain("site-align-center");
    expect(html).toContain("site-element-text");
    expect(html).toContain("text-align:center");
  });

  it("renders shuffled two-column media positions and stacked layouts", () => {
    const render = (section: object) => renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{ sections: [{ ref: "intro", layout: "two-column", ...section }] } as SiteBlueprint} />,
    );
    expect(render({ mediaLayout: "split", mediaPosition: "left" })).toContain("md:order-2");
    const stacked = render({ mediaLayout: "stacked" });
    expect(stacked).toContain("flex flex-col gap-10");
    expect(stacked).not.toContain("md:grid-cols-2");
  });

  it("keeps existing hero sections centered and allows shuffled heroes to align left", () => {
    const render = (section: object) => renderToStaticMarkup(
      <Section block={{ ...block, elements: [block.elements[0]] }} index={0}
        blueprint={{ sections: [{ ref: "intro", layout: "hero", textAlignment: "left", ...section }] } as SiteBlueprint} />,
    );
    expect(render({})).toContain("items-center text-center mx-auto");
    expect(render({ contentAlignment: "left" })).toContain("items-start text-left");
  });

  it("shows a full-bleed blueprint background without an extra image placeholder", () => {
    const html = renderToStaticMarkup(
      <Section
        block={{ ...block, elements: [{ ...block.elements[0] }] }}
        index={0}
        blueprint={{
          layout: { composition: "cinematic" },
          theme: { visualStyle: "luxury", animation: "smooth" },
          sections: [{ ref: "intro", layout: "hero-split", heroVariant: "full-bleed",
            backgroundImage: "https://example.test/hero.jpg" }],
        } as unknown as SiteBlueprint}
      />,
    );
    expect(html).not.toContain("data-motion");
    expect(html).toContain("hero.jpg");
    expect(html).toContain("Change background image");
    expect(html).toContain("rgba(0,0,0,0.8)");
    expect(html).toContain('value="dark" selected=""');
    expect(html).not.toContain("Image placeholder");
  });

  it("does not override explicit site section padding with density spacing", () => {
    const html = renderToStaticMarkup(
      <Section block={block} index={0} blueprint={{
        colours: { primary: "#000", secondary: "#000", background: "#fff", text: "#000" },
        typography: { headingFont: "serif", bodyFont: "sans-serif", baseSize: "base" },
        header: {}, footer: {},
        layout: { maxWidth: "1200px", sectionPadding: "py-24" }, sections: [],
      }} />,
    );
    expect(html).toContain("py-24");
    expect(html).not.toContain("padding-block:var(--site-section-space)");
  });

  it.each([true, false])("binds the gallery heading to the collection with images=%s", populated => {
    const client = new QueryClient();
    client.setQueryData(["media-collection", "shop"], {
      name: "Ceramics",
      items: populated ? [{ id: "cup", publicUrl: "/cup.jpg", contentType: "image/jpeg" }] : [],
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "gallery", type: "gallery", content: "Products",
          order: 0, config: { mediaCollectionId: "shop" } }} />
      </QueryClientProvider>,
    );
    expect(html).toContain('data-edit-collection="shop">Ceramics</h3>');
    expect(html).not.toContain("Products");
  });

  it("renders a carousel placeholder without requiring a media collection", () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement
          el={{
            id: "carousel",
            type: "gallery",
            content: "",
            order: 0,
            config: { display: "carousel" },
          }}
        />
      </QueryClientProvider>,
    );
    expect(html).toContain("Carousel placeholder");
    expect(html).toContain("Choose gallery");
    expect(html).toContain("Gallery settings");
    expect(html).not.toContain("Edit design");
  });

  it("renders a linked image collection as a carousel", () => {
    const client = new QueryClient();
    client.setQueryData(["media-collection", "photos"], {
      items: [
        {
          id: "photo",
          contentType: "image/jpeg",
          publicUrl: "https://example.test/photo.jpg",
          altText: "Photo",
        },
      ],
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement
          el={{
            id: "carousel",
            type: "gallery",
            content: "",
            order: 0,
            config: { display: "carousel", mediaCollectionId: "photos" },
          }}
        />
      </QueryClientProvider>,
    );
    expect(html).toContain("photo.jpg");
    expect(html).toContain('aria-label="Next"');
    expect(html).toContain("Choose gallery");
    expect(html).toContain("Gallery settings");
  });

  it.each(["grid", "editorial", "masonry"] as const)(
    "renders %s image composition with authored crops and captions",
    (galleryLayout) => {
      const html = renderToStaticMarkup(
        <ImageGallery
          images={Array.from({ length: 5 }, (_, i) => ({
            id: String(i),
            src: `/photo-${i}.jpg`,
            caption: `Project ${i}`,
          }))}
          galleryLayout={galleryLayout}
          imageAspect="portrait"
          imageFit="contain"
          focalX={20}
          focalY={70}
          showCaptions
          columns={3}
          mobileColumns={2}
        />,
      );
      expect(html).toContain(`data-gallery-layout="${galleryLayout}"`);
      expect(html).toContain("object-fit:contain");
      expect(html).toContain("object-position:20% 70%");
      expect(html).toContain("Project 0");
      if (galleryLayout === "grid") expect(html).not.toContain("col-span-2");
      if (galleryLayout === "editorial") expect(html).toContain("row-span-2");
      if (galleryLayout === "masonry")
        expect(html).toContain("break-inside-avoid");
    },
  );

  it("renders preset gallery defaults while allowing explicit component overrides", () => {
    const blueprint: SiteBlueprint = {
      colours: {
        primary: "#064e2a",
        secondary: "#0891b2",
        background: "#f0fdf4",
        text: "#14532d",
      },
      typography: {
        headingFont: "serif",
        bodyFont: "sans-serif",
        baseSize: "lg",
        bodyLineHeight: 1.8,
      },
      header: {},
      footer: {},
      layout: {
        maxWidth: "1180px",
        sectionPadding: "py-20",
        readingWidth: "60ch",
      },
      theme: {
        galleryLayout: "masonry",
        imageAspect: "natural",
        cornerStyle: "sharp",
        shadowStyle: "none",
        density: "airy",
      },
    };
    const client = new QueryClient();
    const render = (config: Record<string, unknown>) =>
      renderToStaticMarkup(
        <QueryClientProvider client={client}>
          <SiteDesignContext.Provider value={blueprint}>
            <div style={blueprintToCssVariables(blueprint)}>
              <BlockElement
                el={{
                  id: "gallery",
                  type: "gallery",
                  order: 0,
                  content: "",
                  config,
                  list: {
                    id: "photos",
                    items: [
                      {
                        id: "photo",
                        title: "Garden",
                        content: null,
                        mediaUrl: "/garden.jpg",
                        position: 0,
                      },
                    ],
                  },
                }}
              />
            </div>
          </SiteDesignContext.Provider>
        </QueryClientProvider>,
      );
    const inherited = render({});
    expect(inherited).toContain('data-gallery-layout="masonry"');
    expect(inherited).toContain("--site-radius:0px");
    expect(inherited).toContain("--site-base-size:1.125rem");
    expect(inherited).toContain("--site-reading-width:60ch");
    expect(render({ galleryLayout: "grid", imageFit: "contain" })).toContain(
      'data-gallery-layout="grid"',
    );
    expect(render({ galleryLayout: "grid", imageFit: "contain" })).toContain(
      "object-fit:contain",
    );
  });

  it.each(["horizontal", "centered", "hamburger", "floating", "minimal", "sidebar"])(
    "renders the %s header with a logo picker",
    (style) => {
      const site: SiteMetadata = {
        id: "site",
        name: "Business",
        slug: "business",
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
          { label: "About", title: "About", slug: "about", path: "/about" },
        ],
        blueprint: {
          colours: { primary: "#064e2a" },
          theme: { visualStyle: "editorial", linkHoverEffect: "underline-slide" },
          header: { style, hasLogo: true, backgroundColour: "#064e2a", textColour: "#ffffff" },
          metadata: { title: "Business" },
        } as unknown as SiteBlueprint,
      };
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <SiteHeader site={site} />
        </MemoryRouter>,
      );
      expect(html).toContain('data-link-effect="underline-slide"');
      expect(html).toContain(`data-header-style="${style}"`);
      expect(html).toContain("Logo placeholder");
      expect(html).toContain("Choose logo");
      expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*class="site-nav-link"[^>]*>Home<\/a>/);
      expect(html).toMatch(/<a[^>]*class="site-nav-link"[^>]*href="\/about"[^>]*>About<\/a>/);
      expect(html).not.toContain("var(--site-primary)");
      expect(html).not.toContain("opacity-70");
      if (style === "sidebar") {
        expect(html).toContain("lg:flex-col");
        expect(html).toContain("lg:h-dvh");
        expect(html).toContain("hidden w-full lg:block");
        expect(html.indexOf("Choose logo")).toBeLessThan(html.indexOf("<nav"));
      }
      if (style === "hamburger" || style === "minimal") {
        expect(html).toContain('aria-label="Main" class="hidden"');
      }
    },
  );
});

it("binds artwork captions and card descriptions to their source versions", () => {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <BlockElement el={{ id: "gallery", type: "gallery", content: "", config: {}, order: 0,
        list: { id: "works", items: [{ id: "art", title: "Lake", caption: "At dusk", content: null, mediaUrl: "/lake.jpg", position: 1 }] } }} />
      <BlockElement el={{ id: "feature", type: "card", content: "Oil", config: { description: "On canvas" }, order: 1 }} />
    </QueryClientProvider>,
  );
  expect(html).toContain('data-edit-field="item:art:caption" data-field-version="7">At dusk');
  expect(html).toContain('data-edit-field="element:feature:description" data-field-version="3">On canvas');
});
