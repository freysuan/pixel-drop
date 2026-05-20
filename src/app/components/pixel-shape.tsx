type ShapeType = "star" | "heart" | "diamond" | "coin" | "crystal";

const GRIDS: Record<ShapeType, string[]> = {
  heart: [
    ".XX..XX.",
    "XXXXXXXX",
    "XXXXXXXX",
    "XXXXXXXX",
    ".XXXXXX.",
    "..XXXX..",
    "...XX...",
    "........",
  ],
  star: [
    "...XX...",
    "...XX...",
    "XXXXXXXX",
    ".XXXXXX.",
    ".XXXXXX.",
    "XX.XX.XX",
    "X......X",
    "........",
  ],
  diamond: [
    "...XX...",
    "..XXXX..",
    ".XXXXXX.",
    "XXXXXXXX",
    "XXXXXXXX",
    ".XXXXXX.",
    "..XXXX..",
    "...XX...",
  ],
  coin: [
    "..XXXX..",
    ".XXXXXX.",
    "XXX..XXX",
    "XXX..XXX",
    "XXX..XXX",
    "XXX..XXX",
    ".XXXXXX.",
    "..XXXX..",
  ],
  crystal: [
    "..XXXX..",
    ".XXXXXX.",
    "XXXXXXXX",
    "XXXXXXXX",
    "XXXXXXXX",
    ".XXXXXX.",
    ".XXXXXX.",
    "..XXXX..",
  ],
};

export function PixelShape({
  type,
  color,
  size = 32,
}: {
  type: ShapeType;
  color: string;
  size?: number;
}) {
  const grid = GRIDS[type];
  const cell = size / 8;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ imageRendering: "pixelated", display: "block" }}
      shapeRendering="crispEdges"
    >
      {grid.flatMap((row, y) =>
        row.split("").map((c, x) => {
          if (c !== "X") return null;
          const isTop = y === 0 || grid[y - 1][x] !== "X";
          return (
            <g key={`${x}-${y}`}>
              <rect
                x={x * cell}
                y={y * cell}
                width={cell}
                height={cell}
                fill={color}
              />
              {isTop && (
                <rect
                  x={x * cell}
                  y={y * cell}
                  width={cell}
                  height={cell / 4}
                  fill="rgba(255,255,255,0.5)"
                />
              )}
            </g>
          );
        }),
      )}
    </svg>
  );
}

export type { ShapeType };
