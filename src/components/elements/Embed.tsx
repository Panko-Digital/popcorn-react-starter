import type { CMSElement } from "../../lib/api";
import { resolveEmbed, type EmbedAspect } from "../../lib/embeds";
import { anchorProps, cleanText, safeLink } from "../../lib/untrusted";

const FRAME_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-presentation";

const ASPECT_CLASSES: Record<EmbedAspect, string> = {
  "16:9": "aspect-video",
  "4:3": "aspect-[4/3]",
  "1:1": "aspect-square",
  // Booking widgets and forms need height rather than a ratio
  tall: "min-h-[640px]",
};

const VIDEO_PROVIDERS = new Set(["youtube", "vimeo", "loom", "wistia"]);

/**
 * Third-party embed. The URL is re-validated against the provider allowlist on
 * every render; anything that fails is shown as a plain link (https only) or
 * not at all, never as a frame.
 */
export function ElementEmbed({ el }: { el: CMSElement }) {
  const title = cleanText(el.config?.title);
  const embed = resolveEmbed(el.content, {
    provider: cleanText(el.config?.provider),
    aspect: cleanText(el.config?.aspect),
  });

  if (!embed) {
    const link = typeof el.content === "string" && /^https:\/\//i.test(el.content.trim()) ? safeLink(el.content) : undefined;
    if (link?.kind !== "https") return null;
    return (
      <a
        {...anchorProps(link)}
        className="underline underline-offset-2 hover:opacity-80"
        style={{ color: "var(--site-image-foreground, var(--site-primary))" }}
      >
        {title ?? new URL(link.href).hostname}
      </a>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-lg ${ASPECT_CLASSES[embed.aspect]}`}>
      <iframe
        src={embed.src}
        title={title ?? "Embedded content"}
        loading="lazy"
        sandbox={FRAME_SANDBOX}
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen={VIDEO_PROVIDERS.has(embed.provider)}
        className="absolute inset-0 h-full w-full border-0"
      />
    </div>
  );
}
