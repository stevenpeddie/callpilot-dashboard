'use client';

import { useState, type ReactNode } from 'react';

/** Guidance stays one tap away instead of filling the page. */
export function JigsawInfo({ label, children }: { label?: string; children: ReactNode }) {
  return <details className={`jigsaw-info${label ? ' labelled' : ''}`} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.open = false; }}>
    <summary aria-label={label || 'More information'}><i aria-hidden="true">i</i>{label}</summary>
    <div>{children}</div>
  </details>;
}

/** Shows one settings section at a time. Every section stays mounted, so unsaved entries are kept. */
export function JigsawSections({ label, items, open }: { label: string; /** Section to start on. */ open?: string; items: { name: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((item) => item.name === open)));
  return <><div className="jigsaw-sections" role="group" aria-label={label}>{items.map((item, index) => <button type="button" key={item.name} aria-pressed={index === active} onClick={() => setActive(index)}>{item.name}</button>)}</div>
    {items.map((item, index) => <div className="jigsaw-stack" key={item.name} hidden={index !== active}>{item.content}</div>)}</>;
}
