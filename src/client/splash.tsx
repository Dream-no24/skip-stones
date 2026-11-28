import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { getDayInfo } from '../shared/prompts';
import { StrokeSvg } from './components/StrokeSvg';

const CARD_ROTATIONS = ['-rotate-2', 'rotate-1', '-rotate-1'] as const;

export const Splash = () => {
  const fallback = getDayInfo();
  const [data, setData] = useState<InitResponse | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) return;
        const json: InitResponse = await res.json();
        if (active) setData(json);
      } catch {
        // Keep fallback day/prompt if network fails
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const day = data?.day ?? fallback.day;
  const prompt = data?.prompt ?? fallback.prompt;
  const top3 = data?.top3 ?? [];
  const drawingsCount = data?.drawingsCount ?? 0;
  const votesCount = data?.votesCount ?? 0;
  const hasDrawn = data?.hasDrawn ?? false;

  return (
    <div className="paper-bg h-screen max-h-screen w-full overflow-hidden flex flex-col justify-between px-3 py-2.5 select-none">
      {/* Top header + prompt */}
      <div className="flex flex-col gap-1.5 min-h-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-chunky text-xs tracking-wider uppercase bg-[#181613] text-[#FFD23F] px-2.5 py-0.5 rounded-full border-2 border-[#181613]">
            NO PEEK!
          </span>
          <span className="font-chunky text-xs bg-[#FFD23F] text-[#181613] px-2.5 py-0.5 rounded-full border-2 border-[#181613]">
            {drawingsCount} drawn · {votesCount} votes
          </span>
        </div>

        <div className="paper-card-bg ink-card rounded-xl px-3 py-2 -rotate-[0.6deg]">
          <h1 className="font-chunky text-[19px] sm:text-[22px] leading-[1.15] text-[#181613]">
            <span className="inline-block bg-[#FFD23F] px-1.5 py-0.2 rounded border-2 border-[#181613] mr-1.5 text-[14px] align-middle">
              DAY {day}
            </span>
            Draw {prompt} — blind.
          </h1>
        </div>
      </div>

      {/* Up to 3 top drawing thumbnails */}
      <div className="grid grid-cols-3 gap-2.5 my-1.5 px-1">
        {[0, 1, 2].map((slot) => {
          const item = top3[slot];
          const rot = CARD_ROTATIONS[slot] ?? '';
          if (item) {
            return (
              <div
                key={item.id}
                className={`paper-card-bg ink-card-sm rounded-xl p-1.5 flex flex-col items-center justify-between aspect-square max-h-[118px] mx-auto w-full ${rot}`}
              >
                <div className="w-full flex-1 min-h-0">
                  <StrokeSvg strokes={item.strokes} strokeWidth={7} />
                </div>
                <div className="w-full flex items-center justify-between text-[10px] font-bold text-[#181613] pt-0.5 leading-none">
                  <span className="truncate max-w-[65%]">u/{item.user}</span>
                  <span className="bg-[#FFD23F] px-1 py-0.5 rounded border border-[#181613]">
                    🎨 {item.mVotes}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div
              key={`empty-${slot}`}
              className={`bg-[#FBF6EA]/70 border-2 border-dashed border-[#181613]/35 rounded-xl p-2 flex flex-col items-center justify-center aspect-square max-h-[118px] mx-auto w-full ${rot}`}
            >
              <span className="font-chunky text-lg text-[#181613]/35">
                #{slot + 1}
              </span>
              <span className="text-[10px] font-bold text-[#181613]/45 text-center leading-tight">
                {slot === 0 ? 'Top spot open' : 'Waiting...'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Primary CTA */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className={`ink-btn w-full h-12 rounded-xl font-chunky text-base sm:text-lg tracking-tight cursor-pointer flex items-center justify-center gap-2 ${
            hasDrawn
              ? 'bg-[#FFD23F] text-[#181613]'
              : 'bg-[#FF5A36] text-[#181613]'
          }`}
        >
          {hasDrawn ? "SEE TODAY'S GALLERY" : 'CLOSE YOUR EYES ✏️'}
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
