import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { BlockElement } from "./ContentBlock";
import { Section } from "./Section";
import type { SiteBlueprint, CMSBlock, CMSElement } from "../lib/api";
import { fetchMediaCollection, fetchPublicForm, submitPublicForm } from "../lib/api";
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
    expect(html).toContain("bg-black/60");
    expect(html).toContain("https://example.com/art.jpg");
    expect(html).toContain("https://example.com/studio.jpg");
  });

  it("renders the same uploaded artwork as a slideshow and gallery", () => {
    const client = new QueryClient();
    client.setQueryData(["media-collection", "art"], {
      items: [
        { id: "image", publicUrl: "https://example.com/art.jpg", altText: "My painting", contentType: "image/jpeg" },
        { id: "video", publicUrl: "https://example.com/video.mp4", contentType: "video/mp4" },
      ],
    });
    const render = (display?: string) => renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BlockElement el={{ id: "gallery", type: "gallery", order: 0, content: "Artwork", config: { mediaCollectionId: "art", display } }} />
      </QueryClientProvider>,
    );
    for (const html of [render(), render("slideshow")]) {
      expect(html).toContain("https://example.com/art.jpg");
      expect(html).toContain("My painting");
      expect(html).not.toContain("video.mp4");
    }
    expect(render("slideshow")).toContain("Next slide");
  });

  it("renders the configured contact fields", () => {
    const client = new QueryClient();
    client.setQueryData(["form", "contact"], {
      fields: [
        { id: "email", label: "Email", type: "email", required: true },
        { id: "message", label: "Message", type: "textarea", required: true },
      ],
      settings: { submitButtonText: "Send enquiry" },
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
