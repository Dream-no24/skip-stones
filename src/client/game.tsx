import './index.css';

import { showToast } from '@devvit/web/client';
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  Drawing,
  InitResponse,
  JudgeResponse,
  ReportResponse,
  ResultsResponse,
  Stroke,
  SubmitResponse,
  VoteKind,
} from '../shared/api';
import { getDayInfo } from '../shared/prompts';
import { BlindCanvas } from './components/BlindCanvas';
import { JudgeView } from './components/JudgeView';
import { ResultsView } from './components/ResultsView';
import { RevealView } from './components/RevealView';

type GamePhase = 'LOADING' | 'READY' | 'BLIND' | 'REVEAL' | 'JUDGE' | 'RESULTS';

const VOTES_PER_ROUND = 5;

async function readApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof data.message === 'string'
    ) {
      return data.message;
    }
  } catch {
    // Ignore non-JSON error body
  }
  return fallback;
}

export const GameApp = () => {
  const fallbackDay = getDayInfo();
  const [phase, setPhase] = useState<GamePhase>('LOADING');
  const [initData, setInitData] = useState<InitResponse | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [draftStrokes, setDraftStrokes] = useState<Stroke[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [judgeQueue, setJudgeQueue] = useState<Drawing[]>([]);
  const [judgeLoading, setJudgeLoading] = useState(false);
  const [voting, setVoting] = useState(false);
  const [batchVotes, setBatchVotes] = useState(0);

  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [hasCommented, setHasCommented] = useState(false);

  const fetchJudgeQueue = useCallback(async (): Promise<Drawing[]> => {
    setJudgeLoading(true);
    try {
      const res = await fetch('/api/judge');
      if (!res.ok) return [];
      const data: JudgeResponse = await res.json();
      setJudgeQueue(data.drawings);
      return data.drawings;
    } catch {
      return [];
    } finally {
      setJudgeLoading(false);
    }
  }, []);

  const loadResults = useCallback(async () => {
    setResultsLoading(true);
    try {
      const res = await fetch('/api/results');
      if (!res.ok) {
        showToast(await readApiError(res, 'Could not load results'));
        return;
      }
      const data: ResultsResponse = await res.json();
      setResults(data);
    } catch {
      showToast('Network error loading results');
    } finally {
      setResultsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) {
          if (active) setPhase('READY');
          return;
        }
        const data: InitResponse = await res.json();
        if (!active) return;
        setInitData(data);

        if (data.hasDrawn) {
          setHasSubmitted(true);
          const queue = await fetchJudgeQueue();
          if (!active) return;
          if (queue.length > 0) {
            setBatchVotes(0);
            setPhase('JUDGE');
          } else {
            await loadResults();
            if (active) setPhase('RESULTS');
          }
        } else {
          setPhase('READY');
        }
      } catch {
        if (active) setPhase('READY');
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [fetchJudgeQueue, loadResults]);

  const handleBlindFinish = (strokes: Stroke[]) => {
    setDraftStrokes(strokes);
    setPhase('REVEAL');
  };

  const handlePracticeAgain = () => {
    if (hasSubmitted) return;
    setDraftStrokes([]);
    setPhase('READY');
  };

  const handleSubmitDrawing = async () => {
    if (submitting || hasSubmitted) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strokes: draftStrokes }),
      });

      if (!res.ok) {
        showToast(await readApiError(res, 'Failed to submit drawing'));
        return;
      }

      const submitted: SubmitResponse = await res.json();
      setHasSubmitted(true);
      setInitData((prev) =>
        prev
          ? {
              ...prev,
              hasDrawn: true,
              myDrawing: submitted.drawing,
              drawingsCount: submitted.drawingsCount,
            }
          : prev
      );
      showToast({
        text: `Submitted! Streak ${submitted.streak}🔥`,
        appearance: 'success',
      });

      const queue = await fetchJudgeQueue();
      setBatchVotes(0);
      if (queue.length > 0) {
        setPhase('JUDGE');
      } else {
        await loadResults();
        setPhase('RESULTS');
      }
    } catch {
      showToast('Network error submitting drawing');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (kind: VoteKind) => {
    const current = judgeQueue[0];
    if (!current || voting) return;
    setVoting(true);
    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: current.id, kind }),
      });

      if (!res.ok && res.status !== 409) {
        showToast(await readApiError(res, 'Could not record vote'));
        return;
      }

      const nextQueue = judgeQueue.slice(1);
      setJudgeQueue(nextQueue);
      const nextVotes = batchVotes + (kind === 's' ? 0 : 1);
      setBatchVotes(nextVotes);

      if (nextVotes >= VOTES_PER_ROUND) {
        await loadResults();
        setPhase('RESULTS');
        return;
      }

      if (nextQueue.length === 0) {
        const refetched = await fetchJudgeQueue();
        if (refetched.length === 0) {
          await loadResults();
          setPhase('RESULTS');
        }
      }
    } catch {
      showToast('Network error voting');
    } finally {
      setVoting(false);
    }
  };

  const handleReport = async (id: string) => {
    if (voting) return;
    setVoting(true);
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        showToast(await readApiError(res, 'Could not report drawing'));
        return;
      }
      const data: ReportResponse = await res.json();
      showToast(data.hidden ? 'Drawing hidden after reports' : 'Reported');
      const nextQueue = judgeQueue.slice(1);
      setJudgeQueue(nextQueue);
      if (nextQueue.length === 0) {
        const refetched = await fetchJudgeQueue();
        if (refetched.length === 0) {
          await loadResults();
          setPhase('RESULTS');
        }
      }
    } catch {
      showToast('Network error reporting drawing');
    } finally {
      setVoting(false);
    }
  };

  const handleGoResults = async () => {
    await loadResults();
    setPhase('RESULTS');
  };

  const handlePostComment = async () => {
    if (commenting || hasCommented) return;
    setCommenting(true);
    try {
      const res = await fetch('/api/comment', { method: 'POST' });
      if (!res.ok) {
        showToast(await readApiError(res, 'Could not post comment'));
        return;
      }
      setHasCommented(true);
      showToast({
        text: 'Posted your drawing to comments!',
        appearance: 'success',
      });
    } catch {
      showToast('Network error posting comment');
    } finally {
      setCommenting(false);
    }
  };

  const handleKeepJudging = async () => {
    const queue = await fetchJudgeQueue();
    if (queue.length === 0) {
      showToast('No more drawings to judge right now!');
      return;
    }
    setBatchVotes(0);
    setPhase('JUDGE');
  };

  const day = initData?.day ?? fallbackDay.day;
  const prompt = initData?.prompt ?? fallbackDay.prompt;

  return (
    <div className="paper-bg h-[100dvh] max-h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between px-3 py-2.5 select-none">
      {/* Compact top header */}
      <header className="w-full max-w-[366px] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="font-chunky text-xs tracking-wider uppercase bg-[#181613] text-[#FFD23F] px-2.5 py-0.5 rounded-full border-2 border-[#181613]">
            NO PEEK!
          </span>
          <span className="font-chunky text-xs bg-[#FFD23F] text-[#181613] px-2 py-0.5 rounded-full border-2 border-[#181613]">
            DAY {day}
          </span>
        </div>

        {hasSubmitted && phase === 'JUDGE' && (
          <button
            type="button"
            onClick={() => void handleGoResults()}
            className="text-xs font-chunky bg-[#FFFDF7] border-2 border-[#181613] px-2.5 py-0.5 rounded-full cursor-pointer hover:bg-[#FFD23F]"
          >
            My Results
          </button>
        )}
      </header>

      {/* Main phase body */}
      {phase === 'LOADING' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="paper-card-bg ink-card rounded-2xl px-6 py-5">
            <p className="font-chunky text-lg">Sharpening pencil...</p>
          </div>
        </div>
      )}

      {phase === 'READY' && (
        <main className="w-full max-w-[366px] flex-1 min-h-0 flex flex-col items-center justify-between py-2 gap-3">
          <div className="paper-card-bg ink-card rounded-2xl p-4 w-full -rotate-1 flex flex-col gap-2">
            <span className="inline-block self-start font-chunky text-[11px] uppercase tracking-wider bg-[#FFD23F] border-2 border-[#181613] px-2 py-0.5 rounded-md">
              Today&apos;s Prompt
            </span>
            <h1 className="font-chunky text-2xl sm:text-[26px] leading-tight text-[#181613]">
              Draw {prompt}
            </h1>
            <p className="text-sm font-bold text-[#181613]/75">
              15 seconds. You won&apos;t see your lines.
            </p>
          </div>

          {/* Closed-eye paper card visual */}
          <div className="paper-card-bg ink-card-sm rounded-2xl w-full max-w-[230px] aspect-[5/4] flex flex-col items-center justify-center p-4 rotate-1 gap-2">
            <svg
              viewBox="0 0 120 72"
              className="w-28 h-16"
              aria-hidden="true"
            >
              <path
                d="M14 28 Q60 62 106 28"
                fill="none"
                stroke="#181613"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M28 40 L20 53 M47 46 L44 60 M73 46 L76 60 M92 40 L100 53"
                fill="none"
                stroke="#181613"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-chunky text-xs uppercase tracking-widest text-[#181613]/60">
              Blindfold Ready
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPhase('BLIND')}
            className="ink-btn w-full h-14 rounded-2xl bg-[#FF5A36] text-[#181613] font-chunky text-xl tracking-tight cursor-pointer"
          >
            I&apos;M READY
          </button>
        </main>
      )}

      {phase === 'BLIND' && (
        <BlindCanvas prompt={prompt} onFinish={handleBlindFinish} />
      )}

      {phase === 'REVEAL' && (
        <RevealView
          prompt={prompt}
          strokes={draftStrokes}
          submitting={submitting}
          hasSubmitted={hasSubmitted}
          onSubmit={() => void handleSubmitDrawing()}
          onPracticeAgain={handlePracticeAgain}
        />
      )}

      {phase === 'JUDGE' && (
        <JudgeView
          prompt={prompt}
          drawing={judgeQueue[0] ?? null}
          loading={judgeLoading}
          voting={voting}
          batchVotes={batchVotes}
          targetVotes={VOTES_PER_ROUND}
          onVote={(kind) => void handleVote(kind)}
          onReport={(id) => void handleReport(id)}
          onGoResults={() => void handleGoResults()}
        />
      )}

      {phase === 'RESULTS' && (
        <ResultsView
          results={results}
          loading={resultsLoading}
          commenting={commenting}
          hasCommented={hasCommented}
          onPostComment={() => void handlePostComment()}
          onKeepJudging={() => void handleKeepJudging()}
        />
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameApp />
  </StrictMode>
);
