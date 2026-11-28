import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { Point, Stroke } from '../../shared/api';

type BlindCanvasProps = {
  prompt: string;
  onFinish: (strokes: Stroke[]) => void;
};

const DURATION_MS = 15_000;
const MAX_POINTS = 2000;
const MIN_STEP_DIST = 0.004;

function round3(val: number): number {
  return Math.round(Math.min(1, Math.max(0, val)) * 1000) / 1000;
}

export const BlindCanvas = ({ prompt, onFinish }: BlindCanvasProps) => {
  const [remainingMs, setRemainingMs] = useState(DURATION_MS);
  const [pointCount, setPointCount] = useState(0);
  const [activeDot, setActiveDot] = useState<{ x: number; y: number } | null>(
    null
  );

  const strokesRef = useRef<Stroke[]>([]);
  const totalPointsRef = useRef(0);
  const activePointerIdRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    activePointerIdRef.current = null;
    setActiveDot(null);
    onFinishRef.current(strokesRef.current);
  }, []);

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const next = Math.max(0, DURATION_MS - elapsed);
      setRemainingMs(next);
      if (next <= 0) {
        window.clearInterval(timer);
        finish();
      }
    }, 50);

    return () => {
      window.clearInterval(timer);
    };
  }, [finish]);

  const toNormalized = (
    e: PointerEvent<HTMLDivElement>
  ): Point | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = round3((e.clientX - rect.left) / rect.width);
    const ny = round3((e.clientY - rect.top) / rect.height);
    return [nx, ny];
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (finishedRef.current) return;
    if (activePointerIdRef.current !== null) return;
    if (totalPointsRef.current >= MAX_POINTS) return;

    const pt = toNormalized(e);
    if (!pt) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    strokesRef.current.push([pt]);
    totalPointsRef.current += 1;
    setPointCount(totalPointsRef.current);
    setActiveDot({ x: pt[0], y: pt[1] });
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (finishedRef.current) return;
    if (activePointerIdRef.current !== e.pointerId) return;

    const pt = toNormalized(e);
    if (!pt) return;

    setActiveDot({ x: pt[0], y: pt[1] });

    if (totalPointsRef.current >= MAX_POINTS) return;
    const currentStroke = strokesRef.current[strokesRef.current.length - 1];
    if (!currentStroke) return;
    const prevPt = currentStroke[currentStroke.length - 1];
    if (prevPt) {
      const dist = Math.hypot(pt[0] - prevPt[0], pt[1] - prevPt[1]);
      if (dist < MIN_STEP_DIST) return;
    }

    currentStroke.push(pt);
    totalPointsRef.current += 1;
    setPointCount(totalPointsRef.current);
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    activePointerIdRef.current = null;
    setActiveDot(null);
  };

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progress = remainingMs / DURATION_MS;
  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress);

  return (
    <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-between py-1 gap-2">
      {/* Prompt + Timer Ring + DONE */}
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 52 52">
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="#FFFDF7"
                stroke="#181613"
                strokeWidth="4"
                opacity="0.2"
              />
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="none"
                stroke={secondsLeft <= 4 ? '#FF5A36' : '#181613'}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span
              className={`absolute font-chunky text-sm ${
                secondsLeft <= 4 ? 'text-[#FF5A36]' : 'text-[#181613]'
              }`}
            >
              {secondsLeft}s
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#181613]/65">
              Blindfold On
            </p>
            <p className="font-chunky text-sm leading-tight truncate">
              Draw {prompt}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={finish}
          className="ink-btn shrink-0 bg-[#FFD23F] text-[#181613] font-chunky text-sm px-4 h-11 rounded-xl cursor-pointer"
        >
          DONE
        </button>
      </div>

      {/* Blind Eyelid Canvas */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="paper-card-bg ink-card relative aspect-square w-full max-w-[min(88vw,344px)] max-h-[min(56dvh,344px)] rounded-2xl overflow-hidden touch-none select-none cursor-crosshair"
      >
        {/* Top & bottom dark eyelids closing */}
        <div className="animate-lid-top-close pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[#181613] border-b-2 border-[#FFD23F]/25 flex items-end justify-center pb-2">
          <span className="font-chunky text-[11px] tracking-[0.2em] uppercase text-[#FBF6EA]/45">
            NO PEEKING
          </span>
        </div>
        <div className="animate-lid-bottom-close pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[#181613] border-t-2 border-[#FFD23F]/25 flex items-start justify-center pt-2">
          <span className="text-[11px] font-bold text-[#FBF6EA]/45">
            Draw with your finger
          </span>
        </div>

        {/* Finger position pulsing dot ONLY */}
        {activeDot && (
          <div
            className="pointer-events-none absolute w-6 h-6 rounded-full bg-[#FFD23F] border-2 border-[#FF5A36] shadow-[0_0_12px_rgba(255,210,63,0.85)] animate-finger-pulse"
            style={{
              left: `${activeDot.x * 100}%`,
              top: `${activeDot.y * 100}%`,
            }}
          />
        )}
      </div>

      {/* Subtle footer meter */}
      <div className="w-full flex items-center justify-between text-xs font-bold text-[#181613]/65 px-1">
        <span>Lines stay hidden until reveal</span>
        <span>
          {pointCount} / {MAX_POINTS} pts
        </span>
      </div>
    </div>
  );
};
