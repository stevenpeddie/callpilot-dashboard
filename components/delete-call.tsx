'use client';

import { useState } from 'react';
import { apiRequest, jigsaw } from '@/services/jigsaw-service';

/** Asks before deleting. A known caller can be deleted with all their calls; an unknown number loses every call with it. The server allows the owner only. */
export function DeleteCall({ uid, number, name, contactUid, onDone, onCancel }: { uid: string; number?: string; name?: string | null; contactUid?: string | null; onDone: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState('');
  const run = async (request: () => Promise<unknown>) => {
    setBusy(true); setFailure('');
    try { await request(); onDone(); }
    catch (error) { setFailure((error as Error).message); setBusy(false); }
  };
  const remove = (scope: 'call' | 'number') => run(() => apiRequest('/voice/api/calls/delete/', { method: 'POST', body: JSON.stringify({ call_uid: uid, scope }) }));
  const known = !!contactUid;
  return <div className="phone-delete" role="alertdialog" aria-label="Delete">
    <p>{known ? `Delete this call, or delete ${name || 'this contact'} and all their calls?` : `Delete this call, or every call with ${number || 'this caller'}?`}</p>
    {failure && <p className="phone-problem" role="alert">{failure}</p>}
    <div><button type="button" disabled={busy} onClick={() => remove('call')}>Delete Call</button>{known ? <button type="button" disabled={busy} onClick={() => run(() => jigsaw(`contacts/${encodeURIComponent(contactUid)}/`, 'DELETE'))}>Delete Contact</button> : number && <button type="button" disabled={busy} onClick={() => remove('number')}>Delete Number</button>}<button type="button" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </div>;
}
