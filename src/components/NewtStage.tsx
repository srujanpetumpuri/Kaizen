"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { preload } from "react-dom";

/* Newt animation + parallax background (moved out of page.tsx, unchanged logic).
   Needs in /public: Newt/NewtIdle.webp, NewtRunning2.webp, NewtColapses.webp
   and Background/first|second|third|last.webp (WebP: about a tenth the size of the PNGs) */

type SheetConfig = {
  src: string;
  columns: number;
  rows: number;
  frames: number; // read left→right, top→bottom
  fps: number;
  loop: boolean; // false = play once, hold the last frame
  ratio: number; // width / height of one frame; used until the sheet has loaded, so the first paint is right
};

const RUNNING: SheetConfig = {
  src: "/Newt/NewtRunning2.webp",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 10,
  loop: true,
  ratio: 0.75,
};
const IDLE: SheetConfig = {
  src: "/Newt/NewtIdle.webp",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 6,
  loop: true,
  ratio: 0.75,
};
const COLLAPSE: SheetConfig = {
  src: "/Newt/NewtColapses.webp",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 8,
  loop: false,
  ratio: 0.75,
};
/** Spider that chases Newt while he runs: public/spider/run2.webp, 6 columns × 2 rows. */
const SPIDER: SheetConfig = {
  src: "/spider/run2.webp",
  columns: 6,
  rows: 2,
  frames: 12,
  fps: 12,
  loop: true,
  ratio: 1,
};

/** back → front. speed = px per second while running. ratio = image width / height (known up
 *  front so the layers are in the first HTML instead of appearing after the JavaScript has run;
 *  if you swap the art for a different shape the real size still takes over once it loads). */
const LAYERS = [
  { src: "/Background/last.webp", speed: 8, ratio: 2172 / 724 },
  { src: "/Background/third.webp", speed: 24, ratio: 3256 / 768 },
  { src: "/Background/second.webp", speed: 60, ratio: 3256 / 768 },
  { src: "/Background/first.webp", speed: 140, ratio: 3256 / 768 },
];

const STAGE_HEIGHT = 340; // px, keep in sync with .nt-stage in newt.css
const SPRITE_HEIGHT = 120; // px, Newt on screen
const SPIDER_HEIGHT = 140; // px, spider on screen: tweak to taste
const SPIDER_FLIP = false; // set true if the spider art faces left (it should face right, toward Newt)

export type NewtMode = "idle" | "running" | "collapse";

function ParallaxLayer({
  src,
  speed,
  ratio,
  running,
  z,
}: {
  src: string;
  speed: number;
  ratio: number;
  running: boolean;
  z: number;
}) {
  const [tile, setTile] = useState<number>(ratio * STAGE_HEIGHT);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setTile((img.naturalWidth / img.naturalHeight) * STAGE_HEIGHT);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const el = useRef<HTMLDivElement>(null);
  const offset = useRef(0);

  useEffect(() => {
    if (!tile || !running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      offset.current = (offset.current + speed * dt) % tile;
      if (el.current)
        el.current.style.backgroundPosition = `${-offset.current}px 0`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tile, running, speed]);

  return (
    <div
      ref={el}
      className="nt-layer"
      aria-hidden="true"
      style={{
        zIndex: z,
        backgroundImage: `url(${src})`,
        backgroundSize: `${tile}px 100%`,
      }}
    />
  );
}

function Sprite({
  sheet,
  label,
  height = SPRITE_HEIGHT,
  flip = false,
}: {
  sheet: SheetConfig;
  label: string;
  height?: number;
  flip?: boolean;
}) {
  const [frame, setFrame] = useState(0);
  const [aspect, setAspect] = useState<number>(sheet.ratio);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setAspect(
        img.naturalWidth / sheet.columns / (img.naturalHeight / sheet.rows),
      );
    };
    img.onerror = () => !cancelled && setMissing(true);
    img.src = sheet.src;
    return () => {
      cancelled = true;
    };
  }, [sheet.src, sheet.columns, sheet.rows]);

  useEffect(() => {
    const frameMs = 1000 / sheet.fps;
    let raf = 0;
    let start: number | null = null;
    let shown = 0;
    const tick = (now: number) => {
      if (start === null) start = now;
      const n = Math.floor((now - start) / frameMs);
      const next = sheet.loop
        ? n % sheet.frames
        : Math.min(n, sheet.frames - 1);
      if (next !== shown) {
        shown = next;
        setFrame(next);
      }
      if (sheet.loop || n < sheet.frames - 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sheet.fps, sheet.frames, sheet.loop]);

  if (missing) {
    return (
      <div className="nt-missing" style={{ height }}>
        Add {sheet.src} to the public folder
      </div>
    );
  }

  const col = frame % sheet.columns;
  const row = Math.floor(frame / sheet.columns);
  const x = sheet.columns > 1 ? (col / (sheet.columns - 1)) * 100 : 0;
  const y = sheet.rows > 1 ? (row / (sheet.rows - 1)) * 100 : 0;

  return (
    <div
      role="img"
      aria-label={label}
      style={{
        height,
        width: height * aspect,
        backgroundImage: `url(${sheet.src})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
        backgroundPosition: `${x}% ${y}%`,
        imageRendering: "pixelated",
        transform: flip ? "scaleX(-1)" : undefined,
      }}
    />
  );
}

export function NewtStage({
  mode,
  overlay,
  topBar,
}: {
  mode: NewtMode;
  overlay?: ReactNode;
  topBar?: ReactNode;
}) {
  const [spiderReady, setSpiderReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSpiderReady(true), mode === "running" ? 0 : 3000);
    return () => clearTimeout(t);
  }, [mode]);
  // ask for the artwork as soon as the HTML arrives, not after the JavaScript has run
  for (const l of LAYERS) preload(l.src, { as: "image", fetchPriority: "high" });
  preload(IDLE.src, { as: "image" });
  const sheet = { running: RUNNING, collapse: COLLAPSE, idle: IDLE }[mode];
  const label = {
    running: "Newt running",
    collapse: "Newt collapsed",
    idle: "Newt idle",
  }[mode];
  return (
    <div className="nt-stage">
      {LAYERS.map((l, i) => (
        <ParallaxLayer
          key={l.src}
          src={l.src}
          speed={l.speed}
          ratio={l.ratio}
          running={mode === "running"}
          z={i + 1}
        />
      ))}
      {topBar && <div className="nt-topbar">{topBar}</div>}
      {overlay && <div className="nt-hud">{overlay}</div>}
      {/* spider: slides in from the left when Newt starts running, retreats when he stops */}
      <div
        className="nt-chaser"
        data-active={mode === "running" || undefined}
        aria-hidden="true"
      >
        {/* its picture is only fetched once the first screen is done, or Newt starts running */}
        {spiderReady && (
          <Sprite
            sheet={SPIDER}
            label="Spider chasing Newt"
            height={SPIDER_HEIGHT}
            flip={SPIDER_FLIP}
          />
        )}
      </div>
      <div className="nt-actor">
        {/* key restarts the animation whenever the sheet changes */}
        <Sprite key={mode} sheet={sheet} label={label} />
      </div>
    </div>
  );
}
