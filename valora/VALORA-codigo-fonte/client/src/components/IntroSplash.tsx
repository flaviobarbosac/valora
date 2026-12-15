import { useEffect, useRef, useState } from "react";
import { cachedAppearance, cachedIntroLogo } from "@/lib/appearance";
import { cutOutLogo } from "@/lib/logoBackground";

const VALORA_SYMBOL = "/assets/valora-symbol-final.png";
const MIN_LOADING_MS = 1500;
const MAX_WAIT_MS = 5000;
/** Where the logo lands: the brand in the top bar, or the one on the login screen. */
const TARGETS = [".mobile-brand .company-brand img", ".mobile-brand .valora-mark", ".login-brand-panel .valora-mark", ".login-mobile-brand .valora-mark", ".valora-mark"];

function findTarget() {
  for (const selector of TARGETS) {
    for (const element of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
      if (element.closest(".intro-splash")) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.top >= 0) return rect;
    }
  }
  return null;
}

/** Only once per page load, not on every screen change. */
let shown = false;

/**
 * Opening animation: the logo spins in a loading ring while a side bar fills up,
 * then it grows and flies to the corner where the app shows it.
 */
export default function IntroSplash() {
  const [active] = useState(() => !shown && cachedAppearance().intro && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [phase, setPhase] = useState<"loading" | "grow" | "flying" | "done">(active ? "loading" : "done");
  const [progress, setProgress] = useState(0.08);
  const logoRef = useRef<HTMLDivElement>(null);
  const [logo, setLogo] = useState<{ src: string; dark: boolean } | null>(null);

  useEffect(() => {
    if (!active) return;
    const companyLogo = cachedIntroLogo();
    // The VALORA symbol is already transparent and made for the dark screen.
    if (!companyLogo) { setLogo({ src: VALORA_SYMBOL, dark: false }); return; }
    let cancelled = false;
    void cutOutLogo(companyLogo).then((result) => { if (!cancelled) setLogo(result); });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    shown = true;
    const started = performance.now();
    let frame = 0;
    let timer = 0;
    const tick = () => {
      const elapsed = performance.now() - started;
      // The bar runs toward 90% while the app loads and completes when it is ready.
      setProgress(Math.min(0.9, 0.08 + (elapsed / MIN_LOADING_MS) * 0.82));
      if ((elapsed >= MIN_LOADING_MS && findTarget()) || elapsed >= MAX_WAIT_MS) {
        setProgress(1);
        timer = window.setTimeout(() => setPhase("grow"), 260);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [active]);

  useEffect(() => {
    const element = logoRef.current;
    if (!element) return;
    if (phase === "grow") {
      element.style.transition = "transform .38s cubic-bezier(.2,.9,.3,1.25)";
      element.style.transform = "scale(1.35)";
      const timer = window.setTimeout(() => setPhase("flying"), 420);
      return () => window.clearTimeout(timer);
    }
    if (phase === "flying") {
      const from = element.getBoundingClientRect();
      const to = findTarget() ?? new DOMRect(20, 16, 40, 26);
      // "from" already includes the 1.35 growth; measure against the unscaled box.
      const baseWidth = from.width / 1.35;
      const scale = Math.min(to.width / baseWidth, to.height / (from.height / 1.35));
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      element.style.transition = "transform .75s cubic-bezier(.65,0,.25,1)";
      element.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      const timer = window.setTimeout(() => setPhase("done"), 1150);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  if (phase === "done") return null;
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={`intro-splash ${phase === "flying" ? "flying leaving" : phase === "grow" ? "flying" : ""} ${logo?.dark ? "light" : ""}`} role="status" aria-label="Abrindo o VALORA">
      <div className="intro-bar"><span style={{ height: `${progress * 100}%` }} /></div>
      <div className="intro-stage">
        <svg className="intro-ring" viewBox="0 0 168 168" aria-hidden="true">
          <defs>
            <linearGradient id="intro-ring-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6fc8ef" />
              <stop offset="1" stopColor="#2f7fe0" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle cx="84" cy="84" r={radius} className="intro-ring-track" strokeWidth="3" />
          <circle cx="84" cy="84" r={radius} stroke="url(#intro-ring-gradient)" strokeWidth="4" strokeDasharray={`${circumference * 0.38} ${circumference}`} />
        </svg>
        <div className="intro-logo" ref={logoRef}>{logo && <img src={logo.src} alt="" />}</div>
      </div>
      <div className="intro-caption">CARREGANDO</div>
    </div>
  );
}
