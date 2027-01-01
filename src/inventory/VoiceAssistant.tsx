import { prepareVoice, voiceError } from "./voiceAudio";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  AudioLines,
  Send,
  ArrowLeft,
  ImagePlus,
  Trash2,
  PackagePlus,
  Check,
  Pencil,
  LoaderCircle,
  Camera,
} from "lucide-react";
import { getSupabaseClient } from "../supabase/client";
import {
  extractVoice,
  googleDraft,
  labels,
  valueOf,
  type Draft,
  type VoiceKey,
} from "./voiceDraft";
import type { Category } from "./CloudDetails";

import { GalleryEditor, type GalleryRef } from "./CloudGallery";
import type { RefObject } from "react";
import { Attributes, matchingCategories } from "./CloudAttributes";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";

const icon =
  "grid size-11 shrink-0 place-items-center rounded-full text-teal-800 hover:bg-teal-50 disabled:opacity-50";
const primary =
  "flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 font-semibold text-white disabled:opacity-50";
const bubble =
  "w-fit max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-100 bg-white px-4 py-3 shadow-sm";
function AudioNote({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  return (
    <audio
      className="h-11 min-w-0 flex-1"
      aria-label="Recorded voice note"
      src={url}
      controls
    />
  );
}
export function VoiceAssistant({
  actor,
  owner,
  categories,
  products,
  close,
  save,
  gallery,
  busy,
  setBusy,
  error,
  queued,
}: {
  actor: string;
  owner: boolean;
  categories: Category[];
  products: { name: string; sku: string }[];
  close: () => void;
  save: (fields: FormData, name: string, manual: boolean) => Promise<void>;
  gallery: RefObject<GalleryRef | null>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  error: string;
  queued: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [photos, count] = useState(0);
  const [approvedCategory, approveCategory] = useState<string>();
  const [editing, edit] = useState(false);
  const [seconds, tick] = useState(0);
  const [review, setReview] = useState<FormData>();
  const [manual, setManual] = useState(false);
  const [history, addHistory] = useState<
    { line: string; voice: boolean; prompt?: string }[]
  >([]);
  const [provider, setProvider] = useState<"gemini" | "whisper">();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/product-voice", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then(({ provider }) => {
        if (provider === "gemini" || provider === "whisper")
          setProvider(provider);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [audio, setAudio] = useState<Blob>();
  const [input, setInput] = useState("");
  const [message, say] = useState("");
  const [state, setState] = useState<
    "idle" | "starting" | "recording" | "sending"
  >("idle");
  const [draft, setDraft] = useState<Draft>();
  const [questions, ask] = useState<VoiceKey[]>([]);

  const question = questions[0];
  const mic = useRef<MediaRecorder | null>(null);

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
    const el = dialog.current!;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive.current = false;
      document.body.style.overflow = old;
      el.close();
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
      tick(0);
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
    if (!provider) {
      say(
        "Voice service not connected. Reopen Product chat when online or type the details.",
      );
      return;
    }
    setState("sending");
    say("");
    const abort = new AbortController();
    request.current = abort;
    const timeout = window.setTimeout(() => abort.abort(), 45000);
    try {
      const token = (await getSupabaseClient()?.auth.getSession())?.data.session
        ?.access_token;
      if (!token) {
        say(voiceError(401));
        return;
      }
      const result = await fetch(
        "/api/product-voice" + (question ? "?field=" + question : ""),
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "X-Voice-Provider": provider,
          },
          body: await prepareVoice(audio),
          signal: abort.signal,
        },
      );
      const data = await result.json().catch(() => null);
      if (!result.ok || typeof data?.text !== "string" || !data.text.trim()) {
        say(voiceError(result.status, data?.code));
        return;
      }
      if (
        provider === "gemini" &&
        (!data.fields || !Array.isArray(data.uncertain))
      ) {
        say(voiceError(503, "google"));
        return;
      }
      answer(
        false,
        data.text,
        true,
        provider === "gemini"
          ? googleDraft(data.fields, data.uncertain, owner)
          : undefined,
      );
      setAudio(undefined);
    } catch {
      say(
        abort.signal.aborted
          ? "Voice request timed out. Retry with a shorter note."
          : "Could not reach the voice service. Check your connection and retry.",
      );
    } finally {
      clearTimeout(timeout);
      setState("idle");
    }
  }
  const ready = !!draft && !question;
  const idle = state === "idle" && !busy;
  const prompt =
    question === "qty"
      ? "How many pieces are in stock? Say 0 for none or skip if unknown."
      : question
        ? "What is the " +
          labels[question].toLowerCase() +
          "? Give just the value."
        : undefined;
  function answer(
    skip = false,
    line = input,
    voice = false,
    parsed?: ReturnType<typeof googleDraft>,
  ) {
    say("");
    if (question) {
      const v = skip
        ? undefined
        : parsed
          ? parsed.draft[question]
          : valueOf(question, line);
      if (!v && !skip) {
        setInput(line);
        say("Please give just one value. Use digits for numbers.");
        return;
      }
      setDraft({ ...draft, [question]: v });
      ask(questions.slice(1));
    } else {
      const result = parsed ?? extractVoice(line, owner);
      setDraft(result.draft);
      ask(result.questions);
    }
    addHistory([...history, { line: skip ? "Not set" : line, voice, prompt }]);
    setInput("");
  }
  useEffect(() => {
    if (state !== "recording") return;
    const interval = window.setInterval(() => tick((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [state]);
  useEffect(() => {
    const el = feed.current!;
    if (editing) el.querySelector("form")?.scrollIntoView({ block: "start" });
    else el.scrollTop = el.scrollHeight;
  }, [
    history,
    photos,
    state,
    message,
    error,
    editing,
    review,
    approvedCategory,
    draft,
  ]);
  function leave() {
    if (busy) return;
    if (
      (photos || history.length || audio || input || !idle) &&
      !window.confirm("Discard this product chat?")
    )
      return;
    close();
  }
  const suggested = draft?.category?.trim().replace(/\s+/g, " ");
  const matches = matchingCategories(categories, suggested);
  const missing = !review && matches.length === 0 ? suggested : undefined;
  const pendingCategory = ready && missing && missing !== approvedCategory;
  const ambiguous = !review && matches.length > 1;
  const unknownCategory = pendingCategory || ambiguous;
  const value = (key: VoiceKey) =>
    review ? String(review.get(key) ?? "").trim() : (draft?.[key] ?? "");
  const productName = value("name");
  const duplicate = products.find(
    (p) =>
      normalizeProductNameKey(p.name) === normalizeProductNameKey(productName),
  );
  const category = review
    ? review.get("category") === "new"
      ? String(review.get("newCategory"))
      : categories.find((c) => c.id === review.get("category"))?.name
    : matches.length === 1
      ? matches[0].name
      : missing;
  function confirm() {
    if (
      !idle ||
      !photos ||
      !ready ||
      !productName ||
      duplicate ||
      unknownCategory
    )
      return;
    const fields = review ?? new FormData();
    if (!review) {
      if (missing) fields.set("newCategory", missing);
      for (const key of Object.keys(labels) as VoiceKey[]) {
        if (!owner && (key === "purchase" || key === "limit")) continue;
        fields.set(
          key,
          key === "category"
            ? missing
              ? "new"
              : (matches[0]?.id ?? "")
            : value(key),
        );
      }
    }
    void save(fields, productName, manual);
  }
  const picker = (camera: boolean) => (
    <label className={icon + " relative cursor-pointer overflow-hidden"}>
      {camera ? <Camera size={21} /> : <ImagePlus size={22} />}
      <input
        aria-label={camera ? "Take photo" : "Product photos"}
        className="absolute inset-0 size-full opacity-0"
        disabled={!idle}
        type="file"
        multiple={!camera}
        capture={camera ? "environment" : undefined}
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          void gallery.current?.addFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </label>
  );
  return (
    <dialog
      ref={dialog}
      aria-label="Product chat"
      onCancel={(e) => {
        // File-picker cancellation bubbles from the input inside this dialog.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave();
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-sm text-slate-900 backdrop:bg-slate-950/40 sm:h-[min(860px,92dvh)] sm:max-w-lg sm:rounded-3xl"
    >
      <div className="flex h-full flex-col bg-[#eff5f4] [overflow-wrap:anywhere]">
        <header className="flex shrink-0 items-center gap-2 bg-teal-800 px-2 pb-3 pt-[calc(12px+env(safe-area-inset-top))] text-white">
          <button
            type="button"
            aria-label="Close product chat"
            disabled={busy}
            onClick={leave}
            className="grid size-11 place-items-center rounded-full hover:bg-white/10"
          >
            <ArrowLeft size={22} />
          </button>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15">
            <PackagePlus size={21} />
          </span>
          <div className="mr-auto">
            <h1 className="text-base font-bold">Product chat</h1>
            <p className="text-xs text-teal-100">APARTS Marketing</p>
          </div>
        </header>
        <div
          ref={feed}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4"
        >
          <p className="text-center text-xs font-medium text-slate-500">
            New product
          </p>
          <div className={bubble}>
            <strong className="text-teal-800">Let’s add one product</strong>
            <p className="mt-1">
              Send one or more photos, then record a voice note in English or
              type the details.
            </p>
          </div>
          <fieldset disabled={!idle} className="min-w-0">
            <GalleryEditor
              actor={actor}
              ref={gallery}
              onBusy={setBusy}
              chatCount={count}
            />
          </fieldset>
          {!photos && (
            <div className="flex justify-center gap-3 py-2">
              <label className="relative flex min-h-12 cursor-pointer items-center gap-2 overflow-hidden rounded-full border border-teal-200 bg-white px-4 font-semibold text-teal-800">
                <ImagePlus size={19} />
                Choose photos
                <input
                  className="absolute inset-0 size-full opacity-0"
                  type="file"
                  aria-label="Choose photos"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!idle}
                  onChange={(e) => {
                    void gallery.current?.addFiles(
                      Array.from(e.target.files ?? []),
                    );
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
          {photos > 0 && (
            <div className={bubble}>
              What’s the name, price and stock?
              <p className="mt-2 border-l-2 border-teal-400 pl-2 text-xs leading-5 text-slate-600">
                “Fan motor, retail 500, wholesale 400, stock 10
                {owner ? ", low stock 3" : ""}.”
              </p>
            </div>
          )}
          {history.map((msg, i) => (
            <div key={i} className="space-y-3">
              {msg.prompt && <p className={bubble}>{msg.prompt}</p>}
              <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-tr-sm bg-teal-100 px-4 py-3 shadow-sm">
                {msg.voice && (
                  <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-teal-800">
                    <AudioLines size={16} />
                    Voice note
                  </span>
                )}
                {msg.line}
              </div>
            </div>
          ))}
          {prompt && (
            <p role="status" className={bubble}>
              {prompt}
            </p>
          )}
          {pendingCategory && (
            <div className={bubble}>
              <p role="status" className="font-semibold">
                Create “{missing}” as a new category?
              </p>
              <p className="mt-1 text-sm text-slate-600">
                It will be added when you confirm the product.
              </p>
              <button
                type="button"
                className={primary + " mt-3 w-full"}
                disabled={!idle}
                onClick={() => approveCategory(missing)}
              >
                Yes, create category
              </button>
              <button
                type="button"
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-200 font-semibold text-teal-800"
                disabled={!idle}
                onClick={() => {
                  setDraft({ ...draft, category: undefined });
                  edit(true);
                }}
              >
                Choose another category
              </button>
              <button
                type="button"
                className="min-h-11 w-full text-slate-600"
                disabled={!idle}
                onClick={() => setDraft({ ...draft, category: undefined })}
              >
                Leave uncategorized
              </button>
            </div>
          )}
          {ready && !pendingCategory && (
            <form
              hidden={!editing}
              className="space-y-3 rounded-2xl bg-white p-4 [&_label]:block"
              onSubmit={(e) => {
                e.preventDefault();
                setReview(new FormData(e.currentTarget));
                edit(false);
              }}
            >
              <h2 className="font-bold">Edit details</h2>
              <label>
                Product name
                <input
                  required
                  maxLength={160}
                  pattern=".*\S.*"
                  name="name"
                  defaultValue={draft?.name}
                  className="mt-1 block min-h-11 w-full rounded-xl border border-slate-200 px-3 text-base"
                />
              </label>
              <Attributes
                newCategory={missing}
                draft={draft}
                owner={owner}
                categories={categories}
              />
              <label>
                Stock tracking
                <select
                  className="block min-h-11 w-full rounded-xl border border-slate-200 px-2 text-base"
                  value={manual ? "manual" : "counted"}
                  onChange={(e) => setManual(e.target.value === "manual")}
                >
                  <option value="counted">Counted pieces</option>
                  <option value="manual">Manual status</option>
                </select>
              </label>
              {manual ? (
                <label>
                  Status
                  <select
                    name="level"
                    required
                    className="block min-h-11 w-full rounded-xl border border-slate-200 px-2 text-base"
                    defaultValue=""
                  >
                    <option value="">Choose status</option>
                    {["Out of Stock", "Very Low", "Low", "Medium", "High"].map(
                      (l) => (
                        <option key={l}>{l}</option>
                      ),
                    )}
                  </select>
                </label>
              ) : (
                <>
                  {(["qty", "limit"] as const).map((k) =>
                    k === "limit" && !owner ? null : (
                      <label key={k}>
                        {labels[k]}
                        <input
                          name={k}
                          type="number"
                          min="0"
                          max="2147483647"
                          inputMode="numeric"
                          defaultValue={draft?.[k]}
                          className="mt-1 block min-h-11 w-full rounded-xl border border-slate-200 px-3 text-base"
                        />
                      </label>
                    ),
                  )}
                </>
              )}
              <button type="submit" className={primary + " w-full"}>
                Update preview
              </button>
            </form>
          )}
          {ready && !pendingCategory && !editing && (
            <div className="space-y-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                Review product
              </h2>
              <strong className="block text-lg">{productName}</strong>
              <dl className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex justify-between gap-2">
                  <dt>Category</dt>
                  <dd className="min-w-0 text-right">
                    {category || "Uncategorized"}
                    {(missing || review?.get("category") === "new") && (
                      <span className="ml-2 text-xs font-semibold text-teal-700">
                        New
                      </span>
                    )}
                  </dd>
                </div>
                {(
                  ["retail", "wholesale", "purchase", "qty", "limit"] as const
                ).map((k) =>
                  (!owner && (k === "limit" || k === "purchase")) ||
                  (manual && (k === "limit" || k === "qty")) ? null : (
                    <div key={k} className="flex justify-between gap-2">
                      <dt>{labels[k]}</dt>
                      <dd className="font-semibold">
                        {value(k)
                          ? k === "qty" || k === "limit"
                            ? value(k) + " pcs"
                            : "₹" + Number(value(k)).toFixed(2)
                          : k === "qty"
                            ? "Unknown"
                            : "Not set"}
                      </dd>
                    </div>
                  ),
                )}
                {manual && (
                  <div>Stock status · {String(review?.get("level"))}</div>
                )}
              </dl>
              {unknownCategory && (
                <p className="text-amber-800">
                  Multiple categories match “{draft?.category}”. Choose one in
                  Edit details.
                </p>
              )}
              {duplicate && (
                <p role="alert" className="text-red-700">
                  Already in inventory · {duplicate.sku}
                </p>
              )}
              <p className="text-xs text-slate-600">
                {queued
                  ? "Confirmation adds this product to the sync queue."
                  : "Only confirmation saves this product."}
              </p>
            </div>
          )}
          {state === "sending" && (
            <p className={bubble} role="status">
              Reading voice note…
            </p>
          )}
          {(message || error) && (
            <p className="rounded-xl bg-white p-3 text-red-700" role="alert">
              {message || error}
            </p>
          )}
        </div>
        <footer className="shrink-0 bg-white px-2 pt-2 pb-[calc(10px+env(safe-area-inset-bottom))] shadow-[0_-1px_0_#dce7e5]">
          {pendingCategory ? null : ready && !editing ? (
            <div className="flex items-center gap-1">
              {picker(false)}
              <button
                disabled={!idle}
                type="button"
                className="flex min-h-12 items-center gap-1 px-2 font-semibold text-teal-800"
                onClick={() => edit(true)}
              >
                <Pencil size={16} />
                Edit details
              </button>
              <button
                type="button"
                className={primary + " flex-1"}
                disabled={
                  !idle ||
                  !photos ||
                  !productName ||
                  !!duplicate ||
                  !!unknownCategory
                }
                onClick={confirm}
              >
                {busy ? (
                  <LoaderCircle className="animate-spin" size={19} />
                ) : (
                  <Check size={17} />
                )}
                Confirm product
              </button>
            </div>
          ) : editing ? (
            <p className="p-2 text-center text-xs text-slate-600">
              Update the preview to return to chat.
            </p>
          ) : (
            <>
              {question && question !== "name" && (
                <button
                  disabled={!idle}
                  type="button"
                  className="min-h-11 px-3 font-semibold text-teal-700"
                  onClick={() => answer(true)}
                >
                  Skip this detail
                </button>
              )}
              <div className="flex items-center gap-1">
                {audio ? (
                  <>
                    <button
                      type="button"
                      disabled={!idle}
                      className={icon}
                      aria-label="Discard audio"
                      onClick={() => choose()}
                    >
                      <Trash2 size={20} />
                    </button>
                    <AudioNote blob={audio} />
                  </>
                ) : state === "recording" ? (
                  <p
                    role="status"
                    className="flex-1 px-3 font-semibold text-red-700"
                  >
                    ● Recording · 0:{String(seconds).padStart(2, "0")}
                  </p>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 items-center rounded-3xl bg-slate-100 px-0.5">
                      {picker(false)}
                      <input
                        type="text"
                        aria-label="Product message"
                        className="min-h-12 min-w-0 flex-1 bg-transparent text-base outline-none"
                        placeholder={question ? "Your answer" : "Message"}
                        value={input}
                        disabled={!idle}
                        maxLength={1000}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" &&
                            !e.nativeEvent.isComposing &&
                            photos &&
                            input.trim()
                          )
                            answer();
                        }}
                      />
                      {!input && picker(true)}
                    </div>
                    {!input && (
                      <label className={icon + " relative overflow-hidden"}>
                        <AudioLines size={21} />
                        <input
                          type="file"
                          aria-label="Voice note"
                          className="absolute inset-0 size-full opacity-0"
                          accept="audio/*"
                          disabled={!idle || !photos}
                          onChange={(e) => {
                            choose(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </>
                )}
                <button
                  type="button"
                  className={
                    "grid size-12 shrink-0 place-items-center rounded-full text-white disabled:opacity-50 " +
                    (state === "recording" ? "bg-red-600" : "bg-teal-700")
                  }
                  disabled={!photos || (!idle && state !== "recording")}
                  aria-label={
                    audio
                      ? "Send voice note"
                      : state === "recording"
                        ? "Stop recording"
                        : input.trim()
                          ? "Send message"
                          : "Record"
                  }
                  onClick={() => {
                    if (audio) void transcribe();
                    else if (state === "recording") stop();
                    else if (input.trim()) answer();
                    else void start();
                  }}
                >
                  {state === "sending" ? (
                    <LoaderCircle className="animate-spin" />
                  ) : audio || input.trim() ? (
                    <Send size={20} />
                  ) : state === "recording" ? (
                    <Square size={20} />
                  ) : (
                    <Mic size={22} />
                  )}
                </button>
              </div>
              <p className="mt-1 text-center text-[11px] text-slate-500">
                {photos
                  ? provider === "gemini"
                    ? "Google Gemini · 45s max · Avoid sensitive details"
                    : provider === "whisper"
                      ? "Send audio to Cloudflare AI · Up to 45 seconds"
                      : "Voice service not connected"
                  : "Attach photos first · One product per chat"}
              </p>
            </>
          )}
        </footer>
      </div>
    </dialog>
  );
}
