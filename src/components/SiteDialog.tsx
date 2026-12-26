import { useLayoutEffect, useRef, type ReactNode } from "react";

interface Props {
  backgroundColour?: string;
  label: string;
  kind: "form" | "gallery";
  dismiss: () => void;
  children: ReactNode;
}

// The browser's top layer escapes section clipping while retaining theme variables.
export function SiteDialog({ backgroundColour, label, kind, dismiss, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} style={{ backgroundColor: backgroundColour }} aria-label={label} data-dialog={kind}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      {children}
    </dialog>
  );
}
