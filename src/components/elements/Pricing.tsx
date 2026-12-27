import { inlineText } from "../InlineText";
import { Check } from "lucide-react";
import type { CMSElement } from "../../lib/api";
import { anchorProps, cleanText, safeLink } from "../../lib/untrusted";

const MAX_FEATURES = 12;

function featuresFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const features: string[] = [];
  for (const item of value) {
    const text = typeof item === "string" ? cleanText(item) : undefined;
    if (text) features.push(text);
    if (features.length === MAX_FEATURES) break;
  }
  return features;
}

/** Pricing tier card. Content is the plan name; config holds price, period, features and the CTA. */
export function ElementPricing({ el }: { el: CMSElement }) {
  const name = cleanText(el.content);
  const price = cleanText(el.config?.price);
  if (!name && !price) return null;
  const period = cleanText(el.config?.period);
  const description = cleanText(el.config?.description);
  const badge = cleanText(el.config?.badge);
  const features = featuresFrom(el.config?.features);
  const ctaLabel = cleanText(el.config?.ctaLabel);
  const link = safeLink(el.config?.href);
  const highlighted = el.config?.highlighted === true;

  const ctaClassName = `inline-flex w-full items-center justify-center rounded-md px-6 py-3 font-medium transition-opacity ${
    highlighted ? "text-white hover:opacity-90" : "border"
  }`;
  const ctaStyle = highlighted
    ? { backgroundColor: "var(--site-primary)", color: "#fff", borderRadius: "var(--site-button-radius)" }
    : { borderColor: "var(--site-border)", color: "var(--site-text)", borderRadius: "var(--site-button-radius)" };

  return (
    <article
      className="site-card flex h-full flex-col gap-4"
      data-highlighted={highlighted ? "true" : undefined}
      style={{
        backgroundColor: "var(--site-card)",
        borderColor: highlighted ? "var(--site-primary)" : "var(--site-border)",
        // Inline so it outranks the `.site-card` shadow, which a Tailwind ring utility would lose to
        ...(highlighted ? { boxShadow: "0 0 0 1px var(--site-primary), var(--site-raised-shadow)" } : {}),
      }}
    >
      {badge && (
        <span
          className="self-start rounded-full px-3 py-1 text-xs font-medium text-white"
          style={{ backgroundColor: "var(--site-primary)" }}
        >
          {inlineText(el.id, "badge", badge)}
        </span>
      )}
      {name && (
        <h3 className="text-lg font-semibold" style={{ fontFamily: "var(--site-heading-font)" }}>
          {inlineText(el.id, "content", name)}
        </h3>
      )}
      {price && (
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-4xl font-semibold" style={{ fontFamily: "var(--site-heading-font)" }}>
            {price}
          </span>
          {period && (
            <span className="text-sm" style={{ color: "var(--site-muted-foreground)" }}>
              {inlineText(el.id, "period", period)}
            </span>
          )}
        </p>
      )}
      {description && (
        <p className="whitespace-pre-line text-sm" style={{ color: "var(--site-muted-foreground)" }}>
          {description}
        </p>
      )}
      {features.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {features.map((feature, index) => (
            <li key={index} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "var(--site-primary)" }} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      )}
      {ctaLabel && (
        <div className="mt-auto pt-2">
          {link ? (
            <a {...anchorProps(link)} className={`${ctaClassName} cursor-pointer`} style={ctaStyle}>
              {inlineText(el.id, "ctaLabel", ctaLabel)}
            </a>
          ) : (
            <span className={ctaClassName} style={ctaStyle}>
              {inlineText(el.id, "ctaLabel", ctaLabel)}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
