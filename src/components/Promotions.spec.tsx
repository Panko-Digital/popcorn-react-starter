import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BlockElement } from "./ContentBlock";

const sponsor = { type: "advertisement", order: 0, id: "ad", content: "One & two", config: { href: "https://sponsor.example" } };
it("renders sponsor copy as text with an isolated outbound link", () => {
  const html = renderToStaticMarkup(<BlockElement el={{ ...sponsor, content: "<script>text</script>" }} />);
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain('rel="sponsored noopener noreferrer"');
  expect(html).not.toContain("<script>");
});
it.each(["javascript:void(0)", "data:text/html,text", "//example.com", "https://user@host.example"])("refuses unsafe ad links and images %s", href => {
  expect(renderToStaticMarkup(<BlockElement el={{ ...sponsor, config: { href } }} />)).not.toContain("<a ");
  expect(renderToStaticMarkup(<BlockElement el={{ ...sponsor, mediaUrl: href }} />)).not.toContain("<img");
});
it("renders announcements and keeps promotional copy behind a button", () => {
  const el = { ...sponsor, type: "text" };
  expect(renderToStaticMarkup(<BlockElement el={{ ...el, config: { display: "announcement" } }} />)).toContain("One &amp; two");
  const popup = renderToStaticMarkup(<BlockElement el={{ ...el, config: { display: "promotion" } }} />);
  expect(popup).toContain('aria-haspopup="dialog"');
  expect(popup).not.toContain("<dialog");
});
