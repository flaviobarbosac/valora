import { DEFAULT_APPEARANCE, MAX_WALLPAPER_DATA_URL, normalizeAppearance, type Appearance, type LayoutKey, type WallpaperPreset } from "@shared/appearance";

// Each person's look (Personalizar › Aparência). It is saved in the account and
// also cached in this browser, so the right look shows before the login loads.
const CACHE_KEY = "valora.appearance";
const LOGO_KEY = "valora.introLogo";

/** CSS backgrounds of the built-in wallpapers (also used for the previews). */
export const WALLPAPER_CSS: Record<WallpaperPreset, string> = {
  aurora: "radial-gradient(at 18% 12%, #8fd8ff 0, transparent 48%), radial-gradient(at 82% 4%, #c9b8ff 0, transparent 44%), radial-gradient(at 62% 92%, #8ff0c8 0, transparent 50%), #eef4ff",
  oceano: "radial-gradient(at 80% 10%, rgba(125, 211, 252, .55) 0, transparent 45%), linear-gradient(160deg, #0ea5e9 0%, #1d4ed8 55%, #172554 100%)",
  "por-do-sol": "radial-gradient(at 20% 85%, rgba(253, 224, 71, .55) 0, transparent 45%), linear-gradient(135deg, #fb923c 0%, #f43f5e 50%, #7c3aed 100%)",
  floresta: "radial-gradient(at 75% 15%, rgba(167, 243, 208, .5) 0, transparent 45%), linear-gradient(150deg, #064e3b 0%, #059669 60%, #6ee7b7 100%)",
  grafite: "radial-gradient(at 30% 20%, rgba(148, 163, 184, .35) 0, transparent 50%), linear-gradient(145deg, #111827 0%, #374151 100%)",
  pontos: "radial-gradient(circle, rgba(19, 49, 92, .2) 1.2px, transparent 1.4px) 0 0 / 18px 18px, #f3f6fb",
  linhas: "repeating-linear-gradient(45deg, rgba(19, 49, 92, .07) 0 2px, transparent 2px 14px), #f5f7fb",
};

export function layoutParts(layout: LayoutKey) {
  const [style, mode] = layout === "atual" ? ["atual", "claro"] : layout.split("-");
  return { style, dark: mode === "escuro" };
}

export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  const { style, dark } = layoutParts(appearance.layout);
  root.dataset.layout = style;
  root.dataset.mode = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";
  const wallpaper = appearance.wallpaper;
  const css = wallpaper.kind === "preset" ? WALLPAPER_CSS[wallpaper.preset]
    : wallpaper.kind === "image" ? `center / cover no-repeat url("${wallpaper.image}")` : null;
  if (css) {
    root.dataset.wallpaper = "on";
    root.style.setProperty("--wallpaper", css);
  } else {
    delete root.dataset.wallpaper;
    root.style.removeProperty("--wallpaper");
  }
}

export function cacheAppearance(appearance: Appearance) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(appearance)); } catch { /* private window or full storage */ }
}

export function cachedAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalizeAppearance(JSON.parse(raw)) : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/** The company logo shown by the opening animation (null: the VALORA symbol). */
export function cacheIntroLogo(logo: string | null) {
  try {
    if (logo) localStorage.setItem(LOGO_KEY, logo);
    else localStorage.removeItem(LOGO_KEY);
  } catch { /* ignore */ }
}

export function cachedIntroLogo(): string | null {
  try { return localStorage.getItem(LOGO_KEY); } catch { return null; }
}

/** Resizes an uploaded wallpaper so it fits the account (WebP, at most 1920 px wide). */
export async function prepareWallpaper(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("A imagem original deve ter até 15 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Não foi possível abrir a imagem.")); image.src = url; });
    for (const [width, quality] of [[1920, 0.82], [1600, 0.75], [1280, 0.7], [1024, 0.65]] as const) {
      const scale = Math.min(1, width / image.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/webp", quality);
      if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= MAX_WALLPAPER_DATA_URL) return data;
    }
    throw new Error("A imagem ficou grande demais. Use uma foto mais simples.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
