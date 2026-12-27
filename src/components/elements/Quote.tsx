import { inlineText } from "../InlineText";
import { Star } from "lucide-react";
import type { CMSElement } from "../../lib/api";
import { cleanText, safeSrc } from "../../lib/untrusted";

const STARS = [1, 2, 3, 4, 5];

function ratingFrom(value: unknown): number | undefined {
  const parsed = typeof value === "string" ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) return undefined;
  const rating = Math.round(parsed);
  return rating >= 1 && rating <= 5 ? rating : undefined;
}

/** Testimonial / pull-quote card. Content is the quote; config holds author, role and rating. */
export function ElementQuote({ el }: { el: CMSElement }) {
  const quote = cleanText(el.content);
  if (!quote) return null;
  const author = cleanText(el.config?.author);
  const role = cleanText(el.config?.role);
  const rating = ratingFrom(el.config?.rating);
  const avatar = safeSrc(el.mediaUrl);

  return (
    <figure
      className="site-card flex h-full flex-col gap-4"
      style={{ backgroundColor: "var(--site-card)", borderColor: "var(--site-border)" }}
    >
      {rating && (
        <div
          role="img"
          aria-label={`Rated ${rating} out of 5`}
          className="flex gap-0.5"
          style={{ color: "var(--site-primary)" }}
        >
          {STARS.map((star) => (
            <Star key={star} aria-hidden="true" className="h-4 w-4" fill={star <= rating ? "currentColor" : "none"} />
          ))}
        </div>
      )}
      <blockquote className="flex-1">
        <p className="whitespace-pre-line leading-relaxed">{inlineText(el.id, "content", quote)}</p>
      </blockquote>
      {(author || role || avatar) && (
        <figcaption className="flex items-center gap-3">
          {avatar && (
            <img src={avatar} alt="" className="h-10 w-10 flex-shrink-0 rounded-full object-cover" loading="lazy" />
          )}
          <div className="min-w-0">
            {author && (
              <div className="font-semibold" style={{ fontFamily: "var(--site-heading-font)" }}>
                {inlineText(el.id, "author", author)}
              </div>
            )}
            {role && (
              <div className="text-sm" style={{ color: "var(--site-muted-foreground)" }}>
                {inlineText(el.id, "role", role)}
              </div>
            )}
          </div>
        </figcaption>
      )}
    </figure>
  );
}
