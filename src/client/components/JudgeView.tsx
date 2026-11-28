import type { Drawing, VoteKind } from '../../shared/api';
import { StrokeSvg } from './StrokeSvg';

type JudgeViewProps = {
  prompt: string;
  drawing: Drawing | null;
  loading: boolean;
  voting: boolean;
  batchVotes: number;
  targetVotes: number;
  onVote: (kind: VoteKind) => void;
  onReport: (id: string) => void;
  onGoResults: () => void;
};

export const JudgeView = ({
  prompt,
  drawing,
  loading,
  voting,
  batchVotes,
  targetVotes,
  onVote,
  onReport,
  onGoResults,
}: JudgeViewProps) => {
  if (loading) {
    return (
      <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-center gap-3">
        <div className="paper-card-bg ink-card rounded-2xl px-6 py-8 text-center">
          <p className="font-chunky text-lg">Loading gallery...</p>
        </div>
      </div>
    );
  }

  if (!drawing) {
    return (
      <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-center gap-4">
        <div className="paper-card-bg ink-card rounded-2xl p-5 text-center -rotate-1 w-full">
          <p className="font-chunky text-xl text-[#181613]">
            Gallery caught up!
          </p>
          <p className="text-sm font-semibold text-[#181613]/70 mt-1">
            No more blind drawings left to judge right now.
          </p>
          <button
            type="button"
            onClick={onGoResults}
            className="ink-btn mt-4 w-full h-12 rounded-xl bg-[#FFD23F] text-[#181613] font-chunky text-base cursor-pointer"
          >
            SEE RESULTS
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-between py-1 gap-2">
      <div className="w-full flex items-center justify-between gap-2">
        <p className="font-chunky text-sm truncate text-[#181613]">
          Prompt: {prompt}
        </p>
        <span className="shrink-0 font-chunky text-xs bg-[#FFD23F] border-2 border-[#181613] px-2.5 py-0.5 rounded-full">
          {Math.min(batchVotes + 1, targetVotes)} / {targetVotes}
        </span>
      </div>

      {/* Drawing card */}
      <div className="paper-card-bg ink-card relative aspect-square w-full max-w-[min(84vw,324px)] max-h-[min(49dvh,324px)] rounded-2xl p-2 rotate-[0.7deg] flex flex-col">
        <div className="flex items-center justify-between text-xs font-bold text-[#181613]/70 px-1">
          <span>u/{drawing.user}</span>
          <button
            type="button"
            disabled={voting}
            onClick={() => onReport(drawing.id)}
            className="text-[11px] font-bold text-[#181613]/50 hover:text-[#FF5A36] underline cursor-pointer"
          >
            report
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <StrokeSvg strokes={drawing.strokes} strokeWidth={5.5} />
        </div>
      </div>

      {/* Voting buttons */}
      <div className="w-full flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={voting}
            onClick={() => onVote('m')}
            className="ink-btn h-13 rounded-xl bg-[#FFD23F] text-[#181613] font-chunky text-sm sm:text-base cursor-pointer flex items-center justify-center gap-1"
          >
            🎨 MASTERPIECE
          </button>
          <button
            type="button"
            disabled={voting}
            onClick={() => onVote('c')}
            className="ink-btn h-13 rounded-xl bg-[#FF5A36] text-[#181613] font-chunky text-sm sm:text-base cursor-pointer flex items-center justify-center gap-1"
          >
            💀 CURSED
          </button>
        </div>
        <button
          type="button"
          disabled={voting}
          onClick={() => onVote('s')}
          className="text-xs font-bold text-[#181613]/65 hover:text-[#181613] py-1 cursor-pointer"
        >
          skip
        </button>
      </div>
    </div>
  );
};
