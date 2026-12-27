import { itemText } from "./InlineText";
import { Purchase, type Offer } from "./Purchase";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { galleryImageStyle, galleryGapSize, type GallerySettings } from "./ImageGallery";

export interface CarouselItem {
  id: string;
  titleField?: string;
  offer?: Offer;
  title: string;
  description?: string;
  imageUrl?: string;
  alt?: string;
  caption?: string;
  link?: string;
}

interface CarouselProps {
  items: CarouselItem[];
  /** Number of slides visible at once on desktop (default 3) */
  slidesPerView?: number;
  className?: string;
  imageSettings?: GallerySettings;
}

/**
 * Horizontal drag-and-scroll carousel with prev/next navigation.
 * Backed by Embla Carousel — works with any content type.
 */
export function Carousel({
  items,
  slidesPerView = 3,
  className = "",
  imageSettings = {},
}: CarouselProps) {
  const trackStyle: CSSProperties & { "--slides-per-view": number; "--mobile-columns": number; "--site-gap"?: string } = {
    gap: "var(--site-gap)", "--slides-per-view": slidesPerView, "--mobile-columns": imageSettings.mobileColumns || 1,
    ...(imageSettings.galleryGap && { "--site-gap": galleryGapSize(imageSettings.galleryGap) }),
  };
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: false,
    slidesToScroll: 1,
  });

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    onSelect();
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  if (!items.length) return null;

  return (
    <div className={`relative ${className}`} data-gallery-display="carousel">
      {/* Prev button */}
      <button
        onClick={() => emblaApi?.scrollPrev()}
        disabled={!canScrollPrev}
        aria-label="Previous"
        style={{ backgroundColor: "var(--site-card)", color: "var(--site-text)", borderColor: "var(--site-border)" }}
        className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 disabled:opacity-30 hover:bg-gray-50 transition-colors"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      {/* Track */}
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex" style={trackStyle}>
          {items.map((item) => (
            <div
              key={item.id}
              className="site-carousel-slide flex-none"
            >
              <div className="site-card overflow-hidden h-full flex flex-col" style={{
                padding: 0,
                border: imageSettings.tileStyle === "plain" || imageSettings.tileStyle === "shadowed" ? "none" : undefined,
                boxShadow: imageSettings.tileStyle === "shadowed" ? "var(--site-raised-shadow)" : imageSettings.tileStyle === "plain" || imageSettings.tileStyle === "outlined" ? "none" : undefined,
              }}>
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.alt ?? item.title}
                    className="w-full"
                    style={galleryImageStyle(imageSettings)}
                  />
                )}
                {(item.title || item.description || item.caption || item.link || item.offer) && <div className="flex flex-col flex-1" style={{ padding: "var(--site-card-padding)" }}>
                  {item.title && (
                  <h3 className="font-semibold text-lg mb-2 leading-snug">
                    {item.titleField ? itemText(item.id, item.titleField, item.title) : item.title}
                  </h3>
                  )}
                  {item.description && (
                    <p className="text-sm flex-1" style={{ color: "var(--site-muted-foreground)" }}>
                      {item.titleField ? itemText(item.id, "content", item.description) : item.description}
                    </p>
                  )}
                  {item.caption && (
                    <p className="mt-2 text-xs uppercase tracking-wider text-gray-400">
                      {item.caption}
                    </p>
                  )}
                  {item.offer && <Purchase offer={item.offer} />}
                  {item.link && (
                    <a
                      href={item.link}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
                      style={{ color: "var(--site-primary)" }}
                    >
                      View details
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </a>
                  )}
                </div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Next button */}
      <button
        onClick={() => emblaApi?.scrollNext()}
        disabled={!canScrollNext}
        aria-label="Next"
        style={{ backgroundColor: "var(--site-card)", color: "var(--site-text)", borderColor: "var(--site-border)" }}
        className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 disabled:opacity-30 hover:bg-gray-50 transition-colors"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </div>
  );
}
