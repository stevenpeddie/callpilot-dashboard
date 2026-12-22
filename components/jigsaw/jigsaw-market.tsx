'use client';

import { useEffect, useState } from 'react';

const RING = 2 * Math.PI * 44;

/** Counts from 0 at speed. People who prefer less motion see the final figure. */
export function useCountUp(target: number) {
  const [shown, setShown] = useState(target);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(target); return; }
    let frame = 0;
    const started = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - started) / 450));
      setShown(Math.round(target * progress));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export function MarketDial({ name, percent }: { name: string; percent: number }) {
  const shown = useCountUp(percent);
  return <div className="jigsaw-dial"><span role="img" aria-label={`${name}: ${percent}% connected`}><i aria-hidden="true" />
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="44" strokeDasharray={`${(shown / 100) * RING} ${RING}`} /></svg>
    <b aria-hidden="true">{shown}</b></span><strong>{name}</strong></div>;
}

export interface TickerItem { name: string; value?: number; up?: boolean }
export function MarketTicker({ items }: { items: TickerItem[] }) {
  const row = (copy: number) => items.map((item) => <span key={`${copy}-${item.name}`} aria-hidden={copy > 0}>{item.name}
    {item.value !== undefined && <b>{item.value.toLocaleString('en-GB')}</b>}
    {item.up !== undefined && <i className={item.up ? 'up' : 'down'} role="img" aria-label={item.up ? 'Connected' : 'Not Connected'} />}</span>);
  return <div className="jigsaw-ticker"><div>{[0, 1].map(row)}</div></div>;
}

export interface MarketCall { started_at: string }
/** Calls per day, only for days the call list fully covers. */
export function callsPerDay(calls: MarketCall[], now = new Date()): { label: string; value: number }[] {
  const times = calls.map((call) => new Date(call.started_at).getTime()).filter(Number.isFinite);
  if (!times.length) return [];
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const today = day(now), first = day(new Date(Math.min(...times)));
  const start = new Date(Math.max(first.getTime(), new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29).getTime()));
  const counts = new Map<string, number>();
  times.forEach((time) => { const key = day(new Date(time)).toDateString(); counts.set(key, (counts.get(key) || 0) + 1); });
  const days = [];
  for (let date = start; date <= today; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) days.push({ label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: counts.get(date.toDateString()) || 0 });
  return days;
}

export function MarketChart({ calls }: { calls: MarketCall[] }) {
  const days = callsPerDay(calls);
  const total = useCountUp(days.reduce((sum, item) => sum + item.value, 0));
  if (days.length < 2) return null;
  const top = Math.max(4, ...days.map((item) => item.value)), step = 960 / (days.length - 1);
  const x = (index: number) => 10 + index * step, y = (value: number) => 150 - (value / top) * 130;
  const line = days.map((item, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(item.value).toFixed(1)}`).join('');
  const last = days.length - 1;
  return <section className="jigsaw-card jigsaw-market"><header><h2>Calls</h2><b>{total.toLocaleString('en-GB')}</b><span>{days[0].label} – {days[last].label}</span></header>
    <svg viewBox="0 0 980 200" preserveAspectRatio="none" role="img" aria-label={`Calls per day: ${days.map((item) => `${item.label} ${item.value}`).join(', ')}`}>
      {[0, .5, 1].map((part) => <line key={part} className="grid" x1="0" x2="980" y1={y(top * part)} y2={y(top * part)} />)}
      {days.map((item, index) => <rect key={item.label} x={x(index) - 3} y={198 - (item.value / top) * 36} width="6" height={(item.value / top) * 36} className={index && item.value < days[index - 1].value ? 'down' : 'up'}><title>{`${item.label}: ${item.value}`}</title></rect>)}
      <path className="area" d={`${line}L${x(last)} 150L${x(0)} 150Z`} /><path className="line" d={line} pathLength={1} />
    </svg></section>;
}
