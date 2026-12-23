'use client';

import { useEffect, useState } from 'react';
import { jigsaw } from '@/services/jigsaw-service';

const READ_EVENT = 'callpilot:messages-read';

/** New WhatsApp and SMS messages for this person. Stays at nought with an older server that does not count them. */
export function useNewMessages() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true, inFlight = false;
    const load = async () => {
      if (inFlight || document.visibilityState !== 'visible') return;
      inFlight = true;
      try { const data = await jigsaw<{ unread_count?: number }>('conversations/?limit=1'); if (active) setCount(Number(data?.unread_count) || 0); }
      catch { /* The Messages tab shows its own error. */ }
      finally { inFlight = false; }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    document.addEventListener('visibilitychange', load);
    window.addEventListener(READ_EVENT, load);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', load); window.removeEventListener(READ_EVENT, load); };
  }, []);
  return count;
}

/** Tell the server this person has seen a conversation up to a message. */
export async function markConversationRead(conversationNumber: string, messageUid: string) {
  try { await jigsaw('conversations/', 'POST', { conversation_number: conversationNumber, through_message_uid: messageUid }); window.dispatchEvent(new Event(READ_EVENT)); }
  catch { /* It stays marked as new and is tried again next time it is opened. */ }
}
