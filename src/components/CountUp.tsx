import { useEffect, useRef } from "react";
import { previewSnapshot } from "../lib/api";

export function CountUp({ label }: { label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    const match = /^(\d{1,8})([%+]?)$/.exec(label);
    if (!node || !match || previewSnapshot || !node.closest("[data-motion]") ||
        !window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / 800));
        node.textContent = progress === 1 ? label : Math.round(Number(match[1]) * (1 - (1 - progress) ** 3)) + match[2];
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(node);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); node.textContent = label; };
  }, [label]);
  return <><span className="sr-only">{label}</span><span aria-hidden="true" ref={ref}>{label}</span></>;
}
