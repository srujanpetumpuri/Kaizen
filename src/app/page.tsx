"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ════════════════════════════════════════════════════════════════
   NEWT TIMER  —  drop in src/app/page.tsx
   Start  → timer counts up, Newt runs, parallax scrolls
   Pause  → timer stops, Newt collapses, parallax freezes
   Reset  → back to idle
   Needs in /public: NewtIdle.png, NewtRunning2.png, NewtColapses.png,
                     FirstLayer.png, SecondLayer.png, thirdLayer.png, fourthLayer.png
   ════════════════════════════════════════════════════════════════ */

/* ── CONFIG ─────────────────────────────────────────────────── */

type SheetConfig = {
  src: string;
  columns: number;
  rows: number;
  frames: number; // read left→right, top→bottom
  fps: number;
  loop: boolean; // false = play once, hold the last frame
};

const RUNNING: SheetConfig = {
  src: "/Newt/NewtRunning2.png",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 10,
  loop: true,
};
const IDLE: SheetConfig = {
  src: "/Newt/NewtIdle.png",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 6,
  loop: true,
};
const COLLAPSE: SheetConfig = {
  src: "/Newt/NewtColapses.png",
  columns: 4,
  rows: 2,
  frames: 8,
  fps: 8,
  loop: false,
};

/** Parallax layers, back → front. speed = px per second while running.
 *  fourthLayer is the farthest, FirstLayer the closest to the camera. */
const LAYERS = [
  { src: "/Background/last.png", speed: 8 },
  { src: "/Background/third.png", speed: 24 },
  { src: "/Background/second.png", speed: 60 },
  { src: "/Background/first.png", speed: 140 },
];

const STAGE_HEIGHT = 340; // px
const SPRITE_HEIGHT = 120; // px, Newt on screen
const GROUND_OFFSET = 24; // px, lift Newt so his feet sit on the ground art

/* ── Parallax layer ─────────────────────────────────────────── */

function ParallaxLayer({
  src,
  speed,
  running,
  z,
}: {
  src: string;
  speed: number;
  running: boolean;
  z: number;
}) {
  const [tile, setTile] = useState<number | null>(null); // tile width in px at stage height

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

  // Scroll is driven by JS so it never depends on CSS animation support
  // or the OS "reduce motion" setting. Offset is kept across pauses.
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
      if (el.current) {
        el.current.style.backgroundPosition = `${-offset.current}px 0`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tile, running, speed]);

  if (!tile) return null;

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

/* ── Sprite ─────────────────────────────────────────────────── */

function Sprite({ sheet, label }: { sheet: SheetConfig; label: string }) {
  const [frame, setFrame] = useState(0);
  const [aspect, setAspect] = useState<number | null>(null);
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
      if (sheet.loop || n < sheet.frames - 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sheet.fps, sheet.frames, sheet.loop]);

  if (missing) {
    return (
      <div className="nt-missing" style={{ height: SPRITE_HEIGHT }}>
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
        height: SPRITE_HEIGHT,
        width: aspect ? SPRITE_HEIGHT * aspect : SPRITE_HEIGHT,
        backgroundImage: `url(${sheet.src})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
        backgroundPosition: `${x}% ${y}%`,
        imageRendering: "pixelated",
        visibility: aspect ? "visible" : "hidden",
      }}
    />
  );
}

/* ── Timer ──────────────────────────────────────────────────── */

function useStopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const base = useRef(0);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!running) return;
    startedAt.current = performance.now();
    let raf = 0;
    const tick = () => {
      setElapsed(base.current + (performance.now() - startedAt.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      base.current += performance.now() - startedAt.current;
    };
  }, [running]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const reset = useCallback(() => {
    base.current = 0;
    setElapsed(0);
    setRunning(false);
  }, []);

  return { elapsed, running, start, pause, reset };
}

function format(ms: number) {
  const total = Math.floor(ms / 10);
  const cs = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { main: `${pad(m)}:${pad(s)}`, cs: pad(cs) };
}

/* ── Page ───────────────────────────────────────────────────── */

const CSS = `
:root{--ink:#14161f;--panel:#1d2233;--line:#e9e2d0;--text:#f3efe2;--gold:#f6c453}
html,body{margin:0;background:var(--ink)}
.nt-page{min-height:100svh;display:grid;place-items:center;padding:16px;box-sizing:border-box;
  background:
    repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 2px,transparent 2px 4px),
    var(--ink);
  font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--text)}
.nt-card{width:100%;max-width:1000px;display:flex;flex-direction:column;gap:20px}

/* stage */
.nt-stage{position:relative;height:${STAGE_HEIGHT}px;overflow:hidden;background:var(--panel);
  border:4px solid var(--line);box-shadow:6px 6px 0 #000;isolation:isolate}
.nt-layer{position:absolute;inset:0;background-repeat:repeat-x;image-rendering:pixelated}
.nt-actor{position:absolute;left:0;right:0;bottom:${GROUND_OFFSET}px;z-index:10;
  display:flex;justify-content:center;pointer-events:none}

/* panel under the stage, same frame language */
.nt-panel{background:var(--panel);border:4px solid var(--line);box-shadow:6px 6px 0 #000;
  padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:16px}
.nt-clock{font-size:64px;font-weight:700;letter-spacing:.02em;line-height:1;
  font-variant-numeric:tabular-nums}
.nt-clock small{font-size:28px;opacity:.65;margin-left:4px}
.nt-state{font-size:14px;opacity:.8}
.nt-controls{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}
.nt-btn{font:inherit;font-size:14px;padding:12px 22px;color:var(--text);background:var(--ink);
  border:3px solid var(--line);box-shadow:4px 4px 0 #000;cursor:pointer}
.nt-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:5px 5px 0 #000}
.nt-btn:active:not(:disabled){transform:translate(3px,3px);box-shadow:1px 1px 0 #000}
.nt-btn[data-primary]{background:var(--gold);color:var(--ink);border-color:var(--gold)}
.nt-btn:disabled{opacity:.4;cursor:not-allowed}
.nt-btn:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
.nt-missing{display:grid;place-items:center;padding:16px;border:2px dashed var(--gold);
  color:var(--gold);font-size:12px;text-align:center}
@media (prefers-reduced-motion:reduce){.nt-btn{transition:none}}
@media (max-width:480px){.nt-clock{font-size:48px}.nt-clock small{font-size:22px}}
`;

export default function Page() {
  const { elapsed, running, start, pause, reset } = useStopwatch();
  const t = format(elapsed);

  // idle before the first start, running while counting, collapsed when paused
  const mode = running ? "running" : elapsed > 0 ? "collapse" : "idle";
  const sheet = { running: RUNNING, collapse: COLLAPSE, idle: IDLE }[mode];
  const label = {
    running: "Newt running",
    collapse: "Newt collapsed",
    idle: "Newt idle",
  }[mode];

  return (
    <main className="nt-page">
      <style>{CSS}</style>

      <div className="nt-card">
        <div className="nt-stage">
          {LAYERS.map((l, i) => (
            <ParallaxLayer
              key={l.src}
              src={l.src}
              speed={l.speed}
              running={running}
              z={i + 1}
            />
          ))}
          <div className="nt-actor">
            {/* key restarts the animation whenever the sheet changes */}
            <Sprite key={mode} sheet={sheet} label={label} />
          </div>
        </div>

        <div className="nt-panel">
          <div className="nt-clock" role="timer" aria-live="off">
            {t.main}
            <small>.{t.cs}</small>
          </div>
          <div className="nt-state" aria-live="polite">
            {running
              ? "Newt is running"
              : elapsed > 0
                ? "Paused"
                : "Ready when you are"}
          </div>

          <div className="nt-controls">
            {running ? (
              <button
                type="button"
                className="nt-btn"
                data-primary
                onClick={pause}
              >
                Pause
              </button>
            ) : (
              <button
                type="button"
                className="nt-btn"
                data-primary
                onClick={start}
              >
                {elapsed > 0 ? "Resume" : "Start"}
              </button>
            )}
            <button
              type="button"
              className="nt-btn"
              onClick={reset}
              disabled={elapsed === 0 && !running}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
