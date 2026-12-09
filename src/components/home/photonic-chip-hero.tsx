"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import { heroPowerSplit, wavelengthToColor } from "../../lib/hero-optics";
import type { HeroBranch, HeroBranchId } from "../../lib/home-categories";
import PhotonicChipArt, { HERO_BRANCH_VISUALS } from "./photonic-chip-art";
import type { HeroHover } from "./photonic-chip-art";

interface PhotonicChipHeroProps {
  branches: HeroBranch[];
}

const SPEEDS = [0.5, 1, 2];
const CYCLE_MS = 2600;

/** Percent with one decimal, for the readouts. */
function pct(fraction: number): string {
  return (Math.round(fraction * 1000) / 10).toFixed(1);
}

/** Δφ for the segment readout: DSEG7 has a hyphen-minus, not U+2212. */
function segDeg(deg: number): string {
  return deg > 0 ? `+${deg}°` : deg < 0 ? `-${-deg}°` : "0°";
}

/** A seven-segment window: unlit 8s behind the lit digits; the text is for screen readers. */
function Seg({ value, ghost, label, className = "" }: { value: string; ghost: string; label: string; className?: string }) {
  return (
    <span className={`seg ${className}`}>
      <span className="seg-ghost" aria-hidden="true">
        {ghost}
      </span>
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * The home page's chip: the Mach–Zehnder art as the rack's main scope, the source and splitter as a control module,
 * and the highlighted branch in a module below it. On phones the art is cropped to the chip and its bays, the
 * controls fit one module and the branch card is one status line, so the category rack starts on the first screen.
 */
export default function PhotonicChipHero({ branches }: PhotonicChipHeroProps) {
  const router = useRouter();
  const ids = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Touch and pen input get no hover: the first tap on a branch highlights it ("arms" it), the second opens it.
  const pointerType = useRef("mouse");
  const userClicked = useRef(false);

  const [hovered, setHoveredState] = useState<HeroHover>(null);
  const [armed, setArmed] = useState<HeroBranchId | null>(null);
  const [wavelength, setWavelength] = useState(1550);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [pulseBurst, setPulseBurst] = useState(0);

  const beam = useMemo(() => wavelengthToColor(wavelength), [wavelength]);
  const split = useMemo(() => heroPowerSplit((phaseDeg * Math.PI) / 180), [phaseDeg]);
  const byId = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  useEffect(() => {
    const track = (e: PointerEvent) => {
      pointerType.current = e.pointerType;
    };
    window.addEventListener("pointerdown", track, { capture: true, passive: true });
    window.addEventListener("pointermove", track, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", track, { capture: true });
      window.removeEventListener("pointermove", track, { capture: true });
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    };
  }, []);

  // Touch screens: cycle the highlight through the branches while the art is on screen, until the first click in the hero.
  useEffect(() => {
    const art = artRef.current;
    if (!art || !window.matchMedia("(hover: none)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let onScreen = false;
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
    }, { threshold: 0.5 });
    observer.observe(art);
    let step = -1;
    const timer = setInterval(() => {
      if (!onScreen || userClicked.current || document.hidden) return;
      step = (step + 1) % branches.length;
      const next = branches[step];
      if (next) setHoveredState(next.id);
    }, CYCLE_MS);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [branches]);

  // A short delay on leave lets the pointer cross from the art onto a legend without the highlight flickering.
  const setHover = useCallback((next: HeroHover) => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    if (next === null) {
      leaveTimer.current = setTimeout(() => setHoveredState(null), 160);
    } else {
      setHoveredState(next);
    }
  }, []);

  // Browsers emulate mouseenter/mouseleave on a tap; only a real mouse may hover.
  const setMouseHover = useCallback(
    (next: HeroHover) => {
      if (pointerType.current === "mouse") setHover(next);
    },
    [setHover],
  );

  const goTo = useCallback(
    (id: HeroBranchId) => {
      const branch = byId.get(id);
      if (!branch) return;
      if (pointerType.current === "mouse" || armed === id) {
        router.push(branch.href);
        return;
      }
      setArmed(id);
      setHover(id);
    },
    [armed, byId, router, setHover],
  );

  const stepPhase = useCallback(() => {
    setPulseBurst((n) => n + 1);
    setPhaseDeg((p) => (p === 0 ? 35 : p === 35 ? -35 : 0));
  }, []);

  // Parallax and spotlight write CSS variables directly: no React state, so the ~1000 SVG nodes are not re-rendered.
  const handleMouseMove = useCallback((e: ReactMouseEvent<HTMLElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    el.style.setProperty("--hero-px", ((nx - 0.5) * -10).toFixed(2));
    el.style.setProperty("--hero-py", ((ny - 0.5) * -7).toFixed(2));
    el.style.setProperty("--hero-sx", `${(nx * 100).toFixed(1)}%`);
    el.style.setProperty("--hero-sy", `${(ny * 100).toFixed(1)}%`);
  }, []);

  const hoveredBranch = hovered && hovered !== "chip" ? byId.get(hovered) : undefined;
  const hoveredVisual = hoveredBranch ? HERO_BRANCH_VISUALS[hoveredBranch.id] : undefined;
  const wavelengthId = `${ids}-wavelength`;
  const phaseId = `${ids}-phase`;

  return (
    <section aria-label="Photonic chip: a Mach–Zehnder splitter" className="grid gap-1.5 lg:grid-cols-[minmax(0,9fr)_minmax(0,3fr)]">
      {/* The scope: the chip art behind glass, its bays named by the legends below it. */}
      <div className="mod flex flex-col max-sm:px-3 max-sm:pb-4 max-sm:pt-3">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="eng font-mono text-[13px] font-bold tracking-[0.02em] text-legend">
            Mach–Zehnder splitter on a chip
          </h2>
          <p className="leg hidden text-legend-3 md:block">point at a bay to read it, click to open · click the chip to step Δφ</p>
        </div>
        <div className="bezel">
          <div
            ref={stageRef}
            onMouseMove={handleMouseMove}
            onClickCapture={() => {
              userClicked.current = true;
            }}
            className="hero-stage relative select-none overflow-hidden rounded shadow-[inset_0_0_0_1px_#000]"
            style={{ "--hero-speed": speed } as CSSProperties}
          >
            <div ref={artRef} className="hero-crop relative md:aspect-video">
              <div className="hero-crop-art h-full w-full md:absolute md:inset-0">
                <PhotonicChipArt
                  hovered={hovered}
                  beam={beam}
                  split={split}
                  pulseBurst={pulseBurst}
                  onHover={setMouseHover}
                  onBranchClick={goTo}
                  onChipClick={stepPhase}
                />
              </div>
            </div>
          </div>
        </div>

        <ul className="mt-2 grid grid-cols-3 gap-1 md:mt-2.5 md:gap-1.5" aria-label="Branches of the chip">
          {branches.map((branch) => {
            const visual = HERO_BRANCH_VISUALS[branch.id];
            const active = hovered === branch.id;
            return (
              <li key={branch.id}>
                <Link
                  href={branch.href}
                  onMouseEnter={() => setMouseHover(branch.id)}
                  onMouseLeave={() => setMouseHover(null)}
                  onFocus={() => setHover(branch.id)}
                  onBlur={() => setHover(null)}
                  className={`grid min-h-11 items-center gap-x-2.5 rounded-[3px] border px-2 py-1.5 font-mono no-underline shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] md:grid-cols-[auto_minmax(0,1fr)_auto] md:px-3 ${
                    active ? "border-[#2c5a37] bg-[#18261b]" : "border-seam bg-[#211f1c]"
                  }`}
                >
                  <span className={`text-xs md:text-[13px] ${active ? "text-phosphor" : "text-legend-3"}`}>{visual.index}</span>
                  <span className="text-xs font-bold leading-tight text-legend [overflow-wrap:anywhere] md:text-[13.5px]">
                    {branch.title}
                    <small className="hidden text-xs font-normal lowercase text-legend-3 md:block">
                      {visual.subtitle.split(" · ")[0]}
                    </small>
                  </span>
                  <span className={`hidden text-[12.5px] tabular-nums md:block ${active ? "text-phosphor" : "text-legend-2"}`}>
                    {pct(split[branch.id])}%
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Phones: the highlighted branch in one line, in place of the branch module. */}
        <p className="mt-1.5 min-h-[1.5em] font-mono text-xs text-legend-2 md:hidden" aria-live="polite">
          {hoveredBranch && hoveredVisual ? (
            <>
              <b className="font-medium text-phosphor">
                {hoveredVisual.index} {hoveredBranch.title}
              </b>{" "}
              · {armed === hoveredBranch.id ? "tap again to open" : `${hoveredBranch.count} calculators · ${hoveredVisual.formula}`}
            </>
          ) : hovered === "chip" ? (
            <>
              <b className="font-medium text-phosphor">Mach–Zehnder splitter</b> · Δφ steps through 0°, +35°, −35°
            </>
          ) : (
            "tap a bay twice to open it · tap the chip: Δφ"
          )}
        </p>
      </div>

      <div className="grid gap-1.5 md:grid-cols-2 lg:flex lg:flex-col">
        {/* Source and splitter: the hero's controls as a rack module. */}
        <section aria-labelledby={`${ids}-ctl`} className="mod max-sm:p-3">
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 md:mb-2.5">
            <h2 id={`${ids}-ctl`} className="eng font-mono text-[13px] font-bold tracking-[0.02em] text-legend">
              Source and splitter
            </h2>
            <span className="font-mono text-xs text-legend-3">{beam.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3.5 md:grid-cols-1">
            <div className="groove grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 pt-2 md:pt-2.5">
              <label htmlFor={wavelengthId} className="font-mono text-[13px] font-bold md:text-sm">
                λ <i className="hidden font-normal text-legend-2 md:inline">wavelength</i>
              </label>
              <Seg value={String(wavelength)} ghost="8888" label={`${wavelength} nm`} className="justify-self-end text-base md:text-xl" />
              <input
                id={wavelengthId}
                type="range"
                min={405}
                max={1550}
                step={5}
                value={wavelength}
                aria-valuetext={beam.name}
                onChange={(e) => setWavelength(Number(e.target.value))}
                className="fader col-span-2 max-md:h-9"
              />
            </div>
            <div className="groove grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 pt-2 md:pt-2.5">
              <label htmlFor={phaseId} className="font-mono text-[13px] font-bold md:text-sm">
                Δφ <i className="hidden font-normal text-legend-2 md:inline">arm phase</i>
              </label>
              <Seg value={segDeg(phaseDeg)} ghost="-88°" label={`${phaseDeg} degrees`} className="justify-self-end text-base md:text-xl" />
              <input
                id={phaseId}
                type="range"
                min={-90}
                max={90}
                step={5}
                value={phaseDeg}
                aria-valuetext={`${phaseDeg} degrees`}
                onChange={(e) => setPhaseDeg(Number(e.target.value))}
                className="fader col-span-2 max-md:h-9"
              />
            </div>
          </div>

          <dl className="groove mt-1 grid grid-cols-3 gap-1.5 pt-2 md:mt-2.5 md:gap-2 md:pt-3" aria-label="Power split, percent of input">
            {(["spectral", "imaging", "interference"] as const).map((id, i) => (
              <div key={id} className="grid min-w-0 gap-1">
                <dt className={`font-mono text-xs ${hovered === id ? "text-phosphor" : "text-legend-2"}`}>
                  {HERO_BRANCH_VISUALS[id].index} {["upper", "middle", "lower"][i]}
                </dt>
                <dd className="m-0">
                  <Seg value={pct(split[id])} ghost="88.8" label={`${pct(split[id])} %`} className="w-full text-[15px] md:text-[17px]" />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 font-mono text-[11px] leading-tight text-legend-2 md:mt-2.5 md:text-[12.5px] md:leading-normal">
            <b className="font-medium text-legend">P± = ½(1 ± sin Δφ)</b> · quadrature-biased MZI, 50/50 taps · % of input
          </p>
          <div className="mt-3 hidden flex-nowrap items-center gap-2 md:flex">
            <button type="button" onClick={stepPhase} className="key" aria-label="Step Δφ through 0°, +35° and −35°">
              step Δφ
            </button>
            <span className="ml-auto flex items-center gap-1" role="group" aria-label="Pulse speed">
              <span className="leg mr-1">pulse</span>
              {SPEEDS.map((s) => (
                <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)} className="key px-2">
                  {s === 0.5 ? "½" : s}×
                </button>
              ))}
            </span>
          </div>
        </section>

        {/* The highlighted branch: its equation and three calculators (the site's former hover card). */}
        <section aria-label="Highlighted branch" aria-live="polite" className="mod hidden flex-1 flex-col md:flex">
          {hoveredBranch && hoveredVisual ? (
            <>
              <p className="flex items-baseline justify-between gap-2.5">
                <span className="leg">branch {hoveredVisual.index}</span>
                <span className="leg text-legend-3">{hoveredBranch.count} calculators</span>
              </p>
              <h3 className="eng mt-1 font-mono text-base font-bold leading-snug">
                <Link href={hoveredBranch.href} className="hover:underline hover:underline-offset-[3px]">
                  {hoveredBranch.title}
                </Link>
              </h3>
              <div className="vfd mt-2 flex flex-wrap justify-between gap-x-2.5 gap-y-0.5 px-2.5 py-2 font-mono text-xs text-legend-2">
                <span>{hoveredVisual.formulaLabel}</span>
                <code className="text-[12.5px] text-phosphor">{hoveredVisual.formula}</code>
              </div>
              <ul className="mt-1 divide-y divide-black/35">
                {hoveredBranch.calculators.map((calc) => (
                  <li key={calc.href}>
                    <Link href={calc.href} className="jack min-h-[34px] py-0.5">
                      {calc.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="leg">branch —</p>
              <p className="mt-1 text-[13px] leading-relaxed text-legend-2">
                The chip splits one beam three ways. Point at a bay, or at its legend under the screen, to read it here:
                01 grating spectrometer, 02 lens train and detector, 03 Fabry–Pérot etalon.
              </p>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
