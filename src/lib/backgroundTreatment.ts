export const backgroundStyles = {
  dark: "Dark",
  light: "Light",
  gradient: "Dark gradient · behind content",
  "light-gradient": "Light gradient · behind content",
  "dark-gradient-top": "Dark gradient · top",
  "dark-gradient-middle": "Dark gradient · middle",
  "dark-gradient-bottom": "Dark gradient · bottom",
  "light-gradient-top": "Light gradient · top",
  "light-gradient-middle": "Light gradient · middle",
  "light-gradient-bottom": "Light gradient · bottom",
  none: "None · check contrast",
};

export function isBackgroundStyle(value: unknown): value is keyof typeof backgroundStyles {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(backgroundStyles, value);
}

export function imageOverlay(style: keyof typeof backgroundStyles) {
  const light = style.startsWith("light");
  const solid = light ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.8)";
  const clear = light ? "rgba(255,255,255,0)" : "rgba(0,0,0,0)";
  const behindContent = style === "gradient" || style === "light-gradient";
  const stops = behindContent
    ? `${clear} 0, ${solid} 4rem, ${solid} calc(100% - 4rem), ${clear} 100%`
    : style.endsWith("-top") ? `${solid} 0%, ${solid} 30%, ${clear} 100%`
    : style.endsWith("-bottom") ? `${clear} 0%, ${solid} 70%, ${solid} 100%`
    : style.endsWith("-middle") ? `${clear} 0%, ${solid} 35%, ${solid} 65%, ${clear} 100%`
    : null;
  return {
    behindContent,
    foreground: light ? "#111111" : "#ffffff",
    image: stops ? `linear-gradient(to bottom, ${stops})` : `linear-gradient(${solid}, ${solid})`,
  };
}
