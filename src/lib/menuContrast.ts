// Resolve opaque sRGB colours before choosing navigation states. A translucent
// header cannot guarantee contrast as different content scrolls underneath it.
function opaque(value?: string): string | undefined {
  const colour = value?.trim();
  if (!colour) return;
  if (/^#[a-f\d]{6}$/i.test(colour)) return colour;
  if (/^#[a-f\d]{3}$/i.test(colour)) {
    return "#" + [...colour.slice(1)].map(c => c + c).join("");
  }
  if (typeof document === "undefined" || typeof CSS === "undefined" || !CSS.supports("color", colour) ||
      /var\(|currentcolor|inherit|initial|unset|revert/i.test(colour)) return;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 1, 1);
  const rgba = ctx.getImageData(0, 0, 1, 1).data;
  if (rgba[3] === 255) return "#" + Array.from(rgba.slice(0, 3), c => c.toString(16).padStart(2, "0")).join("");
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function menuColours(background?: string, foreground?: string, fallback?: string) {
  const backgroundColor = opaque(background) ?? opaque(fallback) ?? "#ffffff";
  const surface = luminance(backgroundColor);
  const preferred = opaque(foreground);
  const ink = preferred ? luminance(preferred) : surface;
  const ratio = (Math.max(ink, surface) + .05) / (Math.min(ink, surface) + .05);
  const blackContrast = (surface + .05) / .05;
  const whiteContrast = 1.05 / (surface + .05);
  const color = preferred && ratio >= 4.5 ? preferred
    : blackContrast >= whiteContrast ? "#000000" : "#ffffff";
  return { backgroundColor, color };
}
