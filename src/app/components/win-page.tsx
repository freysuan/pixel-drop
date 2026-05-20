import { useMemo } from "react";
import { PixelShape } from "./pixel-shape";

const COLORS = ["#40e8a0", "#e840e8", "#40a8e8", "#e8a840", "#f0c040", "#e84040"];

const PLAY_WIDTH = 800;
const PLAY_HEIGHT = 600;
const GROUND_Y = 520;

function PixelCloud() {
  const blocks: Array<[number, number, string]> = [
    [1, 1, "#fff"], [2, 1, "#fff"], [3, 1, "#fff"],
    [0, 2, "#fff"], [1, 2, "#fff"], [2, 2, "#fff"], [3, 2, "#fff"], [4, 2, "#fff"], [5, 2, "#fff"],
    [1, 3, "#d4dde6"], [2, 3, "#d4dde6"], [3, 3, "#d4dde6"], [4, 3, "#d4dde6"],
  ];
  const cell = 10;
  return (
    <div style={{ width: 7 * cell, height: 5 * cell, position: "relative" }}>
      {blocks.map(([x, y, c], i) => (
        <div key={i} style={{ position: "absolute", left: x * cell, top: y * cell, width: cell, height: cell, background: c }} />
      ))}
    </div>
  );
}

function Firework({ left, top, delay, color }: { left: number; top: number; delay: number; color: string }) {
  const rays = Array.from({ length: 12 }, (_, i) => (i * Math.PI * 2) / 12);
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: 0,
        height: 0,
        animation: `pd-firework 1.4s ease-out ${delay}s infinite`,
      }}
    >
      {rays.map((a, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 6,
            height: 6,
            background: color,
            left: Math.cos(a) * 40 - 3,
            top: Math.sin(a) * 40 - 3,
            boxShadow: `0 0 8px ${color}`,
          }}
        />
      ))}
    </div>
  );
}

export function WinPage({ totalCaught = 487, onPlayAgain }: { totalCaught?: number; onPlayAgain?: () => void }) {
  const confetti = useMemo(
    () =>
      Array.from({ length: 50 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        delay: Math.random() * 3,
        dur: 1.8 + Math.random() * 2,
      })),
    [],
  );

  const clouds = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        x: Math.random() * PLAY_WIDTH,
        y: 20 + Math.random() * 180,
        scale: 0.8 + Math.random() * 0.8,
        speed: 50 + Math.random() * 30,
      })),
    [],
  );

  const fireworks = useMemo(
    () => [
      { left: 120, top: 140, delay: 0, color: "#f0c040" },
      { left: 640, top: 180, delay: 0.4, color: "#e840e8" },
      { left: 380, top: 90, delay: 0.8, color: "#40e8a0" },
      { left: 700, top: 320, delay: 1.2, color: "#40a8e8" },
    ],
    [],
  );

  return (
    <div
      className="size-full flex items-center justify-center"
      style={{ fontFamily: '"Press Start 2P", monospace', background: "#0d1b2a", padding: 16 }}
    >
      <style>{`
        @keyframes pd-cloud {
          from { transform: translateX(0) scale(var(--s,1)); }
          to { transform: translateX(-${PLAY_WIDTH + 100}px) scale(var(--s,1)); }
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
          100% { transform: translateY(640px) rotate(720deg); opacity: 0; }
        }
        @keyframes pd-firework {
          0% { transform: scale(0); opacity: 1; }
          70% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        @keyframes pd-star-fly-l {
          0% { transform: translateX(-400px) rotate(-180deg); opacity: 0; }
          60% { transform: translateX(20px) rotate(20deg); opacity: 1; }
          100% { transform: translateX(0) rotate(0deg); opacity: 1; }
        }
        @keyframes pd-star-fly-r {
          0% { transform: translateX(400px) rotate(180deg); opacity: 0; }
          60% { transform: translateX(-20px) rotate(-20deg); opacity: 1; }
          100% { transform: translateX(0) rotate(0deg); opacity: 1; }
        }
        @keyframes pd-star-fly-c {
          0% { transform: translateY(-300px) scale(0.2); opacity: 0; }
          70% { transform: translateY(20px) scale(1.2); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes pd-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes pd-title-pop {
          0% { transform: scale(0); opacity: 0; }
          80% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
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
          background: "linear-gradient(180deg, #ff9a44 0%, #ffd089 50%, #ffb3c1 100%)",
          border: "4px solid #1e3a5f",
          overflow: "hidden",
        }}
      >
        {/* Clouds */}
        {clouds.map((c) => (
          <div
            key={c.id}
            style={{
              position: "absolute",
              left: c.x,
              top: c.y,
              transform: `scale(${c.scale})`,
              animation: `pd-cloud ${c.speed}s linear infinite`,
              opacity: 0.85,
            }}
          >
            <PixelCloud />
          </div>
        ))}

        {/* Ground */}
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
          {Array.from({ length: 40 }, (_, i) => (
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
            />
          ))}
        </div>

        {/* Fireworks */}
        {fireworks.map((f, i) => (
          <Firework key={i} {...f} />
        ))}

        {/* Confetti */}
        {confetti.map((p) => (
          <div
            key={p.id}
            style={{
              position: "absolute",
              top: 0,
              left: `${p.left}%`,
              width: 8,
              height: 8,
              background: p.color,
              animation: `pd-confetti ${p.dur}s linear ${p.delay}s infinite`,
              pointerEvents: "none",
            }}
          />
        ))}

        {/* Foreground content */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10,
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 56,
              animation: "pd-rainbow 2s linear infinite, pd-title-pop 0.8s ease-out",
              textShadow: "4px 4px 0 #000, 8px 8px 0 rgba(0,0,0,0.4)",
              letterSpacing: 6,
            }}
          >
            YOU WIN!
          </div>

          <div style={{ color: "#fff", fontSize: 12, marginTop: 28, textShadow: "2px 2px 0 #000" }}>
            PIXEL MASTER UNLOCKED
          </div>

          {/* Trophy/crown of CSS blocks */}
          <div
            style={{
              marginTop: 24,
              position: "relative",
              width: 96,
              height: 64,
              animation: "pd-bob 2s ease-in-out infinite",
            }}
          >
            {[
              [0, 24], [12, 24], [24, 24], [36, 24], [48, 24], [60, 24], [72, 24], [84, 24],
              [0, 12], [84, 12],
              [12, 12], [42, 12], [72, 12],
              [0, 0], [24, 0], [48, 0], [72, 0],
              [12, 36], [24, 36], [36, 36], [48, 36], [60, 36], [72, 36],
              [24, 48], [36, 48], [48, 48], [60, 48],
            ].map(([x, y], i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: x,
                  top: y,
                  width: 12,
                  height: 12,
                  background: "#f0c040",
                  boxShadow: "inset -2px -2px 0 #a07020",
                }}
              />
            ))}
            {/* gems */}
            <div style={{ position: "absolute", left: 28, top: 4, width: 4, height: 4, background: "#e84040" }} />
            <div style={{ position: "absolute", left: 52, top: 4, width: 4, height: 4, background: "#40a8e8" }} />
            <div style={{ position: "absolute", left: 76, top: 4, width: 4, height: 4, background: "#40e8a0" }} />
          </div>

          {/* Stars flying in */}
          <div style={{ display: "flex", gap: 32, marginTop: 28 }}>
            <div style={{ animation: "pd-star-fly-l 1s ease-out 0.3s both" }}>
              <PixelShape type="star" color="#f0c040" size={64} />
            </div>
            <div style={{ animation: "pd-star-fly-c 1s ease-out 0.6s both" }}>
              <PixelShape type="star" color="#f0c040" size={72} />
            </div>
            <div style={{ animation: "pd-star-fly-r 1s ease-out 0.3s both" }}>
              <PixelShape type="star" color="#f0c040" size={64} />
            </div>
          </div>

          <div style={{ marginTop: 28, color: "#f0c040", fontSize: 14, textShadow: "2px 2px 0 #000" }}>
            TOTAL CAUGHT: {totalCaught} PIXELS
          </div>

          <button
            className="pd-btn"
            style={{ marginTop: 24 }}
            onClick={() => {
              if (onPlayAgain) onPlayAgain();
              else {
                window.location.hash = "";
                window.location.reload();
              }
            }}
          >
            PLAY AGAIN
          </button>
        </div>
      </div>
    </div>
  );
}
