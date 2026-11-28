import type { ResultsResponse } from '../../shared/api';
import { StrokeSvg } from './StrokeSvg';

type ResultsViewProps = {
  results: ResultsResponse | null;
  loading: boolean;
  commenting: boolean;
  hasCommented: boolean;
  onPostComment: () => void;
  onKeepJudging: () => void;
};

export const ResultsView = ({
  results,
  loading,
  commenting,
  hasCommented,
  onPostComment,
  onKeepJudging,
}: ResultsViewProps) => {
  if (loading || !results) {
    return (
      <div className="w-full max-w-[366px] flex-1 min-h-0 flex items-center justify-center">
        <div className="paper-card-bg ink-card rounded-2xl px-6 py-8">
          <p className="font-chunky text-lg">Tallying votes...</p>
        </div>
      </div>
    );
  }

  const {
    prompt,
    myDrawing,
    myMasterpieceVotes,
    myCursedVotes,
    myMasterpieceRank,
    myCursedRank,
    totalDrawings,
    streak,
    topMasterpiece,
    topCursed,
    yesterdayWinners,
  } = results;

  return (
    <div className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col justify-between py-1 gap-2">
      {/* Main single result card */}
      <div className="paper-card-bg ink-card rounded-2xl p-3 flex flex-col gap-2.5 min-h-0">
        <div className="flex items-center justify-between gap-2">
          <p className="font-chunky text-sm truncate text-[#181613]">
            Draw {prompt}
          </p>
          <span className="shrink-0 font-chunky text-xs bg-[#FFD23F] border-2 border-[#181613] px-2 py-0.5 rounded-full">
            🔥 {streak}
          </span>
        </div>

        {/* My Drawing + Ranks */}
        {myDrawing ? (
          <div className="flex items-center gap-3 bg-[#FBF6EA] border-2 border-[#181613] rounded-xl p-2">
            <div className="paper-card-bg ink-card-sm w-24 h-24 rounded-xl shrink-0 p-1 -rotate-1">
              <StrokeSvg strokes={myDrawing.strokes} strokeWidth={7} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center justify-between bg-[#FFD23F] border-2 border-[#181613] rounded-lg px-2.5 py-1">
                <span className="font-chunky text-xs">🎨 {myMasterpieceVotes}</span>
                <span className="text-[11px] font-bold">
                  {myMasterpieceRank ? `#${myMasterpieceRank}/${totalDrawings}` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between bg-[#FF5A36] border-2 border-[#181613] rounded-lg px-2.5 py-1">
                <span className="font-chunky text-xs">💀 {myCursedVotes}</span>
                <span className="text-[11px] font-bold">
                  {myCursedRank ? `#${myCursedRank}/${totalDrawings}` : '—'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#FBF6EA] border-2 border-dashed border-[#181613]/40 rounded-xl p-3 text-center">
            <p className="font-chunky text-sm">No drawing submitted today</p>
          </div>
        )}

        {/* Today's Top Masterpiece & Top Cursed */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#FBF6EA] border-2 border-[#181613] rounded-xl p-1.5 flex items-center gap-2 min-w-0">
            <div className="paper-card-bg border-2 border-[#181613] rounded-lg w-12 h-12 shrink-0 p-0.5">
              {topMasterpiece ? (
                <StrokeSvg strokes={topMasterpiece.strokes} strokeWidth={8} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#181613]/35">
                  —
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-[#181613]/65">
                🎨 Top
              </p>
              <p className="font-chunky text-xs truncate">
                {topMasterpiece ? `u/${topMasterpiece.user}` : 'None yet'}
              </p>
              <p className="text-[11px] font-bold">
                {topMasterpiece ? `${topMasterpiece.mVotes} votes` : ''}
              </p>
            </div>
          </div>

          <div className="bg-[#FBF6EA] border-2 border-[#181613] rounded-xl p-1.5 flex items-center gap-2 min-w-0">
            <div className="paper-card-bg border-2 border-[#181613] rounded-lg w-12 h-12 shrink-0 p-0.5">
              {topCursed ? (
                <StrokeSvg strokes={topCursed.strokes} strokeWidth={8} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#181613]/35">
                  —
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-[#181613]/65">
                💀 Cursed
              </p>
              <p className="font-chunky text-xs truncate">
                {topCursed ? `u/${topCursed.user}` : 'None yet'}
              </p>
              <p className="text-[11px] font-bold">
                {topCursed ? `${topCursed.cVotes} votes` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Yesterday's winners */}
        <div className="bg-[#181613] text-[#FBF6EA] rounded-xl px-3 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2">
          <span className="text-[#FFD23F] shrink-0">Yesterday:</span>
          {yesterdayWinners &&
          (yesterdayWinners.masterpiece || yesterdayWinners.cursed) ? (
            <span className="truncate">
              {yesterdayWinners.masterpiece
                ? `🎨 u/${yesterdayWinners.masterpiece.user}`
                : '🎨 —'}{' '}
              ·{' '}
              {yesterdayWinners.cursed
                ? `💀 u/${yesterdayWinners.cursed.user}`
                : '💀 —'}
            </span>
          ) : (
            <span className="truncate text-[#FBF6EA]/75">
              First winners crown at 00:05 UTC
            </span>
          )}
        </div>
      </div>

      {/* Bottom buttons */}
      <div className="w-full flex flex-col gap-2">
        {myDrawing && (
          <button
            type="button"
            disabled={commenting || hasCommented}
            onClick={onPostComment}
            className="ink-btn w-full h-11 rounded-xl bg-[#FFD23F] text-[#181613] font-chunky text-sm sm:text-base cursor-pointer"
          >
            {hasCommented
              ? 'Posted to comments!'
              : commenting
                ? 'Posting...'
                : 'Post my drawing to comments'}
          </button>
        )}
        <button
          type="button"
          onClick={onKeepJudging}
          className="ink-btn w-full h-11 rounded-xl bg-[#FF5A36] text-[#181613] font-chunky text-sm sm:text-base cursor-pointer"
        >
          Keep judging
        </button>
      </div>
    </div>
  );
};
