import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, MAX_WALLPAPER_DATA_URL, appearanceSchema, normalizeAppearance } from "@shared/appearance";

describe("appearance", () => {
  it("falls back to the current layout when nothing is saved or the value is broken", () => {
    expect(normalizeAppearance({})).toEqual(DEFAULT_APPEARANCE);
    expect(normalizeAppearance({ layout: "rosa" })).toEqual(DEFAULT_APPEARANCE);
    expect(normalizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
  });

  it("keeps a valid layout, preset and intro choice", () => {
    const value = { layout: "velho-escuro", wallpaper: { kind: "preset", preset: "oceano" }, intro: false };
    expect(normalizeAppearance(value)).toEqual(value);
  });

  it("accepts only image data URLs within the size limit as wallpaper", () => {
    const image = (body: string) => ({ layout: "novo-claro", wallpaper: { kind: "image", image: body } });
    expect(appearanceSchema.safeParse(image("data:image/webp;base64,AAAA")).success).toBe(true);
    expect(appearanceSchema.safeParse(image("https://example.com/foto.jpg")).success).toBe(false);
    expect(appearanceSchema.safeParse(image("data:image/svg+xml;base64,AAAA")).success).toBe(false);
    expect(appearanceSchema.safeParse(image("data:image/png;base64," + "A".repeat(MAX_WALLPAPER_DATA_URL))).success).toBe(false);
  });
});
