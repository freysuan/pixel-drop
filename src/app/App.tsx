import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelShape, type ShapeType } from "./components/pixel-shape";
import { WinPage } from "./components/win-page";

const SHAPE_TYPES: ShapeType[] = ["star", "heart", "diamond", "coin", "crystal"];
const COLORS = ["#40e8a0", "#e840e8", "#40a8e8", "#e8a840", "#f0c040", "#e84040"];

const LEVELS = [
  { onScreen: 3, speed: 80, goal: 10 },
  { onScreen: 4, speed: 95, goal: 15 },
  { onScreen: 5, speed: 110, goal: 20 },
  { onScreen: 6, speed: 130, goal: 28 },
  { onScreen: 7, speed: 150, goal: 35 },
  { onScreen: 8, speed: 175, goal: 45 },
  { onScreen: 9, speed: 200, goal: 55 },
  { onScreen: 10, speed: 230, goal: 68 },
  { onScreen: 12, speed: 265, goal: 80 },
  { onScreen: 15, speed: 300, goal: 100 },
];

const LEVEL_DURATION = 120;
const PLAY_WIDTH = 800;
const PLAY_HEIGHT = 600;
const GROUND_Y = 520;

type Screen = "start" | "intro" | "playing" | "complete" | "failed" | "win";

interface Shape {
  id: number;
  type: ShapeType;
  color: string;
  x: number;
  y: number;
  baseX: number;
  speed: number;
  phase: number;
  spin: boolean;
  ghost: boolean;
}

interface FloatText {
  id: number;
  x: number;
  y: number;
  color: string;
  born: number;
}

interface Fragment {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  born: number;
}

interface Dust {
  id: number;
  x: number;
  born: number;
}

interface Cloud {
  id: number;
  x: number;
  y: number;
  scale: number;
  speed: number;
}

// ---------- Audio ----------
class SfxEngine {
  ctx: AudioContext | null = null;
  muted = false;
  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }
  blip(freq: number, dur: number, type: OscillatorType = "square", gain = 0.15, when = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.005);
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  slide(f1: number, f2: number, dur: number, type: OscillatorType = "square", gain = 0.15) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t0);
    osc.frequency.linearRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.005);
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  catch() {
    this.slide(220, 440, 0.08);
  }
  miss() {
    this.blip(110, 0.06, "sawtooth", 0.12);
  }
  levelUp() {
    [261.6, 329.6, 392, 523.2].forEach((f, i) => this.blip(f, 0.1, "square", 0.15, i * 0.1));
  }
  gameOver() {
    [440, 349.2, 293.6].forEach((f, i) => this.blip(f, 0.15, "square", 0.15, i * 0.15));
  }
  warn() {
    this.blip(330, 0.04, "square", 0.1);
  }
  win() {
    [261.6, 329.6, 392, 523.2, 392, 523.2, 659.2, 783.9].forEach((f, i) =>
      this.blip(f, 0.12, "square", 0.15, i * 0.12),
    );
  }
  click() {
    this.blip(880, 0.02, "square", 0.1);
  }
}

const sfx = new SfxEngine();

// ---------- Clouds (static at mount, drift in CSS) ----------
function CloudLayer({ clouds }: { clouds: Cloud[] }) {
  return (
    <>
      {clouds.map((c) => (
        <div
          key={c.id}
          className="absolute"
          style={{
            left: c.x,
            top: c.y,
            transform: `scale(${c.scale})`,
            animation: `pd-cloud ${c.speed}s linear infinite`,
          }}
        >
          <PixelCloud />
        </div>
      ))}
    </>
  );
}

function PixelCloud() {
  // chunky pixel cloud, white/grey blocks
  const blocks: Array<[number, number, string]> = [
    [1, 1, "#fff"],
    [2, 1, "#fff"],
    [3, 1, "#fff"],
    [0, 2, "#fff"],
    [1, 2, "#fff"],
    [2, 2, "#fff"],
    [3, 2, "#fff"],
    [4, 2, "#fff"],
    [5, 2, "#fff"],
    [1, 3, "#d4dde6"],
    [2, 3, "#d4dde6"],
    [3, 3, "#d4dde6"],
    [4, 3, "#d4dde6"],
  ];
  const cell = 10;
  return (
    <div style={{ width: 7 * cell, height: 5 * cell, position: "relative" }}>
      {blocks.map(([x, y, c], i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x * cell,
            top: y * cell,
            width: cell,
            height: cell,
            background: c,
          }}
        />
      ))}
    </div>
  );
}

// ---------- Ground ----------
function Ground() {
  const tiles = [];
  for (let i = 0; i < 40; i++) {
    tiles.push(
      <div
        key={i}
        style={{
          position: "absolute",
          left: i * 20,
          top: 0,
          width: 20,
          height: 8,
          background: i % 2 === 0 ? "#4caf50" : "#2d6a2d",
        }}
      />,
    );
  }
  // decorations
  const decos = useMemo(() => {
    const arr: Array<{ x: number; type: "flower" | "mushroom"; color: string }> = [];
    for (let i = 0; i < 8; i++) {
      arr.push({
        x: 40 + i * 95 + Math.floor(Math.random() * 30),
        type: Math.random() > 0.5 ? "flower" : "mushroom",
        color: ["#e84040", "#f0c040", "#e840e8", "#fff"][Math.floor(Math.random() * 4)],
      });
    }
    return arr;
  }, []);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: GROUND_Y,
        bottom: 0,
        background: "#8B5E3C",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "relative", width: "100%", height: 8 }}>{tiles}</div>
      {decos.map((d, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: d.x,
            top: -10,
            width: 6,
            height: 10,
          }}
        >
          {d.type === "flower" ? (
            <>
              <div style={{ position: "absolute", left: 2, top: 4, width: 2, height: 6, background: "#2d6a2d" }} />
              <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: 4, background: d.color }} />
              <div style={{ position: "absolute", left: 2, top: 1, width: 2, height: 2, background: "#f0c040" }} />
            </>
          ) : (
            <>
              <div style={{ position: "absolute", left: 1, top: 5, width: 4, height: 5, background: "#fff" }} />
              <div style={{ position: "absolute", left: 0, top: 0, width: 6, height: 5, background: d.color }} />
              <div style={{ position: "absolute", left: 1, top: 1, width: 1, height: 1, background: "#fff" }} />
              <div style={{ position: "absolute", left: 4, top: 2, width: 1, height: 1, background: "#fff" }} />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------- Main App ----------
export default function App() {
  const [route, setRoute] = useState<string>(typeof window !== "undefined" ? window.location.hash : "");
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  // Set favicon (pixel star) on mount
  useEffect(() => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'>
      <rect width='8' height='8' fill='#0d1b2a'/>
      <g fill='#f0c040'>
        <rect x='3' y='0' width='2' height='2'/>
        <rect x='0' y='2' width='8' height='2'/>
        <rect x='1' y='4' width='6' height='1'/>
        <rect x='0' y='5' width='2' height='1'/><rect x='3' y='5' width='2' height='1'/><rect x='6' y='5' width='2' height='1'/>
        <rect x='0' y='6' width='1' height='1'/><rect x='7' y='6' width='1' height='1'/>
      </g>
    </svg>`;
    const href = "data:image/svg+xml;base64," + btoa(svg);
    let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.type = "image/svg+xml";
    link.href = href;
  }, []);

  if (route === "#win") {
    return <WinPage totalCaught={487} onPlayAgain={() => { window.location.hash = ""; }} />;
  }

  return <Game />;
}

function Game() {
  const [muted, setMuted] = useState<boolean>(() => {
    try { return localStorage.getItem("pd-muted") === "1"; } catch { return false; }
  });
  useEffect(() => {
    sfx.muted = muted;
    try { localStorage.setItem("pd-muted", muted ? "1" : "0"); } catch { /* ignore */ }
  }, [muted]);
  const [screen, setScreen] = useState<Screen>("start");
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [totalCaught, setTotalCaught] = useState(0);
  const [timeLeft, setTimeLeft] = useState(LEVEL_DURATION);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [floats, setFloats] = useState<FloatText[]>([]);
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [dusts, setDusts] = useState<Dust[]>([]);

  const idRef = useRef(0);
  const lastTickRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const warnedAtRef = useRef<number>(-1);

  const cfg = LEVELS[level - 1];

  const clouds = useMemo<Cloud[]>(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        x: Math.random() * PLAY_WIDTH,
        y: 30 + Math.random() * 200,
        scale: 0.8 + Math.random() * 0.8,
        speed: 40 + Math.random() * 40,
      })),
    [],
  );

  const newId = () => ++idRef.current;

  const spawnShape = useCallback(
    (cfgIn: typeof LEVELS[number], lvl: number): Shape => {
      const type = SHAPE_TYPES[Math.floor(Math.random() * SHAPE_TYPES.length)];
      const baseX = 40 + Math.random() * (PLAY_WIDTH - 80);
      return {
        id: newId(),
        type,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        x: baseX,
        baseX,
        y: -40,
        speed: cfgIn.speed * (0.85 + Math.random() * 0.3),
        phase: Math.random() * Math.PI * 2,
        spin: lvl >= 4 && Math.random() < 0.4,
        ghost: lvl >= 7 && Math.random() < 0.35,
      };
    },
    [],
  );

  // start a level
  const startLevel = useCallback(
    (lvl: number) => {
      setLevel(lvl);
      setScore(0);
      setTimeLeft(LEVEL_DURATION);
      setShapes([]);
      setFloats([]);
      setFragments([]);
      setDusts([]);
      warnedAtRef.current = -1;
      setScreen("intro");
      window.setTimeout(() => {
        setScreen("playing");
        lastTickRef.current = performance.now();
      }, 2000);
    },
    [],
  );

  // game loop
  useEffect(() => {
    if (screen !== "playing") {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;

      // timer
      setTimeLeft((t) => {
        const nt = Math.max(0, t - dt);
        const flooredNew = Math.floor(nt);
        if (flooredNew <= 20 && flooredNew !== warnedAtRef.current && flooredNew > 0) {
          warnedAtRef.current = flooredNew;
          sfx.warn();
        }
        return nt;
      });

      // update shapes
      setShapes((prev) => {
        const updated: Shape[] = [];
        const grounded: Shape[] = [];
        for (const s of prev) {
          const ny = s.y + s.speed * dt;
          const wobble = Math.sin((now / 1000) * 2 + s.phase) * 15;
          const nx = s.baseX + wobble;
          if (ny >= GROUND_Y - 24) {
            grounded.push(s);
          } else {
            updated.push({ ...s, y: ny, x: nx });
          }
        }
        if (grounded.length) {
          sfx.miss();
          setDusts((d) => [
            ...d,
            ...grounded.map((g) => ({ id: newId(), x: g.x, born: now })),
          ]);
        }
        // spawn
        while (updated.length < cfg.onScreen) {
          updated.push(spawnShape(cfg, level));
        }
        return updated;
      });

      // expire floats/fragments/dusts
      setFloats((f) => f.filter((x) => now - x.born < 900));
      setFragments((f) =>
        f
          .filter((x) => now - x.born < 700)
          .map((x) => ({
            ...x,
            x: x.x + x.vx * dt,
            y: x.y + x.vy * dt,
            vy: x.vy + 600 * dt,
          })),
      );
      setDusts((d) => d.filter((x) => now - x.born < 500));

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [screen, cfg, level, spawnShape]);

  // check level end
  useEffect(() => {
    if (screen !== "playing") return;
    if (score >= cfg.goal) {
      sfx.levelUp();
      if (level >= LEVELS.length) {
        sfx.win();
        setScreen("win");
      } else {
        setScreen("complete");
      }
    } else if (timeLeft <= 0) {
      sfx.gameOver();
      setScreen("failed");
    }
  }, [score, timeLeft, screen, cfg.goal, level]);

  const catchShape = (s: Shape, e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    sfx.catch();
    const now = performance.now();
    setShapes((prev) => prev.filter((x) => x.id !== s.id));
    setScore((v) => v + 1);
    setTotalCaught((v) => v + 1);
    setFloats((f) => [...f, { id: newId(), x: s.x, y: s.y, color: s.color, born: now }]);
    const frags: Fragment[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7;
      frags.push({
        id: newId(),
        x: s.x + 16,
        y: s.y + 16,
        vx: Math.cos(a) * 120,
        vy: Math.sin(a) * 120 - 60,
        color: s.color,
        born: now,
      });
    }
    setFragments((f) => [...f, ...frags]);
  };

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(Math.floor(timeLeft % 60)).padStart(2, "0");
  const timeWarn = timeLeft <= 20;
  const progress = Math.min(1, score / cfg.goal);

  const handleStart = () => {
    sfx.click();
    sfx.ensure();
    setTotalCaught(0);
    startLevel(1);
  };

  return (
    <div
      className="size-full flex items-center justify-center"
      style={{
        fontFamily: '"Press Start 2P", monospace',
        background: "#0d1b2a",
        padding: 16,
      }}
    >
      <style>{`
        @keyframes pd-cloud {
          from { transform: translateX(0) scale(var(--s,1)); }
          to { transform: translateX(-${PLAY_WIDTH + 100}px) scale(var(--s,1)); }
        }
        @keyframes pd-float-up {
          0% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(-40px); opacity: 0; }
        }
        @keyframes pd-pulse-red {
          0%, 100% { color: #fff; }
          50% { color: #e84040; }
        }
        @keyframes pd-ghost {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
        @keyframes pd-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pd-dust {
          0% { opacity: 1; transform: scale(0.5); }
          100% { opacity: 0; transform: scale(1.8); }
        }
        @keyframes pd-banner {
          0% { transform: translateY(-100px); opacity: 0; }
          20% { transform: translateY(0); opacity: 1; }
          80% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes pd-rainbow {
          0% { color: #e84040; }
          16% { color: #e8a840; }
          33% { color: #f0c040; }
          50% { color: #40e8a0; }
          66% { color: #40a8e8; }
          83% { color: #e840e8; }
          100% { color: #e84040; }
        }
        @keyframes pd-confetti {
          0% { transform: translateY(-30px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(600px) rotate(720deg); opacity: 0; }
        }
        @keyframes pd-hover-pulse {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.5) drop-shadow(0 0 6px currentColor); }
        }
        .pd-shape:hover { animation: pd-hover-pulse 0.6s infinite; }
        .pd-btn {
          font-family: inherit;
          background: #0d1b2a;
          color: #f0c040;
          border: 3px solid #f0c040;
          padding: 14px 24px;
          font-size: 12px;
          cursor: pointer;
          letter-spacing: 1px;
        }
        .pd-btn:hover {
          box-shadow: 0 0 0 2px #f0c040, 0 0 16px #f0c040;
          background: #1e3a5f;
        }
        * { image-rendering: pixelated; }
      `}</style>

      <div
        style={{
          position: "relative",
          width: PLAY_WIDTH,
          height: PLAY_HEIGHT,
          background: "linear-gradient(180deg, #1a3a6b 0%, #4a7fc1 100%)",
          border: "4px solid #1e3a5f",
          overflow: "hidden",
          cursor: screen === "playing" ? "crosshair" : "default",
        }}
      >
        {/* Mute button */}
        <button
          onClick={(e) => { e.stopPropagation(); setMuted((m) => !m); }}
          title={muted ? "Unmute" : "Mute"}
          style={{
            position: "absolute",
            bottom: 8,
            right: 8,
            zIndex: 100,
            width: 36,
            height: 36,
            background: "#0d1b2a",
            border: "2px solid #f0c040",
            color: "#f0c040",
            fontFamily: 'inherit',
            fontSize: 14,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 0,
          }}
        >
          {muted ? (
            <svg width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges">
              <g fill="#f0c040">
                <rect x="0" y="3" width="1" height="2" />
                <rect x="1" y="2" width="1" height="4" />
                <rect x="2" y="1" width="2" height="6" />
                <rect x="5" y="2" width="1" height="1" /><rect x="7" y="2" width="1" height="1" />
                <rect x="6" y="3" width="1" height="1" />
                <rect x="5" y="4" width="1" height="1" /><rect x="7" y="4" width="1" height="1" />
                <rect x="6" y="5" width="1" height="1" />
                <rect x="5" y="6" width="1" height="1" /><rect x="7" y="6" width="1" height="1" />
              </g>
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges">
              <g fill="#f0c040">
                <rect x="0" y="3" width="1" height="2" />
                <rect x="1" y="2" width="1" height="4" />
                <rect x="2" y="1" width="2" height="6" />
                <rect x="5" y="2" width="1" height="1" /><rect x="6" y="3" width="1" height="2" /><rect x="5" y="5" width="1" height="1" />
                <rect x="7" y="1" width="1" height="1" /><rect x="7" y="6" width="1" height="1" />
              </g>
            </svg>
          )}
        </button>

        {/* Sky background - sunrise if win */}
        {screen === "win" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(180deg, #ff9a44 0%, #ffd089 50%, #ffb3c1 100%)",
            }}
          />
        )}

        <CloudLayer clouds={clouds} />
        <Ground />

        {/* Shapes */}
        {(screen === "playing" || screen === "start") &&
          shapes.map((s) => (
            <div
              key={s.id}
              className="pd-shape"
              onMouseDown={(e) => screen === "playing" && catchShape(s, e)}
              onTouchStart={(e) => screen === "playing" && catchShape(s, e)}
              style={{
                position: "absolute",
                left: s.x - 16,
                top: s.y,
                width: 32,
                height: 32,
                color: s.color,
                filter: "drop-shadow(2px 2px 0 rgba(0,0,0,0.4))",
                animation: [
                  s.spin ? "pd-spin 2s linear infinite" : "",
                  s.ghost ? "pd-ghost 0.8s ease-in-out infinite" : "",
                ]
                  .filter(Boolean)
                  .join(", "),
                pointerEvents: screen === "playing" ? "auto" : "none",
              }}
            >
              <PixelShape type={s.type} color={s.color} size={32} />
            </div>
          ))}

        {/* Float texts */}
        {floats.map((f) => (
          <div
            key={f.id}
            style={{
              position: "absolute",
              left: f.x,
              top: f.y,
              color: f.color,
              fontSize: 10,
              animation: "pd-float-up 0.9s linear forwards",
              pointerEvents: "none",
              textShadow: "1px 1px 0 #000",
            }}
          >
            +1
          </div>
        ))}

        {/* Fragments */}
        {fragments.map((f) => (
          <div
            key={f.id}
            style={{
              position: "absolute",
              left: f.x,
              top: f.y,
              width: 4,
              height: 4,
              background: f.color,
              opacity: Math.max(0, 1 - (performance.now() - f.born) / 700),
              pointerEvents: "none",
            }}
          />
        ))}

        {/* Dusts */}
        {dusts.map((d) => (
          <div
            key={d.id}
            style={{
              position: "absolute",
              left: d.x - 10,
              top: GROUND_Y - 14,
              width: 20,
              height: 12,
              background: "radial-gradient(circle, #d8c8a8 30%, transparent 70%)",
              animation: "pd-dust 0.5s ease-out forwards",
              pointerEvents: "none",
            }}
          />
        ))}

        {/* HUD */}
        {(screen === "playing" || screen === "intro") && (
          <>
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 48,
                background: "#0d1b2a",
                borderBottom: "3px solid #1e3a5f",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 16px",
                fontSize: 10,
                color: "#fff",
                zIndex: 10,
              }}
            >
              <div style={{ color: "#f0c040" }}>LEVEL: {level}</div>
              <div>
                CAUGHT: <span style={{ color: "#f0c040" }}>{score}</span> / {cfg.goal}
              </div>
              <div
                style={{
                  animation: timeWarn ? "pd-pulse-red 0.5s infinite" : "none",
                  color: timeWarn ? "#e84040" : "#fff",
                }}
              >
                TIME: {mm}:{ss}
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                top: 48,
                left: 0,
                width: `${progress * 100}%`,
                height: 6,
                background: "#40e8a0",
                transition: "width 0.2s linear",
                zIndex: 10,
              }}
            />
          </>
        )}

        {/* Intro banner */}
        {screen === "intro" && (
          <div
            style={{
              position: "absolute",
              top: 140,
              left: 0,
              right: 0,
              textAlign: "center",
              animation: "pd-banner 2s forwards",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#0d1b2a",
                border: "4px solid #f0c040",
                padding: "20px 40px",
                color: "#f0c040",
                fontSize: 20,
              }}
            >
              LEVEL {level}
            </div>
            <div style={{ marginTop: 20, color: "#fff", fontSize: 10 }}>
              GOAL: Catch {cfg.goal} pixels
            </div>
            <div style={{ marginTop: 8, color: "#fff", fontSize: 10 }}>TIME: 2:00</div>
          </div>
        )}

        {/* Start screen */}
        {screen === "start" && (
          <Overlay>
            <div
              style={{
                color: "#f0c040",
                fontSize: 36,
                textShadow: "4px 4px 0 #000, 8px 8px 0 #1e3a5f",
                letterSpacing: 2,
              }}
            >
              PIXEL DROP
            </div>
            <div style={{ color: "#fff", fontSize: 12, marginTop: 24 }}>
              Catch the falling pixels!
            </div>
            <button
              className="pd-btn"
              style={{ marginTop: 40 }}
              onClick={handleStart}
              onTouchStart={handleStart}
            >
              START GAME
            </button>
            <div style={{ color: "#a8c8e8", fontSize: 8, marginTop: 28, lineHeight: 1.8 }}>
              CLICK shapes to catch them
              <br />
              Reach the GOAL to advance
            </div>
          </Overlay>
        )}

        {/* Level complete */}
        {screen === "complete" && (
          <Overlay>
            <div
              style={{
                background: "#0d1b2a",
                border: "4px solid #40e8a0",
                padding: "20px 36px",
                color: "#40e8a0",
                fontSize: 18,
              }}
            >
              LEVEL COMPLETE!
            </div>
            <div style={{ marginTop: 24, color: "#fff", fontSize: 10, lineHeight: 2 }}>
              CAUGHT: <span style={{ color: "#f0c040" }}>{score}</span>
              <br />
              TIME LEFT: <span style={{ color: "#f0c040" }}>
                {mm}:{ss}
              </span>
            </div>
            <button
              className="pd-btn"
              style={{ marginTop: 32 }}
              onClick={() => {
                sfx.click();
                startLevel(level + 1);
              }}
            >
              NEXT LEVEL →
            </button>
            <Confetti />
          </Overlay>
        )}

        {/* Level failed */}
        {screen === "failed" && (
          <Overlay>
            <div
              style={{
                background: "#0d1b2a",
                border: "4px solid #e84040",
                padding: "20px 36px",
                color: "#e84040",
                fontSize: 18,
              }}
            >
              TIME'S UP!
            </div>
            <div style={{ marginTop: 24, color: "#fff", fontSize: 10, lineHeight: 2 }}>
              CAUGHT: <span style={{ color: "#f0c040" }}>{score}</span> / {cfg.goal}
            </div>
            <button
              className="pd-btn"
              style={{ marginTop: 32 }}
              onClick={() => {
                sfx.click();
                startLevel(level);
              }}
            >
              TRY AGAIN
            </button>
          </Overlay>
        )}

        {/* Win screen */}
        {screen === "win" && (
          <Overlay>
            <div
              style={{
                fontSize: 48,
                animation: "pd-rainbow 2s linear infinite",
                textShadow: "4px 4px 0 #000",
                letterSpacing: 4,
              }}
            >
              YOU WIN!
            </div>
            <div style={{ color: "#fff", fontSize: 12, marginTop: 24 }}>
              PIXEL MASTER UNLOCKED
            </div>
            <div style={{ display: "flex", gap: 20, marginTop: 24 }}>
              <PixelShape type="star" color="#f0c040" size={56} />
              <PixelShape type="crystal" color="#e840e8" size={56} />
              <PixelShape type="star" color="#f0c040" size={56} />
            </div>
            <div style={{ marginTop: 24, color: "#f0c040", fontSize: 12 }}>
              TOTAL CAUGHT: {totalCaught} PIXELS
            </div>
            <button
              className="pd-btn"
              style={{ marginTop: 28 }}
              onClick={() => {
                sfx.click();
                setTotalCaught(0);
                startLevel(1);
              }}
            >
              PLAY AGAIN
            </button>
            <Confetti dense />
          </Overlay>
        )}
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(13, 27, 42, 0.7)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 20,
        textAlign: "center",
      }}
    >
      {children}
    </div>
  );
}

function Confetti({ dense = false }: { dense?: boolean }) {
  const pieces = useMemo(() => {
    const n = dense ? 40 : 20;
    return Array.from({ length: n }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      delay: Math.random() * (dense ? 3 : 0.8),
      dur: 1.5 + Math.random() * 1.5,
    }));
  }, [dense]);
  return (
    <>
      {pieces.map((p) => (
        <div
          key={p.id}
          style={{
            position: "absolute",
            top: 0,
            left: `${p.left}%`,
            width: 8,
            height: 8,
            background: p.color,
            animation: `pd-confetti ${p.dur}s linear ${p.delay}s ${dense ? "infinite" : "forwards"}`,
            pointerEvents: "none",
          }}
        />
      ))}
    </>
  );
}
