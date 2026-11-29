import './index.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import { GAME_TITLE, type InitResponse } from '../shared/api';

function Splash() {
  const [d, setD] = useState<InitResponse | null>(null);
  useEffect(() => {
    fetch('/api/init')
      .then((r) => r.json())
      .then((j: InitResponse) => setD(j))
      .catch(() => {});
  }, []);
  return (
    <div className="splash">
      <div className="splash-top">
        <span className="pill">DAY {d?.dayNum ?? '·'}</span>
        <span className="pill pill-soft">{d ? `${d.players} played today` : 'loading…'}</span>
      </div>
      <h1 className="splash-title">{GAME_TITLE}</h1>
      <p className="splash-sub">Swipe to skip a stone across today's lake. Every player's stone stays on the water.</p>
      {d && <div className="keeper">{['🌤 CALM', '🌬 WINDY', '🦆 DUCK PARTY'][d.lake.variant] ?? ''} lake{d.lake.by ? ` · set by u/${d.lake.by}` : ''}</div>}
      <div className="board">
        {d && d.top.length > 0 ? (
          d.top.map((t, i) => (
            <div className="row" key={t.user}>
              <span className="medal">{['🥇', '🥈', '🥉'][i]}</span>
              <span className="who">u/{t.user}</span>
              <span className="pts">{t.score.toFixed(1)}m</span>
            </div>
          ))
        ) : (
          <div className="row empty">No stones on the lake yet. Be the first.</div>
        )}
        {d?.yesterdayChamp && (
          <div className="row champ">👑 Yesterday: u/{d.yesterdayChamp.user} · {d.yesterdayChamp.score.toFixed(1)}m</div>
        )}
      </div>
      <button className="play" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        🪨 SKIP A STONE
      </button>
      {d && d.best > 0 && <div className="mine">Your best today: {d.best.toFixed(1)}m{d.rank ? ` · #${d.rank}` : ''}{d.streak > 1 ? ` · 🔥${d.streak}` : ''}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
