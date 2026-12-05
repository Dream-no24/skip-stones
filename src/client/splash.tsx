import './index.css';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import { GAME_TITLE, type InitResponse } from '../shared/api';

// Same palettes as the game (calm, windy, duck party)
const PALETTES = [
  { sky: ['#F6D9B8', '#E9B7B0', '#B9B3D6'], sun: '#FFF1D6', hills: ['#C9B6CF', '#9C8FB4', '#6F6A93'], water: ['#8FA3C2', '#5E7898', '#3A4F6E', '#24324A'] },
  { sky: ['#DCE7E4', '#B5CBCB', '#93AEB2'], sun: '#F4F7F2', hills: ['#9DB5B3', '#748F90', '#4F6A6E'], water: ['#7E9DA3', '#58787F', '#3B5960', '#26404A'] },
  { sky: ['#FBE7B5', '#F3C58A', '#E7A774'], sun: '#FFF4D2', hills: ['#D9A57C', '#B07A5E', '#7E5A4E'], water: ['#5E9AA0', '#3F7F8C', '#2C6070', '#1D4352'] },
] as const;
const INK = '#2A2F3A';
const LIGHT = '#FFF8F1';

// a believable skip path when the best run's touch points are missing
function fallbackSkips(dist: number): number[] {
  const xs: number[] = [];
  let x = 0, hop = Math.max(6, dist * 0.13);
  while (x + hop < dist && xs.length < 30) { x += hop; xs.push(x); hop *= 0.86; }
  xs.push(dist);
  return xs;
}

function drawLake(cv: HTMLCanvasElement, variant: number, best: number, skipXs: number[]): { endX: number; wy: number } | null {
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const x = cv.getContext('2d');
  if (!x) return null;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const P = PALETTES[variant] ?? PALETTES[0];
  const wy = H * 0.6;
  const g = x.createLinearGradient(0, 0, 0, wy);
  g.addColorStop(0, P.sky[0]); g.addColorStop(0.6, P.sky[1]); g.addColorStop(1, P.sky[2]);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // sun on the left, away from the finish flag
  const sunX = W * 0.26, sunY = wy - 78;
  x.fillStyle = P.sun; x.globalAlpha = 0.25; x.beginPath(); x.arc(sunX, sunY, 70, 0, 6.28); x.fill();
  x.globalAlpha = 0.95; x.beginPath(); x.arc(sunX, sunY, 30, 0, 6.28); x.fill(); x.globalAlpha = 1;
  const hill = (col: string, base: number, a1: number, a2: number, f1: number, f2: number, ph: number) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, wy);
    for (let sx = 0; sx <= W + 20; sx += 12) x.lineTo(sx, wy - base - Math.sin(sx * f1 + ph) * a1 - Math.cos(sx * f2) * a2);
    x.lineTo(W, wy); x.closePath(); x.fill();
  };
  hill(P.hills[0], 62, 26, 12, 0.008, 0.017, 0.7);
  hill(P.hills[1], 34, 18, 9, 0.012, 0.026, 2.1);
  hill(P.hills[2], 14, 10, 5, 0.02, 0.04, 1.5);
  const wg = x.createLinearGradient(0, wy, 0, H);
  wg.addColorStop(0, P.water[0]); wg.addColorStop(0.35, P.water[1]); wg.addColorStop(0.7, P.water[2]); wg.addColorStop(1, P.water[3]);
  x.fillStyle = wg; x.fillRect(0, wy, W, H - wy);
  x.fillStyle = P.sun;
  for (let i = 0; i < 7; i++) { x.globalAlpha = 0.45 - i * 0.05; x.fillRect(sunX - 26 + i * 3, wy + 8 + i * 9, 52 - i * 6, 2); }
  x.globalAlpha = 1;
  if (!(best > 0)) return { endX: W * 0.85, wy };
  // today's best throw, start to finish
  const pts = (skipXs.length ? skipXs : fallbackSkips(best)).filter((v) => v > 0 && v <= best + 0.5);
  if (pts[pts.length - 1] !== best) pts.push(best);
  const x0 = -14, x1 = W * 0.85;
  const map = (m: number) => x0 + (m / best) * (x1 - x0);
  x.strokeStyle = LIGHT; x.lineWidth = 3.2; x.lineCap = 'round'; x.setLineDash([2, 6]);
  x.beginPath(); x.moveTo(map(0), wy - 70);
  let prev = 0;
  for (const m of pts) { const a = map(prev), b = map(m), h = Math.max(5, (b - a) * 0.75); x.quadraticCurveTo((a + b) / 2, wy - h * 2, b, wy); prev = m; }
  x.stroke(); x.setLineDash([]);
  x.lineWidth = 2.2; x.globalAlpha = 0.75;
  for (const m of pts) { x.beginPath(); x.ellipse(map(m), wy + 2, 12, 3.6, 0, 0, 6.28); x.stroke(); }
  x.globalAlpha = 1;
  const ex = map(best);
  x.fillStyle = INK; x.beginPath(); x.ellipse(ex, wy - 3, 10, 4.2, 0, 0, 6.28); x.fill();
  x.strokeStyle = LIGHT; x.lineWidth = 2.5; x.beginPath(); x.moveTo(ex, wy - 4); x.lineTo(ex, wy - 44); x.stroke();
  x.fillStyle = LIGHT; x.beginPath(); x.moveTo(ex, wy - 44); x.lineTo(ex - 18, wy - 38); x.lineTo(ex, wy - 32); x.fill();
  return { endX: ex, wy };
}

function Splash() {
  const [d, setD] = useState<InitResponse | null>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [flag, setFlag] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    fetch('/api/init')
      .then((r) => r.json())
      .then((j: InitResponse) => setD(j))
      .catch(() => {});
  }, []);
  const variant = d?.lake.variant ?? 0;
  const best = d?.top[0]?.score ?? 0;
  const bestUser = d?.top[0]?.user ?? '';
  const skipXs = d?.bestRun?.data?.skipXs ?? [];
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const paint = () => { const r = drawLake(cv, variant, best, skipXs); setFlag(r && best > 0 ? { x: r.endX, y: r.wy } : null); };
    paint();
    const ro = new ResizeObserver(paint); ro.observe(cv);
    return () => ro.disconnect();
  }, [variant, best, skipXs.join(',')]);

  const lakeNo = d ? `Lake #${d.dayNum}` : 'Lake';
  const players = d?.players ?? 0;
  const meta = !d ? '' : best > 0
    ? `${lakeNo}, best ${Math.round(best)} m, ${players} ${players === 1 ? 'player' : 'players'}`
    : `${lakeNo}, no stones yet`;
  const isMe = Boolean(d && bestUser && d.username === bestUser);
  const isOld = Boolean(d && d.postDay && d.postDay !== d.dayNum);
  const ord = (n: number) => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };
  const streak = d?.streak ?? 0;
  const played = Boolean(d?.played);
  const base = !d ? '' : best <= 0 ? 'Be the first to skip today.' : isMe ? 'You lead today. Hold it?' : `Pass u/${bestUser}?`;
  const line = played && d?.rank ? `You are ${ord(d.rank)} of ${players} today.` : base;
  const sub = !d ? '' : played ? (streak > 1 ? `${streak}-day streak. New lake tomorrow.` : 'New lake tomorrow.') : streak > 0 ? `Your ${streak}-day streak is waiting.` : '';

  return (
    <div className="card">
      <canvas ref={cvRef} className="lake" aria-hidden="true" />
      <h1 className="title">{GAME_TITLE}</h1>
      <p className="meta">{meta}</p>
      {flag && <div className="dist" style={{ left: flag.x, top: flag.y + 12 }}>{Math.round(best)} m</div>}
      {isOld && d && <p className="line" style={{ top: 98, bottom: 'auto', opacity: 0.85, fontSize: 14, color: 'var(--ink)' }}>{`This is post #${d.postDay}. You will throw on today's lake #${d.dayNum}.`}</p>}
      <p className="line">{line}{sub && <><br /><span style={{ opacity: 0.85, fontWeight: 600 }}>{sub}</span></>}</p>
      <button className="cta" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>Throw</button>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
