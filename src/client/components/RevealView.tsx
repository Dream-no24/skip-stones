import type { Stroke } from '../../shared/api';
import { StrokeSvg } from './StrokeSvg';

type RevealViewProps = {
  prompt: string;
  strokes: Stroke[];
  submitting: boolean;
  hasSubmitted: boolean;
  onSubmit: () => void;
  onPracticeAgain: () => void;
};

export const RevealView = ({
  prompt,
  strokes,
  submitting,
  hasSubmitted,
  onSubmit,
  onPracticeAgain,
}: RevealViewProps) => {
  const hasLines = strokes.some((s) => s.length > 0);

  return (
    <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-between py-1 gap-2">
      <div className="paper-card-bg ink-card-sm rounded-xl px-3 py-2 w-full text-center -rotate-[0.5deg]">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF5A36]">
          Eyes Open!
        </p>
        <h2 className="font-chunky text-base sm:text-lg leading-tight text-[#181613] truncate">
          Draw {prompt}
        </h2>
      </div>

      {/* Cream paper with eyelids opening + animated replay */}
      <div className="paper-card-bg ink-card relative aspect-square w-full max-w-[min(86vw,336px)] max-h-[min(52dvh,336px)] rounded-2xl overflow-hidden">
        {hasLines ? (
          <StrokeSvg strokes={strokes} animate strokeWidth={6} />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            <p className="font-chunky text-lg text-[#181613]/60">
              Blank paper!
            </p>
            <p className="text-xs font-semibold text-[#181613]/50 mt-1">
              You didn&apos;t touch the canvas — tap practice again below.
            </p>
          </div>
        )}

        {/* Eyelids opening CSS animation */}
        <div className="animate-lid-top-open pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[#181613]" />
        <div className="animate-lid-bottom-open pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[#181613]" />
      </div>

      {/* Actions */}
      <div className="w-full flex flex-col items-center gap-1.5">
        <button
          type="button"
          disabled={submitting || !hasLines}
          onClick={onSubmit}
          className="ink-btn w-full h-12 rounded-xl bg-[#FFD23F] text-[#181613] font-chunky text-base tracking-tight cursor-pointer"
        >
          {submitting ? 'SUBMITTING...' : 'SUBMIT TO GALLERY'}
        </button>

        {!hasSubmitted && (
          <button
            type="button"
            disabled={submitting}
            onClick={onPracticeAgain}
            className="text-xs font-bold underline underline-offset-2 text-[#181613]/70 hover:text-[#181613] py-1 cursor-pointer"
          >
            practice again (not counted)
          </button>
        )}
      </div>
    </div>
  );
};
