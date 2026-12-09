/**
 * Mockup entry: mounts the site's real hero art (src/components/home/photonic-chip-art.tsx), recoloured at build
 * time by build.ts, and exposes it to plain page JS as window.HeroArt. The power split is the site's own
 * heroPowerSplit (src/lib/hero-optics.ts), so the mockup runs the same P± = ½(1 ± sin Δφ) code as the site.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import PhotonicChipArt, { HERO_BRANCH_VISUALS, type HeroBranchKey, type HeroHover } from "../../../../src/components/home/photonic-chip-art";
import { heroPowerSplit, wavelengthBand, type HeroBeamTheme, type HeroPowerSplit } from "../../../../src/lib/hero-optics";

export interface HeroState {
  hovered: HeroHover;
  wavelength: number;
  phaseDeg: number;
  pulseBurst: number;
}

export interface HeroCallbacks {
  onHover: (h: HeroHover) => void;
  onBranchClick: (b: HeroBranchKey) => void;
  onChipClick: () => void;
}

const PHOSPHOR: HeroBeamTheme = { core: "#effff3", glow: "#7dff9b", deep: "#1f8a45", name: "" };

/** Approximate sRGB of a visible wavelength (380–780 nm), as [r, g, b] in 0–255. */
function visibleRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm <= 780) {
    r = 1;
  }
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1;
  const c = (v: number) => Math.round(255 * Math.pow(Math.max(0, v * f), 0.8));
  return [c(r), c(g), c(b)];
}

const hex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/**
 * Beam colours: the true colour for visible light (≤ 700 nm); beyond it the beam is invisible, so it is drawn as the
 * instrument's phosphor trace, as an IR viewer or detector display would show it.
 */
function beamTheme(nm: number): HeroBeamTheme {
  const name = `${nm} nm · ${wavelengthBand(nm)}`;
  if (nm > 700) return { ...PHOSPHOR, name };
  const rgb = visibleRgb(nm);
  return {
    core: hex(rgb.map((v) => v + (255 - v) * 0.78)),
    glow: hex(rgb),
    deep: hex(rgb.map((v) => v * 0.45)),
    name,
  };
}

let root: Root | null = null;
let callbacks: HeroCallbacks | null = null;

function mount(el: HTMLElement, cb: HeroCallbacks) {
  root = createRoot(el);
  callbacks = cb;
}

function update(state: HeroState): HeroPowerSplit {
  const split = heroPowerSplit((state.phaseDeg * Math.PI) / 180);
  if (root && callbacks) {
    root.render(
      createElement(PhotonicChipArt, {
        hovered: state.hovered,
        beam: beamTheme(state.wavelength),
        split,
        pulseBurst: state.pulseBurst,
        onHover: callbacks.onHover,
        onBranchClick: callbacks.onBranchClick,
        onChipClick: callbacks.onChipClick,
      }),
    );
  }
  return split;
}

declare global {
  interface Window {
    HeroArt: {
      mount: typeof mount;
      update: typeof update;
      beamTheme: typeof beamTheme;
      visuals: typeof HERO_BRANCH_VISUALS;
    };
  }
}

window.HeroArt = { mount, update, beamTheme, visuals: HERO_BRANCH_VISUALS };
