import type { CMSElement } from "../../lib/api";
import { cleanText, safeSrc } from "../../lib/untrusted";

/** Centred, wrapping row of partner / client logos built from `image` elements. Logos are decorative and never link anywhere. */
export function LogoStrip({ logos }: { logos: CMSElement[] }) {
  const items = logos.flatMap((logo) => {
    const src = safeSrc(logo.mediaUrl);
    return src ? [{ id: logo.id, src, alt: cleanText(logo.caption) ?? cleanText(logo.content) ?? "" }] : [];
  });
  if (items.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6 md:gap-x-14">
      {items.map(({ id, src, alt }) => (
        <li key={id} className="flex items-center">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="h-10 w-auto max-w-[12rem] object-contain opacity-70 md:h-12"
          />
        </li>
      ))}
    </ul>
  );
}
