import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { CMSBlock, CMSElement, SiteBlueprint, SiteMetadata } from "../lib/api";
import { Section } from "./Section";
import { SiteFooter } from "./SiteFooter";

const colours = { primary: "#0b4f6c", secondary: "#c2410c", background: "#ffffff", text: "#10212b", muted: "#eef3f5", mutedForeground: "#33454f" };
const el = (id: string, type: string, extra: Partial<CMSElement> = {}) =>
  ({ id, type, order: 0, content: `${id} words`, ...extra }) as CMSElement;
const copy = [el("title", "heading"), el("body", "text"), el("action", "button", { weight: "primary" })];
const photo = el("photo", "image", { mediaUrl: "/photo.jpg" });

function render(elements: CMSElement[], section: Record<string, unknown>) {
  const block = { id: "b", ref: "intro", name: "Intro", order: 0,
    elements: elements.map((item, order) => ({ ...item, order })) } as unknown as CMSBlock;
  return renderToStaticMarkup(<Section block={block} index={0} isPageLead
    blueprint={{ colours, sections: [{ ref: "intro", ...section }] } as unknown as SiteBlueprint} />);
}
const positions = (html: string, words: string[]) => words.map((word) => html.indexOf(`${word} words`));

describe("hero openings", () => {
  it.each(["statement", "poster", "panel"])("%s keeps the editor's order and every element", (heroVariant) => {
    const html = render([...copy, photo, el("card", "card")], { layout: "hero-split", heroVariant });
    expect(html).toContain(`data-hero="${heroVariant}"`);
    expect(html).toContain("/photo.jpg");
    const found = positions(html, ["title", "body", "action", "card"]);
    expect(found).not.toContain(-1);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it.each(["statement", "poster", "panel"])("%s becomes a statement when there is no image to show", (heroVariant) => {
    for (const [elements, layout] of [[copy, "hero"], [[...copy, el("photo", "image")], "hero-split"]] as [CMSElement[], string][]) {
      const html = render(elements, { layout, heroVariant });
      expect(html).toContain('data-hero="statement"');
      expect(html).not.toContain("data-hero-figure");
    }
  });

  it("renders without a heading, or with only an image", () => {
    expect(render([el("body", "text")], { layout: "hero", heroVariant: "statement" })).toContain("body words");
    expect(render([photo], { layout: "hero-split", heroVariant: "poster" })).toContain("/photo.jpg");
  });
});

describe("section treatments", () => {
  it("sets a heading beside its text, but leaves wide content alone", () => {
    expect(render(copy, { layout: "single-column", textLayout: "aside" })).toContain("data-aside");
    expect(render([...copy, el("video", "video")], { layout: "single-column", textLayout: "aside" })).not.toContain("data-aside");
    expect(render(copy, { layout: "single-column" })).not.toContain("data-aside");
  });

  it("groups repeated heading and text pairs, in order, with any title and actions", () => {
    const pair = (n: number) => [el(`q${n}`, "heading"), el(`a${n}`, "text")];
    const three = [el("top", "heading"), ...pair(1), ...pair(2), ...pair(3), el("more", "button")];
    const grid = render(three, { layout: "single-column", textLayout: "stacked" });
    expect(grid).toContain('data-topics="grid"');
    const found = positions(grid, ["top", "q1", "a1", "q2", "a2", "q3", "a3", "more"]);
    expect(found).not.toContain(-1);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
    expect(render(three, { layout: "single-column", cardLayout: "rows" })).toContain('data-topics="rows"');
    expect(render([1, 2, 3, 4, 5].flatMap(pair), { layout: "single-column", textLayout: "stacked" })).toContain('data-topics="rows"');
    expect(render(three, { layout: "single-column" })).not.toContain("data-topics");
    expect(render([...pair(1), el("lone", "heading")], { layout: "single-column", textLayout: "aside" })).not.toContain("data-topics");
  });

  it("lists word-only cards as rows and keeps the grid when a card has a photo or its own colour", () => {
    const cards = [el("one", "card"), el("two", "card")];
    const section = { layout: "cards-grid", cardLayout: "rows" };
    expect(render(cards, section)).toContain("data-card-rows");
    expect(render([...cards, el("three", "card", { mediaUrl: "/a.jpg" })], section)).not.toContain("data-card-rows");
    expect(render([...cards, el("three", "card", { config: { backgroundColour: "#ffffff" } })], section)).not.toContain("data-card-rows");
  });

  it("accents copy-only sections with a readable, inverted button", () => {
    const html = render(copy, { layout: "cta", sectionAccent: "primary" });
    expect(html).toContain("background-color:#0b4f6c");
    expect(html).toContain("--site-button-background:#ffffff");
    expect(html).toContain("--site-button-text:#0b4f6c");
  });

  it("ignores an accent when the section has other content or an authored background", () => {
    expect(render([...copy, el("form", "form")], { layout: "cta", sectionAccent: "text" })).not.toContain("--site-button-text:");
    expect(render(copy, { layout: "cta", sectionAccent: "text", backgroundColour: "#ffeecc" })).not.toContain("--site-button-text:");
    expect(render(copy, { layout: "cta", sectionAccent: "neon" })).not.toContain("--site-button-text:");
  });
});

describe("footer small print", () => {
  const footer = (backgroundColour: string, textColour?: string) => renderToStaticMarkup(
    <MemoryRouter><SiteFooter site={{ name: "Shop", navigation: [], blueprint: { colours, footer: { backgroundColour, textColour } } } as unknown as SiteMetadata} /></MemoryRouter>);

  it("uses the footer's text colour when the site's quiet text would disappear", () => {
    expect(footer("#10212b", "#ffffff")).toContain("--site-muted-foreground:#ffffff");
    expect(footer("#10212b")).toContain("--site-muted-foreground:#ffffff");
  });

  it("leaves readable footers unchanged", () => {
    expect(footer("#eef3f5", "#10212b")).not.toContain("--site-muted-foreground:");
  });
});
