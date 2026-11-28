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
      <p className="splash-sub">Flick the ball. Miss once, you're out. Today's players fly beside you as ghosts.</p>
      <div className="board">
        {d && d.top.length > 0 ? (
          d.top.map((t, i) => (
            <div className="row" key={t.user}>
              <span className="medal">{['🥇', '🥈', '🥉'][i]}</span>
              <span className="who">u/{t.user}</span>
              <span className="pts">{t.score}</span>
            </div>
          ))
        ) : (
          <div className="row empty">No shots yet today. Be the first ghost.</div>
        )}
        {d?.yesterdayChamp && (
          <div className="row champ">👑 Yesterday: u/{d.yesterdayChamp.user} · {d.yesterdayChamp.score}</div>
        )}
      </div>
      <button className="play" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        🏀 SHOOT
      </button>
      {d && d.best > 0 && <div className="mine">Your best today: {d.best}{d.rank ? ` · #${d.rank}` : ''}{d.streak > 1 ? ` · 🔥${d.streak}` : ''}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
