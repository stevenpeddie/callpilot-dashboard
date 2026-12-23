'use client';

import { useEffect, useState } from 'react';
import { jigsaw } from '@/services/jigsaw-service';
import { JigsawInfo } from './jigsaw-info';

const KEY = 'emergency_forward_number';
/** Accept 07590 882626 as typed and save it as +447590882626. */
export function mobileNumber(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  return digits.startsWith('00') ? `+${digits.slice(2)}` : digits.startsWith('0') ? `+44${digits.slice(1)}` : digits;
}

export function EmergencyForwardingSettings() {
  const [number, setNumber] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState(''), [feedback, setFeedback] = useState('');
  useEffect(() => {
    let active = true;
    jigsaw<{ settings: Record<string, string> }>('settings/').then((data) => { if (active) setNumber(data.settings[KEY] || ''); }).catch((error) => { if (active) setFailure(error.message || 'Unable to load emergency forwarding.'); });
    return () => { active = false; };
  }, []);
  const save = async () => {
    setBusy(true); setFailure(''); setFeedback('');
    const value = mobileNumber(number || '');
    try { await jigsaw('settings/', 'PATCH', { settings: { [KEY]: value } }); setNumber(value); setFeedback(value ? 'Emergency forwarding is on.' : 'Emergency number removed.'); }
    catch (error) { setFailure((error as Error).message || 'Unable to save.'); } finally { setBusy(false); }
  };
  return <section className="jigsaw-card">
    <div className="jigsaw-card-header"><div><h2>Emergency Forwarding</h2><JigsawInfo>If CallPilot cannot ring any of your phones, the caller goes straight to this mobile. Normal call charges apply.</JigsawInfo></div></div>
    <div className="jigsaw-card-pad jigsaw-form">
      {number === null ? !failure && <p role="status">Loading…</p> : <>
        <label className="jigsaw-label">Emergency mobile<input type="tel" className="jigsaw-input" autoComplete="tel" placeholder="+447911123456" value={number} disabled={busy} onChange={(event) => setNumber(event.target.value)} /></label>
        <div><button type="button" className="jigsaw-btn jigsaw-btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button></div></>}
      {failure && <p role="alert" className="jigsaw-notice error">{failure}</p>}
      {feedback && <p role="status" className="jigsaw-notice">{feedback}</p>}
    </div>
  </section>;
}
