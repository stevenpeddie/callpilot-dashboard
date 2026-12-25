'use client';

import { useState } from 'react';
import { apiRequest } from '@/services/jigsaw-service';

/** Asks before deleting a call, or every call with that number. The server allows the owner only. */
export function DeleteCall({ uid, number, name, onDone, onCancel }: { uid: string; number?: string; name?: string | null; onDone: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState('');
  const remove = async (scope: 'call' | 'number') => {
    setBusy(true); setFailure('');
    try { await apiRequest('/voice/api/calls/delete/', { method: 'POST', body: JSON.stringify({ call_uid: uid, scope }) }); onDone(); }
    catch (error) { setFailure((error as Error).message); setBusy(false); }
  };
  return <div className="phone-delete" role="alertdialog" aria-label="Delete call">
    <p>Delete this call, or every call with {number || 'this caller'}? They go from everyone&apos;s call list and voicemail. {name ? 'The contact is kept.' : ''}</p>
    {failure && <p className="phone-problem" role="alert">{failure}</p>}
    <div><button type="button" disabled={busy} onClick={() => remove('call')}>Delete Call</button>{number && <button type="button" disabled={busy} onClick={() => remove('number')}>Delete Number</button>}<button type="button" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </div>;
}
