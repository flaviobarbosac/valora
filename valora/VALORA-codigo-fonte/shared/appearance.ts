import { z } from "zod";

/** Each person's own look of the app (Personalizar › Aparência). */
export const LAYOUTS = [
  { key: "atual", name: "Atual", description: "O visual de sempre do VALORA." },
  { key: "novo-claro", name: "Novo claro", description: "Cantos arredondados, vidro e menu flutuante." },
  { key: "novo-escuro", name: "Novo escuro", description: "O visual novo, com fundo escuro." },
  { key: "velho-claro", name: "Clássico claro", description: "Retas, bordas firmes e cores sóbrias." },
  { key: "velho-escuro", name: "Clássico escuro", description: "O visual clássico, com fundo escuro." },
] as const;
export type LayoutKey = (typeof LAYOUTS)[number]["key"];

export const WALLPAPER_PRESETS = [
  { key: "aurora", name: "Aurora" },
  { key: "oceano", name: "Oceano" },
  { key: "por-do-sol", name: "Pôr do sol" },
  { key: "floresta", name: "Floresta" },
  { key: "grafite", name: "Grafite" },
  { key: "pontos", name: "Pontilhado" },
  { key: "linhas", name: "Linhas" },
] as const;
export type WallpaperPreset = (typeof WALLPAPER_PRESETS)[number]["key"];

/** Uploaded wallpapers are resized in the browser; this keeps the request under the 1 MB body limit. */
export const MAX_WALLPAPER_DATA_URL = 750_000;

export const appearanceSchema = z.object({
  layout: z.enum(LAYOUTS.map((item) => item.key) as [LayoutKey, ...LayoutKey[]]).default("atual"),
  wallpaper: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("none") }),
    z.object({ kind: z.literal("preset"), preset: z.enum(WALLPAPER_PRESETS.map((item) => item.key) as [WallpaperPreset, ...WallpaperPreset[]]) }),
    z.object({ kind: z.literal("image"), image: z.string().max(MAX_WALLPAPER_DATA_URL).regex(/^data:image\/(webp|jpeg|png);base64,/) }),
  ]).default({ kind: "none" }),
  /** Logo animation when the app opens. */
  intro: z.boolean().default(true),
});
export type Appearance = z.infer<typeof appearanceSchema>;

export const DEFAULT_APPEARANCE: Appearance = { layout: "atual", wallpaper: { kind: "none" }, intro: true };

export function normalizeAppearance(value: unknown): Appearance {
  const parsed = appearanceSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_APPEARANCE;
}
