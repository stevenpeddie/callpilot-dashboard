"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, AudioLines, CircleCheck } from "lucide-react";
import { Message, secondaryButton } from "@/components/testing-screening/shared";
import { screening, type AssessmentResult, type AttemptDetail } from "./api";
import { muted, panel } from "./configuration";

function ScoreRing({ label, value, amber, green }: { label: string; value: number; amber: number; green: number }) {
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(value);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function animate(now) {
      const progress = Math.min(1, (now - start) / 600);
      setVisible(value * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(animate);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const color = value >= green ? "#059669" : value >= amber ? "#d97706" : "#dc2626";
  return <div className="flex flex-col items-center gap-3 p-2 text-center" role="img" aria-label={`${label}, ${value} out of 100`}>
    <div aria-hidden="true" className="relative grid aspect-square w-[min(32vw,9rem)] min-w-24 place-items-center rounded-full border border-gray-200 p-1.5 dark:border-gray-700">
      <div className="absolute inset-1.5 rounded-full opacity-30"
        style={{ background: `repeating-conic-gradient(${color} 0deg 1.2deg, transparent 1.2deg 9deg)` }} />
      <div className="relative grid aspect-square w-full place-items-center rounded-full bg-white p-2 dark:bg-gray-900">
        <div className="absolute inset-1 rounded-full" style={{ background: `conic-gradient(${color} ${visible}%, transparent ${visible}%)` }} />
        <div className="relative grid aspect-square w-full place-items-center rounded-full border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
          <span className="text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">{Math.round(visible)}<small className="ml-0.5 text-xs font-medium">%</small></span>
        </div>
      </div>
    </div>
    <span aria-hidden="true" className="text-sm font-medium">{label}</span>
  </div>;
}

function ScoreDisplay({ result }: { result: AssessmentResult }) {
  return <section className={panel} aria-label="Screening scores">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold">Assessment scores</h3>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200"><AlertCircle className="h-3.5 w-3.5" /> Human review required</span>
    </div>
    <div className="my-6 grid grid-cols-3 gap-1 sm:gap-4">
      <ScoreRing label="CV Match" value={result.cv_match} amber={result.amber_from} green={result.green_from} />
      <ScoreRing label="Call Assessment" value={result.call_assessment} amber={result.amber_from} green={result.green_from} />
      <ScoreRing label="Overall Score" value={result.overall} amber={result.amber_from} green={result.green_from} />
    </div>
    <p className={muted}>{result.summary}</p>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-400" aria-label="Score bands">
      <span><span className="mr-1 text-red-600">●</span> Red below {result.amber_from}</span>
      <span><span className="mr-1 text-amber-600">●</span> Amber from {result.amber_from}</span>
      <span><span className="mr-1 text-emerald-600">●</span> Green from {result.green_from}</span>
    </div>
  </section>;
}

function timestamp(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Results({ attempt, refresh }: { attempt: AttemptDetail; refresh: () => void }) {
  const [audioUrl, setAudioUrl] = useState("");
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const seek = useRef<number | null>(null);
  const mounted = useRef(true);
  const assessment = attempt.result;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  function playPosition() {
    if (audio.current && seek.current !== null) {
      audio.current.currentTime = seek.current / 1000;
      seek.current = null;
      void audio.current.play().catch(() => {});
    }
  }

  async function playAt(ms = 0) {
    setError("");
    seek.current = ms;
    if (audioUrl) { playPosition(); return; }
    if (loadingAudio) return;
    setLoadingAudio(true);
    try {
      const blob = await screening<Blob>(`attempts/${attempt.uid}/recording/`);
      if (mounted.current) setAudioUrl(URL.createObjectURL(blob));
    } catch {
      if (mounted.current) setError("Could not load the assessment recording.");
    } finally { if (mounted.current) setLoadingAudio(false); }
  }

  async function retry(action: string) {
    setBusy(true);
    setError("");
    try { await screening(`attempts/${attempt.uid}/`, "POST", { action }); refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not retry this assessment."); }
    finally { setBusy(false); }
  }

  const latencies = [...attempt.response_ms].sort((a, b) => a - b);
  const median = latencies.length ? latencies[Math.floor((latencies.length - 1) / 2)] : null;

  return <section className="min-w-0 space-y-4" aria-label="Assessment detail">
    <header className={panel}>
      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">{attempt.mode_label}</p>
      <h2 className="mt-1 text-xl font-semibold">{attempt.candidate_name || `Zoho application ${attempt.application_id}`}</h2>
      <p className={muted}>{attempt.vacancy_title} · {attempt.state_label}</p>
      {attempt.mode === "zoho" && <p className="mt-2 flex items-center gap-2 text-sm">
        {attempt.writeback === "saved" && <CircleCheck className="h-4 w-4 text-emerald-600" />}
        {attempt.writeback_label}
      </p>}
      {attempt.message && <p className="mt-2 text-sm">{attempt.message}</p>}
      {median !== null && <p className={`mt-2 ${muted}`}>Median answer-to-first-audio dispatch {(median / 1000).toFixed(2)} s · {latencies.length} measured turns</p>}
      {error && <div className="mt-3"><Message message={error} onClose={() => setError("")} /></div>}
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {attempt.can_retry_scoring && <button type="button" className={secondaryButton} disabled={busy} onClick={() => void retry("retry_scoring")}>Retry scoring</button>}
        {attempt.can_recheck_zoho && <button type="button" className={secondaryButton} disabled={busy} onClick={() => void retry("recheck_zoho")}>Recheck Zoho</button>}
        {attempt.recording_ready && !audioUrl && <button type="button" className={secondaryButton} disabled={loadingAudio} onClick={() => void playAt()}><AudioLines className="h-4 w-4" /> {loadingAudio ? "Loading…" : "Load recording"}</button>}
      </div>
      {audioUrl && <audio ref={audio} className="mt-3 w-full" controls src={audioUrl} onLoadedMetadata={playPosition} />}
    </header>
    {assessment && <ScoreDisplay result={assessment} />}
    {attempt.questions.length > 0 && <div className={panel}>
      <h3 className="text-lg font-semibold">Questions and answers <span className={muted}>· {attempt.questions.length} of 10</span></h3>
      <ol className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
        {attempt.questions.map((question) => <li className="space-y-2 py-3" key={question.number} id={`answer-${question.number}`}>
          <p className="text-sm font-semibold">{question.number}. {question.question}</p>
          {question.kind !== "question" && <p className={muted}>Contextual follow-up</p>}
          {question.interrupted && <p className={muted}>Applicant interrupted playback</p>}
          {question.answers.length === 0 && <p className={muted}>No answer captured</p>}
          {question.answers.map((answer, index) => <div key={index} className="flex items-start gap-3">
            <p className="flex-1 whitespace-pre-wrap text-sm">{answer.text}</p>
            {answer.recording_ms !== null && <button className="shrink-0 text-sm font-medium text-blue-700 dark:text-blue-300" type="button" onClick={() => void playAt(answer.recording_ms!)}>{timestamp(answer.recording_ms)}</button>}
          </div>)}
        </li>)}
      </ol>
    </div>}
    {assessment && <div className={panel}>
      <h3 className="text-lg font-semibold">Criterion evidence</h3>
      <div className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
        {assessment.criteria.map((item) => <details className="py-3" key={item.criterion_id} open={item.flags.length > 0 || undefined}>
          <summary className="cursor-pointer text-sm font-semibold capitalize">{item.label} <span className={muted}>· CV {item.cv_score} · Call {item.call_score}</span></summary>
          <div className="mt-2 space-y-1.5 text-sm">
            {item.flags.length > 0 && <p className="font-medium text-amber-800 dark:text-amber-300">{item.flags.join(" · ")}</p>}
            {item.cv_quote && <p><span className={muted}>CV evidence </span>“{item.cv_quote}”</p>}
            {item.answer_quote && <p><span className={muted}>Answer evidence </span>“{item.answer_quote}”</p>}
            {item.reason && <p>{item.reason}</p>}
            {item.question_number !== null && <a className="text-blue-700 dark:text-blue-300" href={`#answer-${item.question_number}`}>Question {item.question_number}</a>}
            {item.recording_ms !== null && <button className="ml-3 text-blue-700 dark:text-blue-300" type="button" onClick={() => void playAt(item.recording_ms!)}>Play {timestamp(item.recording_ms)}</button>}
          </div>
        </details>)}
      </div>
    </div>}
  </section>;
}
