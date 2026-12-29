import { PaymentsEnabled } from "./Purchase";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { BlockElement } from "./ContentBlock";
import { Section } from "./Section";
import type { SiteBlueprint, CMSBlock, CMSElement } from "../lib/api";
import { fetchMediaCollection, fetchPublicForm, submitPublicForm, FormSubmissionError } from "../lib/api";
import { blueprintToCssVariables } from "../lib/blueprint";

describe("art starter public content", () => {
  it("keeps generic typography families usable instead of quoting them as unavailable webfonts", () => {
    const styles = blueprintToCssVariables({
      typography: { headingFont: "serif", bodyFont: "system-ui", baseSize: "16px" },
    } as SiteBlueprint);
    expect(styles["--site-heading-font"]).toBe("serif");
    expect(styles["--site-body-font"]).toBe("system-ui");
  });

  it.each(["hero", "hero-split", "steps", "contact-split", "cta"])("never drops supporting content in a %s layout", layout => {
    const elements: CMSElement[] = [
      { id: "heading", type: "heading", content: "Authored heading", order: 0 },
      { id: "body", type: "text", content: "Authored body", order: 1 },
      { id: "button", type: "button", content: "Authored action", config: { link: "/contact" }, order: 2 },
      { id: "image", type: "image", content: "Authored media", mediaUrl: "https://example.com/authored.jpg", order: 3 },
      { id: "card", type: "card", content: "Authored card", order: 4 },
      { id: "other", type: "text", content: "Authored support", order: 5 },
    ];
    const blueprint = { sections: [{ ref: "section", layout }] } as SiteBlueprint;
    const html = renderToStaticMarkup(<Section block={{ id: "section", ref: "section", name: "Section", order: 0, elements }} index={0} blueprint={blueprint} />);
    for (const text of ["Authored heading", "Authored body", "Authored action", "authored.jpg", "Authored card", "Authored support"]) {
      expect(html).toContain(text);
    }
  });

  it("renders bare-slug CTA destinations as followable links", () => {
    const html = renderToStaticMarkup(<>
      <BlockElement el={{ id: "quote", type: "button", content: "Request a quote", order: 0, config: { link: "contact" } }} />
      <BlockElement el={{ id: "work", type: "button", content: "See our work", order: 1, config: { link: "our-work#gallery" } }} />
      <BlockElement el={{ id: "unsafe", type: "button", content: "Unsafe", order: 2, config: { link: "javascript:alert(1)" } }} />
    </>);
    expect(html).toContain('href="/contact"');
    expect(html).toContain('href="/our-work#gallery"');
    expect(html).not.toContain("javascript:");
  });

  it("preserves authored CTA destinations and collection card content", () => {
    const html = renderToStaticMarkup(<>
      <BlockElement el={{ id: "cta", type: "button", content: "Enquire", order: 0, config: { link: "/contact" } }} />
      <BlockElement el={{ id: "work", type: "collection", content: "Work", order: 1, config: { display: "cards" }, list: {
        id: "list", items: [{ id: "item", title: "Original painting", content: "Oil on canvas", mediaUrl: "https://example.com/art.jpg", position: 0 }],
      } }} />
    </>);
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Original painting");
    expect(html).toContain("Oil on canvas");
    expect(html).toContain("https://example.com/art.jpg");
    expect(html).toContain("<article");
  });

  it("honours a full-bleed hero while retaining all supporting media", () => {
    const block: CMSBlock = {
      id: "hero", ref: "hero", name: "Hero", order: 0,
      elements: [
        { id: "title", type: "heading", content: "Own an original", order: 0 },
        { id: "image", type: "image", content: "Painting", mediaUrl: "https://example.com/art.jpg", order: 1 },
        { id: "secondary", type: "image", content: "Studio", mediaUrl: "https://example.com/studio.jpg", order: 2 },
      ],
    };
    const blueprint = { sections: [{ ref: "hero", layout: "hero-split", heroVariant: "full-bleed", heroFullHeight: true }] } as SiteBlueprint;
    const html = renderToStaticMarkup(<Section block={block} index={0} blueprint={blueprint} isPageLead />);
    expect(html).toContain("min-h-screen");
    expect(html).toContain("rgba(0,0,0,0.8)");
    expect(html).toContain("https://example.com/art.jpg");
    expect(html).toContain("https://example.com/studio.jpg");
  });

  it("offers only available, priced gallery images for checkout on connected sites", () => {
    const client = new QueryClient();
    client.setQueryData(["media-collection", "shop"], {
      items: [false, true].map(sold => ({ id: String(sold), collectionItemId: String(sold),
        publicUrl: "/art.jpg", contentType: "image/jpeg", sold, currency: "aud", priceCents: 1250 })),
    });
    const render = (enabled: boolean) => renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PaymentsEnabled.Provider value={enabled}>
          <BlockElement el={{id: "gallery", type: "gallery", order: 0, content: "Shop", config: {mediaCollectionId: "shop"}}} />
        </PaymentsEnabled.Provider>
      </QueryClientProvider>
    );
    expect(render(true)).toContain("AUD 12.50");
    expect(render(true)).toContain("Sold");
    expect(render(true).match(/Buy now/g)).toHaveLength(1);
    expect(render(false)).not.toContain("Buy now");
  });

  it("renders the same uploaded artwork as a slideshow and gallery", () => {
    const client = new QueryClient();
    client.setQueryData(["media-collection", "art"], {
      galleryBackgroundColour: "#f3eadc",
      items: [
        { id: "image", publicUrl: "https://example.com/art.jpg", altText: "My painting", contentType: "image/jpeg" },
        { id: "video", publicUrl: "https://example.com/video.mp4", contentType: "video/mp4" },
      ],
    });
    const render = (display?: string, colour?: string) => renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "gallery", type: "gallery", order: 0, content: "Artwork", config: { mediaCollectionId: "art", display, ...(colour && { galleryBackgroundColour: colour }) } }} />
      </QueryClientProvider>,
    );
    for (const html of [render(), render("slideshow")]) {
      expect(html).toContain("https://example.com/art.jpg");
      expect(html).toContain("My painting");
      expect(html).not.toContain("video.mp4");
    }
    expect(render("slideshow")).toContain("Next slide");
    expect(render("slideshow")).toContain("background-color:#f3eadc");
    expect(render("slideshow", "#112233")).toContain("background-color:#112233");
  });

  it("renders the configured contact fields", () => {
    const client = new QueryClient();
    client.setQueryData(["form", "contact"], {
      fields: [
        { id: "email", label: "Email", type: "email", required: true },
        { id: "message", label: "Message", type: "textarea", required: true },
      ],
      settings: { labelAlignment: "left", submitButtonText: "Send enquiry" },
      honeypotFieldName: "website",
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "form", type: "form", order: 0, content: "", formId: "contact" }} />
      </QueryClientProvider>,
    );
    expect(html).toContain('name="email"');
    expect(html).toContain('name="message"');
    expect(html).toContain("Send enquiry");
    expect(html).toContain('text-align:left">Email</span>');
    expect(html).toContain('text-align:left">Message</span>');
  });

  it("renders imported form groups, help text and validation constraints", () => {
    const client = new QueryClient();
    client.setQueryData(["form", "imported"], {
      fields: [
        { id: "email", label: "Email", type: "email", required: true, helpText: "We never share it" },
        { id: "code", label: "Code", type: "text", required: false, validation: [
          { type: "maxLength", value: 6, message: "Too long" },
          { type: "pattern", value: "^(?:[A-Z]{3}\\d{3})$", message: "Use ABC123" },
        ] },
        { id: "plan", label: "Plan", type: "radio", required: true, options: ["Basic", "Pro"] },
        { id: "topics", label: "Topics", type: "checkbox", required: false, options: ["News", "Offers"] },
      ],
      settings: {},
      honeypotFieldName: "website",
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "form", type: "form", order: 0, content: "", formId: "imported" }} />
      </QueryClientProvider>,
    );
    expect(html).toContain("We never share it");
    expect(html).toContain('maxLength="6"');
    expect(html).toContain('pattern="[A-Z]{3}\\d{3}"');
    expect(html.match(/ type="radio"/g)).toHaveLength(2);
    expect(html.match(/name="topics"/g)).toHaveLength(2);
    expect(html).toContain("<legend");
  });

  it("renders modal forms behind their trigger button", () => {
    const client = new QueryClient();
    client.setQueryData(["form", "popup"], {
      name: "Book a call",
      displayMode: "modal",
      fields: [{ id: "email", label: "Email", type: "email", required: true }],
      settings: {},
      honeypotFieldName: "website",
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "form", type: "form", order: 0, content: "", formId: "popup", config: { triggerLabel: "Get started" } }} />
      </QueryClientProvider>,
    );
    expect(html).toContain("Get started");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('name="email"');
  });

  it("renders accordion lists as disclosure widgets", () => {
    const html = renderToStaticMarkup(
      <BlockElement el={{ id: "faq", type: "list-reference", content: "", order: 0, config: { display: "accordion" }, list: {
        id: "faq", items: [{ id: "q", title: "Do you ship?", content: "Worldwide.", mediaUrl: "", position: 0 }],
      } }} />,
    );
    expect(html).toContain("<details");
    expect(html).toContain("Do you ship?");
    expect(html).toContain("Worldwide.");
  });

  it("surfaces server validation messages from rejected submissions", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 400, json: async () => ({ message: "Validation failed", errors: ["Please enter your email"] }),
    }));
    try {
      const error = await submitPublicForm("contact", {}).catch((e) => e);
      expect(error).toBeInstanceOf(FormSubmissionError);
      expect(error.validationMessage).toBe("Please enter your email");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("loads public resources and submits fields, reporting errors", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ fields: [] }) })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, status: 500 });
    vi.stubGlobal("fetch", fetchMock);
    try {
      expect(await fetchMediaCollection("art")).toEqual({ items: [] });
      expect(await fetchPublicForm("contact")).toEqual({ fields: [] });
      await submitPublicForm("contact", { email: "artist@example.com" });
      expect(fetchMock.mock.calls[2][0]).toContain("/forms/contact/submit");
      expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ fields: { email: "artist@example.com" } });
      await expect(fetchMediaCollection("art")).rejects.toThrow("500");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
