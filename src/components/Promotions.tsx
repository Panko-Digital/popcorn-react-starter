import { inlineText } from "./InlineText";
import { useEffect, useRef, useState } from "react";
import { previewSnapshot, type CMSElement } from "../lib/api";
import { cleanText, safeLink } from "../lib/untrusted";
import { SiteDialog } from "./SiteDialog";

function destination(raw: unknown) {
  if (typeof raw !== "string" || !/^https:\/\//i.test(raw) || raw.length > 4096 ||
      /[\s<>"'\\\x00-\x1f]/.test(raw)) return;
  try {
    const url = new URL(raw);
    if (!url.username && !url.password && !url.port) return url.href;
  } catch { return; }
}

export function Advertisement({ el }: { el: CMSElement }) {
  const href = destination(el.config?.href);
  const image = destination(el.mediaUrl);
  const text = cleanText(el.content);
  if (!href || !text || (el.mediaUrl && !image)) return previewSnapshot
    ? <p role="alert">Choose an HTTPS sponsor destination, text and optional HTTPS image.</p> : null;
  return <aside className="site-ad" aria-label="Advertisement">
    <small>Advertisement</small>
    <a href={href} target="_blank" rel="sponsored noopener noreferrer">
      {image && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      <strong>{inlineText(el.id, "content", text)}</strong>
      {cleanText(el.caption) && <span>{inlineText(el.id, "caption", cleanText(el.caption))}</span>}
    </a>
  </aside>;
}

export function usePromotion(id: string, config?: CMSElement["config"]) {
  const [open, setOpen] = useState(false);
  const interacted = useRef(false);
  const { display, delay, frequency } = config || {};
  useEffect(() => {
    if (previewSnapshot || display !== "promotion" || frequency === "never") return;
    const key = "popcorn:promotion:" + location.pathname + ":" + id;
    const timer = window.setTimeout(() => {
      if (interacted.current || document.hidden || document.querySelector("dialog[open], input:focus, textarea:focus, select:focus, [contenteditable]:focus")) return;
      try {
        const storage = frequency === "day" ? localStorage : sessionStorage;
        const last = Number(storage.getItem(key));
        if (last && (frequency !== "day" || Date.now() - last < 86400000)) return;
        storage.setItem(key, String(Date.now()));
        setOpen(true);
      } catch { /* Storage blocked: leave the manual trigger available. */ }
    }, Math.min(300, Math.max(1, Number(delay) || 10)) * 1000);
    return () => clearTimeout(timer);
  }, [id, display, delay, frequency]);
  return [open, (value: boolean) => { interacted.current = true; setOpen(value); }] as const;
}

export function Promotion({ el }: { el: CMSElement }) {
  const [open, setOpen] = usePromotion(el.id, el.config);
  const [dismissed, dismiss] = useState(false);
  const link = safeLink(el.config?.href);
  const text = cleanText(el.content);
  if (!text || dismissed) return null;
  const body = inlineText(el.id, "content", text);
  const copy = link ? <a className="underline underline-offset-4" href={link.href}>{body}</a> : body;
  if (el.config?.display === "announcement") return <aside className="site-announcement">
    <span>{copy}</span>
    <button type="button" aria-label="Dismiss announcement" onClick={() => dismiss(true)}>×</button>
  </aside>;
  const label = cleanText(el.config?.triggerLabel) || "View offer";
  return <>
    <button type="button" className="site-button border border-current px-5 py-3" aria-haspopup="dialog" onClick={() => setOpen(true)}>{inlineText(el.id, "triggerLabel", label)}</button>
    {open && <SiteDialog kind="form" label={label} dismiss={() => setOpen(false)}>
      <div className="site-form-panel site-promo">
        <button type="button" aria-label="Close" className="block ml-auto w-11 h-11 text-2xl" onClick={() => setOpen(false)}>×</button>
        <p>{copy}</p>
      </div>
    </SiteDialog>}
  </>;
}
