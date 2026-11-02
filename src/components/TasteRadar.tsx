import React from 'react';
import { FlavorVector } from '../types/dining';
import { getRadarCoordinates, pointsToSvgPath } from '../utils/flavorMath';

interface TasteRadarProps {
  userVector: FlavorVector;
  comparisonVector?: FlavorVector;
  comparisonLabel?: string;
  size?: number;
  interactive?: boolean;
}

export const AXIS_META: Array<{ key: keyof FlavorVector; label: string; sub: string }> = [
  { key: 'umami', label: 'Umami', sub: 'Savory & Dashi' },
  { key: 'spicy', label: 'Spice', sub: 'Heat & Pepper' },
  { key: 'sweetAcid', label: 'Acid & Sweet', sub: 'Ferment & Citrus' },
  { key: 'bitterHerbal', label: 'Botanical', sub: 'Amaro & Char' },
  { key: 'richness', label: 'Richness', sub: 'Butter & Fat' },
];

export const TasteRadar: React.FC<TasteRadarProps> = ({
  userVector,
  comparisonVector,
  comparisonLabel = 'Venue Profile',
  size = 320,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.38;

  // Concentric guideline rings
  const ringLevels = [0.25, 0.5, 0.75, 1.0];

  // Base grid points for rings
  const ringPolygons = ringLevels.map((lvl) => {
    const dummyVector: FlavorVector = {
      umami: lvl * 100,
      spicy: lvl * 100,
      sweetAcid: lvl * 100,
      bitterHerbal: lvl * 100,
      richness: lvl * 100,
    };
    return pointsToSvgPath(getRadarCoordinates(dummyVector, cx, cy, radius));
  });

  const userPoints = getRadarCoordinates(userVector, cx, cy, radius);
  const userPath = pointsToSvgPath(userPoints);

  const comparisonPoints = comparisonVector ? getRadarCoordinates(comparisonVector, cx, cy, radius) : null;
  const comparisonPath = comparisonPoints ? pointsToSvgPath(comparisonPoints) : null;

  // Label coordinates slightly outside the outer ring
  const labelCoords = AXIS_META.map((axis, i) => {
    const angle = (Math.PI * 2 * i) / AXIS_META.length - Math.PI / 2;
    const r = radius + 28;
    return {
      axis,
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      value: userVector[axis.key],
      compValue: comparisonVector ? comparisonVector[axis.key] : null,
    };
  });

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible select-none"
        >
          <defs>
            {/* Amber gradient for user's palate */}
            <radialGradient id="userPalateGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#d97706" stopOpacity="0.15" />
            </radialGradient>
            {/* Cyan gradient for comparison venue */}
            <radialGradient id="comparisonGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0891b2" stopOpacity="0.1" />
            </radialGradient>
          </defs>

          {/* Concentric Guide Polygons */}
          {ringPolygons.map((path, idx) => (
            <path
              key={idx}
              d={path}
              fill="none"
              stroke="#242f42"
              strokeWidth="1"
              strokeDasharray={idx === 3 ? 'none' : '3,3'}
            />
          ))}

          {/* Radial Axis Spokes */}
          {AXIS_META.map((_, i) => {
            const angle = (Math.PI * 2 * i) / AXIS_META.length - Math.PI / 2;
            const x2 = cx + radius * Math.cos(angle);
            const y2 = cy + radius * Math.sin(angle);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={x2}
                y2={y2}
                stroke="#1f293d"
                strokeWidth="1"
              />
            );
          })}

          {/* Comparison Venue Polygon (if provided) */}
          {comparisonPath && (
            <path
              d={comparisonPath}
              fill="url(#comparisonGradient)"
              stroke="#06b6d4"
              strokeWidth="2"
              className="transition-all duration-500 ease-out"
            />
          )}

          {/* Comparison Points */}
          {comparisonPoints?.map((p, i) => (
            <circle
              key={`comp-${i}`}
              cx={p.x}
              cy={p.y}
              r="3.5"
              fill="#06b6d4"
              stroke="#0b0f15"
              strokeWidth="1.5"
            />
          ))}

          {/* User's Primary Flavor Polygon */}
          <path
            d={userPath}
            fill="url(#userPalateGradient)"
            stroke="#f59e0b"
            strokeWidth="2.5"
            className="transition-all duration-500 ease-out"
          />

          {/* User Points */}
          {userPoints.map((p, i) => (
            <circle
              key={`user-${i}`}
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill="#f59e0b"
              stroke="#0b0f15"
              strokeWidth="2"
              className="drop-shadow-[0_0_6px_rgba(245,158,11,0.6)]"
            />
          ))}

          {/* Center Point */}
          <circle cx={cx} cy={cy} r="2" fill="#475569" />
        </svg>

        {/* Outer Axis Labels */}
        {labelCoords.map((item, idx) => {
          // Adjust alignment depending on horizontal position
          const isLeft = item.x < cx - 15;
          const isRight = item.x > cx + 15;
          const alignClass = isLeft ? 'text-right' : isRight ? 'text-left' : 'text-center';

          return (
            <div
              key={idx}
              className={`absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none w-28 ${alignClass}`}
              style={{ left: item.x, top: item.y }}
            >
              <div className="text-[11px] font-semibold tracking-tight text-slate-200">
                {item.axis.label}
              </div>
              <div className="text-[9px] text-slate-400 leading-tight">
                {item.axis.sub}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-amber-400 font-medium">
                {item.value}%
                {item.compValue !== null && (
                  <span className="text-cyan-400 ml-1">({item.compValue}%)</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend if comparison is active */}
      {comparisonVector && (
        <div className="flex items-center gap-4 mt-3 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_4px_rgba(245,158,11,0.8)]" />
            <span className="font-medium text-slate-200">Your Palate</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_4px_rgba(6,182,212,0.8)]" />
            <span className="font-medium text-slate-200">{comparisonLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
};
