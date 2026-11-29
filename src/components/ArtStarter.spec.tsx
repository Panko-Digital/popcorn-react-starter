import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { BlockElement } from "./ContentBlock";
import { fetchMediaCollection, fetchPublicForm, submitPublicForm } from "../lib/api";

describe("art starter public content", () => {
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
