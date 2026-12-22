'use client';

import { JigsawInfo } from './jigsaw-info';
import Link from 'next/link';
import { CalendarDays, MessageCircle } from 'lucide-react';

const ROOT = '/dashboard/ai-jigsaw';

/** Entry points for existing chat-driven workflows and appointment call flows. */
export function JigsawConnectionGuide({ kind }: { kind: 'agents' | 'calendar' }) {
  const calendar = kind === 'calendar';
  const Icon = calendar ? CalendarDays : MessageCircle;
  return <div className="jigsaw-stack">
    <section className="jigsaw-card jigsaw-card-pad jigsaw-form">
      <div className="jigsaw-inline"><Icon size={20} aria-hidden="true" /><h2>{calendar ? 'Appointment And Booking Flows' : 'Chat-Driven Workflows'}</h2><JigsawInfo>{calendar
        ? 'Choose an appointment and booking flow from AI Calls, then connect it to your business and complete its calendar requirements. The overview shows Connected when an appointment flow is active for your business.'
        : 'Use the CallPilot MCP connection in ChatGPT or Claude to work with your connected business accounts. The overview shows Connected when your business has an active chat connection. AI provider keys are configured separately.'}</JigsawInfo></div>
      <div className="jigsaw-inline">
        {calendar ? <Link className="jigsaw-btn jigsaw-btn-primary" href="/dashboard/ai-call-flow-options">Open AI Calls</Link>
          : <Link className="jigsaw-btn jigsaw-btn-primary" href={`${ROOT}/ai`}>Manage AI Providers</Link>}
        <Link className="jigsaw-btn" href={`${ROOT}/automations`}>Manage Automations</Link>
        <Link className="jigsaw-btn" href={`${ROOT}/setup`}>Setup Guide</Link>
      </div>
    </section>
    {!calendar && <section className="jigsaw-card jigsaw-card-pad jigsaw-form">
      <h2>Connect ChatGPT Or Claude</h2>
      <ol className="jigsaw-connection-steps">
        <li>Connect your business accounts.</li>
        <li>Add the CallPilot MCP server in your chat app.</li>
        <li>Sign in as Owner or Administrator.</li>
        <li>Ask for a report or action.</li>
      </ol>
      <JigsawInfo label="Guide">Each service uses the access approved for your business. Saving an AI API key does not connect a ChatGPT or Claude chat account.</JigsawInfo>
    </section>}
  </div>;
}
