import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readPoint } from "./CollectionMap";
import { BlockElement } from "./ContentBlock";

describe("collection map", () => {
  it("keeps zero coordinates and rejects malformed or incomplete points", () => {
    expect(readPoint("0,0")).toEqual({ lat: 0, lng: 0 });
    expect(readPoint({ lat: null, lng: 5 })).toBeNull();
    expect(readPoint({ lat: 90, lng: 181 })).toBeNull();
    expect(readPoint("5foo,12")).toBeNull();
  });
  it("renders a directions fallback for mapped columns without a browser key", async () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
    vi.resetModules();
    try {
      const { BlockElement: Element } = await import("./ContentBlock");
      const collection = {
        id: "locations",
        name: "locations",
        schema: {
          fields: [
            { id: "label", type: "text", name: "Name" },
            { id: "north", type: "number", name: "North" },
            { id: "east", type: "number", name: "East" },
          ],
          displaySettings: { showMap: true, showSearch: true },
        },
        records: [{ id: "1", data: { label: "Cafe", north: -37, east: 145 } }],
      };
      const el = {
        id: "map",content: "Locations",
        order: 0,
        type: "dynamic-content-reference",
        dynamicContentType: collection,
        config: { mapFields: { lat: "north", lng: "east" } },
      };
      const html = renderToStaticMarkup(<Element el={el} />);
      expect(html).toContain("query=-37,145");
      expect(html).toContain("Cafe");
      expect(html).toContain("Search...");
      expect(
        renderToStaticMarkup(
          <BlockElement el={{ ...el, config: { mapEnabled: false } }} />,
        ),
      ).not.toContain("query=");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
