import { useEffect, useRef, useState } from "react";
import { Mic, Square, AudioLines, Send } from "lucide-react";
import { getSupabaseClient } from "../supabase/client";
import {
  extractVoice,
  labels,
  valueOf,
  type Draft,
  type VoiceKey,
} from "./voiceDraft";
import type { Category } from "./CloudDetails";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 font-semibold text-teal-800 disabled:opacity-50";
export function VoiceAssistant({
  owner,
  categories,
  apply,
}: {
  owner: boolean;
  categories: Category[];
  apply: (draft: Draft) => void;
}) {
  const [language, setLanguage] = useState("ml");
  const [audio, setAudio] = useState<Blob>();
  const [input, setInput] = useState("");
  const [message, say] = useState("");
  const [state, setState] = useState<
    "idle" | "starting" | "recording" | "sending"
  >("idle");
  const [draft, setDraft] = useState<Draft>();
  const [questions, ask] = useState<VoiceKey[]>([]);
  const [history, addHistory] = useState<string[]>([]);
  const question = questions[0];
  const mic = useRef<MediaRecorder | null>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const alive = useRef(true);
  const timer = useRef<number>(0);
  const request = useRef<AbortController | null>(null);
  function stop() {
    clearTimeout(timer.current);
    const current = mic.current;
    if (current?.state === "recording") current.stop();
    current?.stream.getTracks().forEach((t) => t.stop());
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop();
      request.current?.abort();
    };
  }, []);
  function choose(blob?: Blob) {
    setAudio(undefined);
    say("");
    if (!blob) return;
    if (!blob.size || blob.size > 1500000) {
      say("Choose a short audio note under 1.5 MB.");
      return;
    }
    setAudio(blob);
  }
  async function start() {
    setState("starting");
    say("");
    let stream: MediaStream | undefined;
    try {
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia)
        throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      mic.current = recorder;
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        clearTimeout(timer.current);
        if (alive.current) {
          choose(
            new Blob(parts, { type: recorder.mimeType || parts[0]?.type }),
          );
          setState("idle");
        }
      };
      recorder.onerror = () => stop();
      recorder.start();
      setState("recording");
      timer.current = window.setTimeout(stop, 45000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      setState("idle");
      say("Microphone unavailable. Choose an audio file or type below.");
    }
  }
  async function transcribe() {
    if (!audio || state !== "idle") return;
    setState("sending");
    say("");
    const abort = new AbortController();
    request.current = abort;
    const timeout = window.setTimeout(() => abort.abort(), 45000);
    try {
      const token = (await getSupabaseClient()?.auth.getSession())?.data.session
        ?.access_token;
      if (!token) throw Error();
      const result = await fetch("/api/product-voice?language=" + language, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: audio,
        signal: abort.signal,
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (!data.text) throw Error();
      setInput((v) => [v, data.text].filter(Boolean).join(" "));
      setAudio(undefined);
      text.current?.focus();
    } catch {
      say(
        "Could not transcribe. Check your connection and audio type, or type the details below.",
      );
    } finally {
      clearTimeout(timeout);
      setState("idle");
    }
  }
  function answer(skip = false) {
    say("");
    if (question) {
      const val = skip ? undefined : valueOf(question, input);
      if (!val && !skip) {
        say("Please enter one clear value. Use digits for numbers.");
        return;
      }
      setDraft({ ...draft, [question]: val });
      ask(questions.slice(1));
    } else {
      const result = extractVoice(input, owner);
      setDraft(result.draft);
      ask(result.questions);
    }
    addHistory([...history, skip ? "Not set" : input]);
    setInput("");
    setAudio(undefined);
  }
  const ready = draft && !question;
  const idle = state === "idle";
  return (
    <div className="space-y-3">
      <div className="rounded-2xl rounded-tl-sm bg-teal-50 p-3 text-teal-950">
        <strong>Product assistant</strong>
        <p className="mt-1">
          Add a photo and describe one product. Say the name first, then label
          each value.
        </p>
        <p className="mt-2 text-xs leading-5">
          “Fan motor, retail 500, wholesale 400, stock 10
          {owner ? ", low stock 3" : ""}.”
        </p>
      </div>
      {history.map((line, i) => (
        <p className="ml-6 rounded-xl rounded-tr-sm bg-slate-100 p-3" key={i}>
          {line}
        </p>
      ))}
      {draft && (
        <dl className="space-y-1 rounded-xl border border-slate-200 p-3">
          {(Object.keys(labels) as VoiceKey[]).map((k) =>
            !owner && (k === "limit" || k === "purchase") ? null : (
              <div className="flex justify-between gap-3" key={k}>
                <dt className="text-slate-600">{labels[k]}</dt>
                <dd className="min-w-0 text-right font-semibold">
                  {draft[k] ?? (questions.includes(k) ? "Check" : "Not set")}
                </dd>
              </div>
            ),
          )}
        </dl>
      )}
      {ready ? (
        <>
          <p className="text-xs text-slate-600">
            Check all values on the next screen.{" "}
            {draft.category &&
            !categories.some(
              (c) => c.name.toLowerCase() === draft.category?.toLowerCase(),
            )
              ? "Choose or create the category there."
              : ""}
          </p>
          <button
            type="button"
            className="min-h-12 w-full rounded-xl bg-teal-700 font-semibold text-white"
            onClick={() => apply(draft)}
          >
            Review & edit
          </button>
          <button
            type="button"
            className={button}
            onClick={() => {
              setDraft(undefined);
              setInput(history[0]);
              addHistory([]);
            }}
          >
            Revise description
          </button>
        </>
      ) : (
        <>
          {question && (
            <p
              role="status"
              className="rounded-xl bg-amber-50 p-3 text-amber-900"
            >
              {question === "qty"
                ? "How many pieces are in stock? Use 0 for none or skip if unknown."
                : "Please clarify: " +
                  labels[question] +
                  ". Give just the value."}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Voice language"
              className="min-h-11 rounded-xl border border-slate-200 px-2"
              value={language}
              disabled={!idle}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="ml">Malayalam</option>
              <option value="en">English</option>
            </select>
            <button
              type="button"
              disabled={!idle && state !== "recording"}
              className={button}
              onClick={state === "recording" ? stop : start}
            >
              {state === "recording" ? (
                <>
                  <Square size={15} />
                  Stop recording
                </>
              ) : (
                <>
                  <Mic size={17} />
                  Record
                </>
              )}
            </button>
            <label className={button + " relative overflow-hidden"}>
              <AudioLines size={17} />
              Audio file
              <input
                aria-label="Voice note"
                type="file"
                accept="audio/*"
                disabled={!idle}
                className="absolute inset-0 w-full opacity-0"
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="text-xs text-slate-600">
            Up to 45 seconds. Transcribe sends only audio to Cloudflare AI.
            Avoid private information. You can also type.
          </p>
          {audio && (
            <div className="flex flex-wrap gap-2">
              <button
                className={button}
                disabled={!idle}
                type="button"
                onClick={transcribe}
              >
                {state === "sending" ? "Transcribing…" : "Transcribe"}
              </button>
              <button
                type="button"
                disabled={!idle}
                className={button}
                onClick={() => choose()}
              >
                Discard audio
              </button>
            </div>
          )}
          <textarea
            disabled={!idle}
            aria-label="Product message"
            ref={text}
            rows={3}
            className="w-full rounded-xl border border-slate-300 p-3 text-base"
            maxLength={1000}
            placeholder={
              question ? labels[question] : "Type or transcribe a voice note"
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          {message && (
            <p role="alert" className="text-red-700">
              {message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {question && question !== "name" && (
              <button
                type="button"
                disabled={!idle}
                className={button}
                onClick={() => answer(true)}
              >
                Skip
              </button>
            )}
            <button
              type="button"
              disabled={!idle || !input.trim() || !!audio}
              onClick={() => answer()}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-2 font-semibold text-white disabled:opacity-50"
            >
              <Send size={17} />
              {question ? "Answer" : "Read details"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
