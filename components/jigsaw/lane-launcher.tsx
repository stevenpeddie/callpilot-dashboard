'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/services/jigsaw-service';

type Handoff = { action: string; ticket: string };

/** Separate applications share CallPilot authentication through a one-use POST. */
export function LaneLauncher({ lane }: { lane: 'sales' | 'tender' }) {
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    apiRequest<Handoff>('/lanes/auth/launch/', {
      method: 'POST', body: JSON.stringify({ lane }),
    }).then(handoff => {
      if (!active) return;
      const action = new URL(handoff.action);
      if (!['http:', 'https:'].includes(action.protocol)) throw new Error('Invalid lane sign-in destination.');
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = action.href;
      const input = document.createElement('input');
      input.type = 'hidden'; input.name = 'ticket'; input.value = handoff.ticket;
      form.append(input); document.body.append(form); form.submit(); form.remove();
    }).catch(reason => { if (active) setError(reason.message || 'Unable to open the lane.'); });
    return () => { active = false; };
  }, [lane, attempt]);
  const name = lane === 'sales' ? 'Sales Lane' : 'Tender Lane';
  return <section className="jigsaw-card jigsaw-card-pad" aria-live="polite">
    <h1>{name}</h1>
    <p>{error || `Opening ${name} with your CallPilot sign-in…`}</p>
    {error && <button className="jigsaw-btn" onClick={() => setAttempt(value => value + 1)}>Try again</button>}
  </section>;
}
