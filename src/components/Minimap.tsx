import React from 'react';
import { MinimapEntity } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: MinimapEntity[];
}

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  entities,
}) => {
  const size = 122;
  const half = size / 2;
  const radarRange = 92;
  const scale = (half - 12) / radarRange;

  const sinY = Math.sin(playerYaw);
  const cosY = Math.cos(playerYaw);

  // World North is -Z (dx=0, dz=-1): project onto radar rim for iconic SA "N" icon
  const northFwd = -cosY;
  const northRight = -sinY;
  const rimR = half - 8;
  const northX = half + northRight * rimR;
  const northY = half - northFwd * rimR;

  // Project main city avenues (x = -64, 0, 64 and z = -64, 0, 64) into rotating radar space
  const toRadar = (wx: number, wz: number) => {
    const dx = wx - playerX;
    const dz = wz - playerZ;
    const fwd = dx * sinY + dz * cosY;
    const right = -dx * cosY + dz * sinY;
    return {
      x: half + right * scale,
      y: half - fwd * scale,
    };
  };

  const roadCoords = [-64, 0, 64];

  return (
    <div
      className="relative rounded-full border-[3.5px] border-[#0b0e12] ring-2 ring-sky-200/40 bg-[#9fb2c4] overflow-hidden shadow-[0_6px_22px_rgba(0,0,0,0.65)]"
      style={{ width: size, height: size }}
      aria-label="Радар San Dybenko"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <defs>
          <clipPath id="sa-radar-clip">
            <circle cx={half} cy={half} r={half - 3} />
          </clipPath>
        </defs>

        <g clipPath="url(#sa-radar-clip)">
          {/* GTA: San Andreas Snow Mod frosty winter radar terrain tone */}
          <rect x={0} y={0} width={size} height={size} fill="#9cb1c4" />

          {/* Rotating main avenue roads just like GTA: San Andreas */}
          {roadCoords.map((coord) => {
            const nsA = toRadar(coord, -120);
            const nsB = toRadar(coord, 120);
            const ewA = toRadar(-120, coord);
            const ewB = toRadar(120, coord);
            return (
              <g key={coord}>
                <line
                  x1={nsA.x}
                  y1={nsA.y}
                  x2={nsB.x}
                  y2={nsB.y}
                  stroke="#27292b"
                  strokeWidth="7.5"
                />
                <line
                  x1={ewA.x}
                  y1={ewA.y}
                  x2={ewB.x}
                  y2={ewB.y}
                  stroke="#27292b"
                  strokeWidth="7.5"
                />
              </g>
            );
          })}

          {/* Subtle camera FOV cone */}
          <path
            d={`M ${half} ${half} L ${half - 18} ${half - 38} A 42 42 0 0 1 ${half + 18} ${half - 38} Z`}
            fill="rgba(255, 245, 200, 0.14)"
          />

          {/* Radar Blips */}
          {entities.map((ent, idx) => {
            const p = toRadar(ent.x, ent.z);
            let sx = p.x;
            let sy = p.y;

            const distFromCenter = Math.hypot(sx - half, sy - half);
            const maxR = half - 11;
            if (distFromCenter > maxR) {
              sx = half + ((sx - half) / distFromCenter) * maxR;
              sy = half + ((sy - half) / distFromCenter) * maxR;
            }

            if (ent.type === 'attack_building') {
              return (
                <g key={idx}>
                  <polygon
                    points={`${sx},${sy - 6} ${sx + 6},${sy} ${sx},${sy + 6} ${sx - 6},${sy}`}
                    fill="#dc2626"
                    stroke="#000000"
                    strokeWidth="1.4"
                  />
                  <circle cx={sx} cy={sy} r={2.1} fill="#fde047" />
                </g>
              );
            }
            if (ent.type === 'restaurant') {
              return (
                <g key={idx}>
                  <rect
                    x={sx - 5}
                    y={sy - 5}
                    width={10}
                    height={10}
                    rx={2}
                    fill="#16a34a"
                    stroke="#000000"
                    strokeWidth="1.4"
                  />
                  <circle cx={sx} cy={sy} r={2.3} fill="#f97316" />
                </g>
              );
            }
            if (ent.type === 'enemy') {
              return <circle key={idx} cx={sx} cy={sy} r={3.5} fill="#ef4444" stroke="#000000" strokeWidth="1.2" />;
            }
            if (ent.type === 'car') {
              return (
                <rect
                  key={idx}
                  x={sx - 3.2}
                  y={sy - 3.2}
                  width={6.4}
                  height={6.4}
                  fill="#fbbf24"
                  stroke="#000000"
                  strokeWidth="1.1"
                />
              );
            }
            return <circle key={idx} cx={sx} cy={sy} r={2.8} fill="#4ade80" stroke="#000000" strokeWidth="1" />;
          })}

          {/* Iconic GTA: San Andreas White/Black Outlined Player Arrow */}
          <polygon
            points={`${half},${half - 6.5} ${half - 4.8},${half + 5.2} ${half},${half + 2.2} ${half + 4.8},${half + 5.2}`}
            fill="#ffffff"
            stroke="#000000"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>

        {/* Inner metallic bezel ring */}
        <circle cx={half} cy={half} r={half - 3} fill="none" stroke="rgba(0,0,0,0.65)" strokeWidth="2.5" />

        {/* Iconic Rotating "N" North Compass Badge on Radar Rim */}
        <g transform={`translate(${northX}, ${northY})`}>
          <circle r={7} fill="#0b0e12" stroke="#e5e7eb" strokeWidth="1.2" />
          <text
            x={0}
            y={3.2}
            textAnchor="middle"
            fontSize="9"
            fontWeight="900"
            fill="#ffffff"
            fontFamily="Arial Black, sans-serif"
          >
            N
          </text>
        </g>
      </svg>
    </div>
  );
};
