import { useEffect, useState, type ChangeEvent } from "react";
import { Check, ImagePlus, LayoutTemplate, Sparkles, Wallpaper } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_APPEARANCE, LAYOUTS, WALLPAPER_PRESETS, type Appearance, type LayoutKey } from "@shared/appearance";
import { WALLPAPER_CSS, applyAppearance, cacheAppearance, prepareWallpaper } from "@/lib/appearance";
import { trpc } from "@/lib/trpc";

/** Colors of the little layout previews: page, card, bar and accent. */
const PREVIEW: Record<LayoutKey, { page: string; card: string; bar: string; line: string; radius: number }> = {
  atual: { page: "#f5f7fb", card: "#ffffff", bar: "#ffffff", line: "#13315c", radius: 4 },
  "novo-claro": { page: "linear-gradient(135deg, #eaf4ff, #f4efff)", card: "rgba(255,255,255,.8)", bar: "rgba(255,255,255,.85)", line: "#2f7fe0", radius: 8 },
  "novo-escuro": { page: "linear-gradient(135deg, #0c121d, #17233a)", card: "#16233a", bar: "#16233a", line: "#6fc8ef", radius: 8 },
  "velho-claro": { page: "#e4e8ee", card: "#ffffff", bar: "linear-gradient(#1f4677, #0b1f3a)", line: "#1d4e9e", radius: 1 },
  "velho-escuro": { page: "#1b1d21", card: "#26292e", bar: "linear-gradient(#1f4677, #0b1f3a)", line: "#6fa6ec", radius: 1 },
};

function LayoutPreview({ layout }: { layout: LayoutKey }) {
  const colors = PREVIEW[layout];
  const card = { background: colors.card, borderRadius: colors.radius };
  return (
    <span className="layout-preview" style={{ background: colors.page }} aria-hidden="true">
      <span className="layout-preview-bar" style={{ background: colors.bar, borderRadius: layout.startsWith("novo") ? 6 : 0 }} />
      <span className="layout-preview-title" style={{ background: colors.line }} />
      <span className="layout-preview-cards"><span style={card} /><span style={card} /><span style={card} /></span>
      <span className="layout-preview-panel" style={card} />
    </span>
  );
}

/** Personalizar › Aparência: each person's layout, wallpaper and opening animation. */
export default function AppearanceSettings({ readOnly }: { readOnly: boolean }) {
  const utils = trpc.useUtils();
  const query = trpc.appearance.get.useQuery(undefined, { retry: false });
  const save = trpc.appearance.save.useMutation();
  const [current, setCurrent] = useState<Appearance>(query.data ?? DEFAULT_APPEARANCE);
  useEffect(() => { if (query.data) setCurrent(query.data); }, [query.data]);

  const change = async (next: Appearance) => {
    const previous = current;
    setCurrent(next);
    applyAppearance(next);
    if (readOnly) return;
    try {
      const saved = await save.mutateAsync(next);
      cacheAppearance(saved);
      utils.appearance.get.setData(undefined, saved);
    } catch (error) {
      setCurrent(previous);
      applyAppearance(previous);
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a aparência.");
    }
  };

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const image = await prepareWallpaper(file);
      await change({ ...current, wallpaper: { kind: "image", image } });
      toast.success("Papel de parede aplicado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível usar a imagem.");
    }
  };

  const wallpaper = current.wallpaper;
  return (
    <article className="panel team-panel appearance-panel">
      <div className="team-panel-heading"><span className="team-icon"><LayoutTemplate size={18} /></span><div><h2>Aparência</h2><p>Só para você: escolha o layout, claro ou escuro, e o papel de parede. Fica salvo na sua conta.</p></div></div>

      <h3 className="appearance-subtitle">Layout</h3>
      <div className="layout-options" role="radiogroup" aria-label="Layout">
        {LAYOUTS.map((item) => {
          const selected = current.layout === item.key;
          return (
            <button key={item.key} type="button" role="radio" aria-checked={selected} className={`layout-option ${selected ? "selected" : ""}`} disabled={readOnly} onClick={() => void change({ ...current, layout: item.key })}>
              <LayoutPreview layout={item.key} />
              <span className="layout-option-text"><strong>{item.name}</strong><small>{item.description}</small></span>
              {selected && <span className="layout-option-check"><Check size={13} /></span>}
            </button>
          );
        })}
      </div>

      <h3 className="appearance-subtitle"><Wallpaper size={15} />Papel de parede</h3>
      <div className="wallpaper-options" role="radiogroup" aria-label="Papel de parede">
        <button type="button" role="radio" aria-checked={wallpaper.kind === "none"} className={`wallpaper-option wallpaper-none ${wallpaper.kind === "none" ? "selected" : ""}`} disabled={readOnly} onClick={() => void change({ ...current, wallpaper: { kind: "none" } })}>
          <span className="wallpaper-swatch" /><span>Nenhum</span>
        </button>
        {WALLPAPER_PRESETS.map((item) => {
          const selected = wallpaper.kind === "preset" && wallpaper.preset === item.key;
          return (
            <button key={item.key} type="button" role="radio" aria-checked={selected} className={`wallpaper-option ${selected ? "selected" : ""}`} disabled={readOnly} onClick={() => void change({ ...current, wallpaper: { kind: "preset", preset: item.key } })}>
              <span className="wallpaper-swatch" style={{ background: WALLPAPER_CSS[item.key] }} /><span>{item.name}</span>
            </button>
          );
        })}
        {wallpaper.kind === "image" && (
          <button type="button" role="radio" aria-checked className="wallpaper-option selected" disabled={readOnly}>
            <span className="wallpaper-swatch" style={{ background: `center / cover url("${wallpaper.image}")` }} /><span>Sua imagem</span>
          </button>
        )}
        <label className={`wallpaper-option wallpaper-upload ${readOnly ? "disabled" : ""}`}>
          <span className="wallpaper-swatch"><ImagePlus size={18} /></span><span>{wallpaper.kind === "image" ? "Trocar imagem" : "Sua imagem"}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={readOnly} onChange={(event) => void chooseImage(event)} />
        </label>
      </div>

      <label className="appearance-toggle">
        <input type="checkbox" checked={current.intro} disabled={readOnly} onChange={(event) => void change({ ...current, intro: event.target.checked })} />
        <span><Sparkles size={14} />Animação de entrada com a logo ao abrir o app</span>
      </label>
    </article>
  );
}
