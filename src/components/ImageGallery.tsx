import { itemText } from "./InlineText";
import { Purchase, type Offer } from "./Purchase";
import { useCallback, useEffect, useState } from "react";
import { SiteDialog } from "./SiteDialog";

export interface GalleryImage {
  id: string;
  src: string;
  alt?: string;
  offer?: Offer;
  captionField?: string;
  caption?: string;
  /** If true, this item spans 2 columns (good for first/feature image) */
  wide?: boolean;
}

export interface GallerySettings {
  galleryBackgroundColour?: string;
  galleryLayout?: "grid" | "editorial" | "masonry";
  columns?: 2 | 3 | 4;
  mobileColumns?: 1 | 2;
  galleryGap?: "compact" | "comfortable" | "spacious";
  imageAspect?: "square" | "portrait" | "landscape" | "wide" | "natural";
  imageFit?: "cover" | "contain";
  focalX?: number;
  focalY?: number;
  showCaptions?: boolean;
  tileStyle?: "plain" | "outlined" | "shadowed";
}

interface ImageGalleryProps extends GallerySettings {
  images: GalleryImage[];
  className?: string;
}

export function gallerySettings(config: Record<string, unknown> | null = {}, defaults: GallerySettings = {}): GallerySettings {
  const settings = { ...defaults };
  if (!config) return settings;
  if (typeof config.galleryBackgroundColour === "string" && /^#[0-9a-f]{6}$/i.test(config.galleryBackgroundColour)) {
    settings.galleryBackgroundColour = config.galleryBackgroundColour;
  }
  if (config.galleryLayout === "grid" || config.galleryLayout === "editorial" || config.galleryLayout === "masonry") settings.galleryLayout = config.galleryLayout;
  if (config.columns === 2 || config.columns === 3 || config.columns === 4) settings.columns = config.columns;
  if (config.mobileColumns === 1 || config.mobileColumns === 2) settings.mobileColumns = config.mobileColumns;
  if (config.galleryGap === "compact" || config.galleryGap === "comfortable" || config.galleryGap === "spacious") settings.galleryGap = config.galleryGap;
  if (config.imageAspect === "square" || config.imageAspect === "portrait" || config.imageAspect === "landscape" || config.imageAspect === "wide" || config.imageAspect === "natural") settings.imageAspect = config.imageAspect;
  if (config.imageFit === "cover" || config.imageFit === "contain") settings.imageFit = config.imageFit;
  if (typeof config.focalX === "number" && config.focalX >= 0 && config.focalX <= 100) settings.focalX = config.focalX;
  if (typeof config.focalY === "number" && config.focalY >= 0 && config.focalY <= 100) settings.focalY = config.focalY;
  if (typeof config.showCaptions === "boolean") settings.showCaptions = config.showCaptions;
  if (config.tileStyle === "plain" || config.tileStyle === "outlined" || config.tileStyle === "shadowed") settings.tileStyle = config.tileStyle;
  return settings;
}

export function galleryImageStyle(settings: GallerySettings) {
  return {
    objectFit: settings.imageFit || "cover",
    objectPosition: `${settings.focalX ?? 50}% ${settings.focalY ?? 50}%`,
    aspectRatio: aspects[settings.imageAspect || "landscape"],
    borderRadius: "var(--site-radius)",
  };
}
const colClasses: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};
const masonryClasses: Record<number, string> = { 1: "sm:columns-1", 2: "sm:columns-2", 3: "sm:columns-2 lg:columns-3", 4: "sm:columns-2 lg:columns-4" };
const aspects = { square: "1 / 1", portrait: "3 / 4", landscape: "4 / 3", wide: "16 / 9", natural: "auto" };
const gaps = { compact: "8px", comfortable: "16px", spacious: "24px" };
export function galleryGapSize(value?: GallerySettings["galleryGap"]) { return value ? gaps[value] : "var(--site-gap)"; }

/**
 * Responsive tiled image gallery with a keyboard-navigable lightbox.
 * Editorial composition is opt-in; uniform grids never emphasise an arbitrary image.
 */
export function ImageGallery({
  images,
  galleryBackgroundColour,
  columns = 3,
  mobileColumns = 1,
  galleryLayout = "grid",
  galleryGap = "comfortable",
  imageAspect = galleryLayout === "masonry" ? "natural" : "landscape",
  imageFit = "cover",
  focalX = 50,
  focalY = 50,
  showCaptions = false,
  tileStyle = "plain",
  className = "",
}: ImageGalleryProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);


  const captionBackground = galleryBackgroundColour ? "rounded bg-black/75 px-2 py-1" : "";
  const isOpen = lightboxIdx !== null;
  const current = lightboxIdx !== null ? images[lightboxIdx] : null;

  const open = useCallback((idx: number) => setLightboxIdx(idx), []);
  const close = useCallback(() => setLightboxIdx(null), []);
  const prev = useCallback(
    () =>
      setLightboxIdx((i) =>
        i === null ? 0 : (i - 1 + images.length) % images.length,
      ),
    [images.length],
  );
  const next = useCallback(
    () => setLightboxIdx((i) => (i === null ? 0 : (i + 1) % images.length)),
    [images.length],
  );

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {

      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, prev, next]);

  if (!images.length) return null;
  const visibleColumns = Math.min(columns, images.length);
  const editorial = galleryLayout === "editorial" && images.length > 1;

  return (
    <>
      <div
        data-gallery-layout={galleryLayout}
        className={`${galleryLayout === "masonry"
          ? `${mobileColumns === 2 && images.length > 1 ? "columns-2" : "columns-1"} ${masonryClasses[visibleColumns]}`
          : `grid ${mobileColumns === 2 && images.length > 1 ? "grid-cols-2" : "grid-cols-1"} ${colClasses[visibleColumns]}`} ${images.length === 1 ? "max-w-2xl mx-auto" : ""} ${className}`}
        style={{ gap: gaps[galleryGap], ...(editorial && { gridAutoRows: "clamp(140px, 18vw, 220px)" }) }}
      >
        {images.map((img, idx) => (
          <div key={img.id} className={img.offer
            ? `flex flex-col break-inside-avoid ${editorial && idx === 0 ? "sm:col-span-2 row-span-2" : ""}`
            : "contents"}>
          <button
            onClick={() => open(idx)}
            className={`group relative block w-full overflow-hidden ${img.offer && editorial ? "flex-1 min-h-0" : ""} cursor-zoom-in ${galleryLayout === "masonry" ? "break-inside-avoid" : ""} ${
              editorial && idx === 0 ? "sm:col-span-2 row-span-2" : galleryLayout === "grid" && img.wide ? "sm:col-span-2" : ""
            }`}
            style={{
              borderRadius: "var(--site-radius, 12px)",
              border: tileStyle === "outlined" ? "1px solid var(--site-border, #e5e7eb)" : undefined,
              boxShadow: tileStyle === "shadowed" ? "var(--site-raised-shadow, 0 8px 24px #0002)" : undefined,
              backgroundColor: "var(--site-card, #fff)",
              aspectRatio: editorial ? undefined : img.wide ? "2 / 1" : aspects[imageAspect],
              marginBottom: galleryLayout === "masonry" ? gaps[galleryGap] : undefined,
            }}
            aria-label={img.alt ?? `Open image ${idx + 1}`}
          >
            <img
              src={img.src}
              alt={img.alt ?? ""}
              loading="lazy"
              className={`w-full ${imageAspect === "natural" && !editorial ? "h-auto" : "h-full"} transition-transform duration-500 group-hover:scale-105`}
              style={{ objectFit: imageFit, objectPosition: `${focalX}% ${focalY}%` }}
            />
            {/* Hover overlay */}
            <div className={`absolute inset-0 ${showCaptions && img.caption ? "bg-gradient-to-t from-black/70 via-transparent to-transparent" : "bg-black/0 group-hover:bg-black/35"} transition-colors duration-300 flex items-end p-4`}>
              {img.caption && (
                <span className={`text-white text-sm font-medium ${showCaptions ? "" : "opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0"} transition-all duration-200`}>
                  {img.captionField ? itemText(img.id, img.captionField, img.caption) : img.caption}
                </span>
              )}
            </div>
          </button>
          {img.offer && <Purchase offer={img.offer} />}
          </div>
        ))}
      </div>

      {/* Lightbox portal */}
      {isOpen &&
        current &&
        <SiteDialog backgroundColour={galleryBackgroundColour} kind="gallery" label="Image lightbox" dismiss={close}>
            {/* Close */}
            <button
              onClick={close}
              aria-label="Close lightbox"
              className="absolute top-4 right-5 text-white text-4xl leading-none bg-black/70 rounded-full w-11 h-11 border-0 cursor-pointer"
            >
              &times;
            </button>

            {/* Prev */}
            <button
              hidden={images.length < 2}
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-black/70 hover:bg-black/90 text-white border-0 cursor-pointer transition-colors"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            {/* Image */}
            <img
              key={current.id}
              src={current.src}
              alt={current.alt ?? ""}
              className={`max-w-[90vw] ${current.offer ? "max-h-[65vh]" : "max-h-[80vh]"} rounded-lg object-contain shadow-2xl`}
            />

            {/* Caption */}
            {current.caption && (
              <p className={`mt-3 text-white/85 text-sm max-w-[60ch] text-center ${captionBackground}`}>
                {current.captionField ? itemText(current.id, current.captionField, current.caption) : current.caption}
              </p>
            )}

            {current.offer && <div className={`text-white ${captionBackground}`}><Purchase key={current.id} offer={current.offer} /></div>}
            {/* Counter */}
            <p aria-live="polite" className={`mt-2 text-white/90 text-xs ${captionBackground}`}>
              {(lightboxIdx ?? 0) + 1} / {images.length}
            </p>

            {/* Next */}
            <button
              hidden={images.length < 2}
              onClick={next}
              aria-label="Next image"
              className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-black/70 hover:bg-black/90 text-white border-0 cursor-pointer transition-colors"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
        </SiteDialog>}
    </>
  );
}
