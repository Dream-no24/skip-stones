import { useId, useMemo } from 'react';
import type { Stroke } from '../../shared/api';

type StrokeSvgProps = {
  strokes: Stroke[];
  animate?: boolean;
  strokeWidth?: number;
  className?: string;
  inkColor?: string;
};

type PreparedStroke =
  | {
      kind: 'path';
      d: string;
      durationSec: number;
      delaySec: number;
    }
  | {
      kind: 'dot';
      cx: number;
      cy: number;
      delaySec: number;
    };

const VIEWBOX_SIZE = 300;
const PAD = 14;
const DRAW_SIZE = VIEWBOX_SIZE - PAD * 2;
const REPLAY_DELAY_OFFSET_SEC = 0.35;
const REPLAY_TOTAL_SEC = 2.15;

function toSvgCoord(norm: number): number {
  return Math.round((PAD + norm * DRAW_SIZE) * 100) / 100;
}

function strokeLength(stroke: Stroke): number {
  let len = 0;
  for (let i = 1; i < stroke.length; i += 1) {
    const prev = stroke[i - 1];
    const curr = stroke[i];
    if (!prev || !curr) continue;
    const dx = toSvgCoord(curr[0]) - toSvgCoord(prev[0]);
    const dy = toSvgCoord(curr[1]) - toSvgCoord(prev[1]);
    len += Math.hypot(dx, dy);
  }
  return len;
}

export const StrokeSvg = ({
  strokes,
  animate = false,
  strokeWidth = 5.5,
  className = 'w-full h-full',
  inkColor = '#181613',
}: StrokeSvgProps) => {
  const rawFilterId = useId();
  const filterId = `wobble-${rawFilterId.replace(/:/g, '')}`;

  const prepared = useMemo<PreparedStroke[]>(() => {
    const rawLengths = strokes.map((s) => Math.max(strokeLength(s), 4));
    const totalLen = rawLengths.reduce((acc, l) => acc + l, 0) || 1;
    let cumLen = 0;
    const items: PreparedStroke[] = [];

    for (let i = 0; i < strokes.length; i += 1) {
      const stroke = strokes[i];
      if (!stroke || stroke.length === 0) continue;
      const segLen = rawLengths[i] ?? 4;
      const delaySec =
        REPLAY_DELAY_OFFSET_SEC + (cumLen / totalLen) * REPLAY_TOTAL_SEC;
      const durationSec = Math.max(0.08, (segLen / totalLen) * REPLAY_TOTAL_SEC);
      cumLen += segLen;

      const realLen = strokeLength(stroke);
      const first = stroke[0];
      if (!first) continue;

      if (stroke.length === 1 || realLen < 0.5) {
        items.push({
          kind: 'dot',
          cx: toSvgCoord(first[0]),
          cy: toSvgCoord(first[1]),
          delaySec,
        });
        continue;
      }

      const cmds: string[] = [
        `M ${toSvgCoord(first[0])} ${toSvgCoord(first[1])}`,
      ];
      for (let j = 1; j < stroke.length; j += 1) {
        const pt = stroke[j];
        if (!pt) continue;
        cmds.push(`L ${toSvgCoord(pt[0])} ${toSvgCoord(pt[1])}`);
      }

      items.push({
        kind: 'path',
        d: cmds.join(' '),
        durationSec,
        delaySec,
      });
    }

    return items;
  }, [strokes]);

  return (
    <svg
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      className={className}
      role="img"
      aria-label="Blind drawing"
    >
      {animate && (
        <defs>
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.035"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.7"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      )}
      <g filter={animate ? `url(#${filterId})` : undefined}>
        {prepared.map((item, idx) => {
          if (item.kind === 'dot') {
            return (
              <circle
                key={idx}
                cx={item.cx}
                cy={item.cy}
                r={strokeWidth * 0.55}
                fill={inkColor}
                style={
                  animate
                    ? {
                        opacity: 0,
                        transformOrigin: `${item.cx}px ${item.cy}px`,
                        animation: `popDot 160ms ease-out ${item.delaySec.toFixed(3)}s forwards`,
                      }
                    : undefined
                }
              />
            );
          }

          return (
            <path
              key={idx}
              d={item.d}
              fill="none"
              stroke={inkColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={animate ? 1 : undefined}
              strokeDasharray={animate ? 1 : undefined}
              strokeDashoffset={animate ? 1 : undefined}
              style={
                animate
                  ? {
                      animation: `drawStroke ${item.durationSec.toFixed(3)}s linear ${item.delaySec.toFixed(3)}s forwards`,
                    }
                  : undefined
              }
            />
          );
        })}
      </g>
    </svg>
  );
};
