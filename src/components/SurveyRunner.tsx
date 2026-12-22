"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Star, Send } from "lucide-react";

interface Question {
  id: string;
  type: string; // short_text | long_text | single_choice | multi_choice | rating | nps | scale
  question: string;
  helpText: string | null;
  required: boolean;
  options: string | null; // JSON array
  minValue: number | null;
  maxValue: number | null;
  minLabel: string | null;
  maxLabel: string | null;
}

interface Survey {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverEmoji: string | null;
  thanksMessage: string | null;
  questions: Question[];
}

type AnswerValue =
  | { type: "text"; value: string }
  | { type: "num"; value: number }
  | { type: "single"; value: string }
  | { type: "multi"; value: string[] };

interface Props {
  survey: Survey;
  requireName: boolean; // when survey is anonymous, ask for optional name
}

export default function SurveyRunner({ survey, requireName }: Props) {
  // Steps: 0 = cover, 1..N = questions, N+1 = optional name, N+2 = done
  const totalQuestions = survey.questions.length;
  const nameStepIndex = requireName ? totalQuestions + 1 : -1;
  const totalSteps = totalQuestions + (requireName ? 2 : 1) + 1; // +1 cover, +1 done
  const [alreadyAnswered, setAlreadyAnswered] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(`survey_done_${survey.slug}`)) {
        setAlreadyAnswered(true);
      }
    } catch {}
  }, [survey.slug]);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<"f" | "b">("f");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Tabbar morph: group questions into visible tabs (max 5 for UI). Here
  // we use 3 virtual phases: Intro · Preguntas · Enviar.
  const phases = useMemo(() => {
    return [
      { key: "intro", label: "Intro", test: () => step === 0 },
      {
        key: "preguntas",
        label: "Preguntas",
        test: () => step > 0 && step <= totalQuestions,
      },
      {
        key: "enviar",
        label: "Enviar",
        test: () =>
          step > totalQuestions && step < totalSteps - 1,
      },
    ];
  }, [step, totalQuestions, totalSteps]);
  const activePhase = phases.findIndex((p) => p.test());

  const tabBarRef = useRef<HTMLDivElement>(null);

  // Position the morphing pill under the active tab
  useEffect(() => {
    const el = tabBarRef.current;
    if (!el) return;
    const btns = el.querySelectorAll<HTMLButtonElement>("[data-tab]");
    const active = btns[Math.max(0, activePhase)];
    if (!active) return;
    const barRect = el.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    el.style.setProperty("--pill-x", `${rect.left - barRect.left - 4}px`);
    el.style.setProperty("--pill-w", `${rect.width}px`);
  }, [activePhase, step]);

  const progress = done ? 1 : step / Math.max(1, totalSteps - 1);

  function setProgressVar() {
    document.documentElement.style.setProperty("--p", String(progress));
  }
  useEffect(setProgressVar, [progress]);

  // Mobile UX: scroll al top al cambiar de pregunta para que el usuario
  // siempre vea la pregunta completa y no se quede medio tapada bajo
  // el header fijo.
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const current =
    step > 0 && step <= totalQuestions ? survey.questions[step - 1] : null;

  function currentHasAnswer(): boolean {
    if (!current) return true;
    const a = answers[current.id];
    if (!a) return false;
    if (a.type === "text") {
      // Firma: exige prefijo ACCEPTED| y un data URL válido
      if (current.type === "signature") {
        return a.value.startsWith("ACCEPTED|data:image/png;base64,");
      }
      return a.value.trim().length > 0;
    }
    if (a.type === "num") return typeof a.value === "number" && !isNaN(a.value);
    if (a.type === "single") return a.value.length > 0;
    if (a.type === "multi") return a.value.length > 0;
    return false;
  }

  const blockedByRequired = !!(current && current.required && !currentHasAnswer());

  function next() {
    if (blockedByRequired) {
      setSubmitError("Esta pregunta es obligatoria");
      return;
    }
    setSubmitError(null);
    setDir("f");
    setStep((s) => Math.min(s + 1, totalSteps - 1));
  }
  function prev() {
    setSubmitError(null);
    setDir("b");
    setStep((s) => Math.max(0, s - 1));
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        clientName: clientName.trim() || null,
        clientPhone: clientPhone.trim() || null,
        answers: survey.questions.map((q) => {
          const a = answers[q.id];
          if (!a) return { questionId: q.id };
          if (a.type === "text") return { questionId: q.id, valueText: a.value };
          if (a.type === "num") return { questionId: q.id, valueNum: a.value };
          if (a.type === "single")
            return { questionId: q.id, valueText: a.value };
          return { questionId: q.id, valueJson: a.value };
        }),
      };
      const res = await fetch(`/api/encuestas/${survey.slug}/respuestas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) {
        setSubmitError(
          "Ya respondiste esta encuesta antes. Solo se puede contestar una vez."
        );
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? "error");
      }
      // Marca localmente para evitar re-envíos accidentales
      try {
        localStorage.setItem(`survey_done_${survey.slug}`, String(Date.now()));
      } catch {}
      setDone(true);
      setStep(totalSteps - 1);
      launchConfetti();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "error";
      setSubmitError(
        msg === "missing_required"
          ? "Faltan preguntas obligatorias"
          : "No pudimos enviar. Intenta de nuevo."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function updateAnswer(q: Question, v: AnswerValue) {
    setAnswers((prev) => ({ ...prev, [q.id]: v }));
    setSubmitError(null);
    // Haptic sutil al tocar opción discreta (choice, rating, scale) en
    // dispositivos con vibrate(). iOS ignora, Android vibra 8ms.
    try {
      if (
        typeof navigator !== "undefined" &&
        "vibrate" in navigator &&
        (v.type === "single" || v.type === "multi" || v.type === "num")
      ) {
        navigator.vibrate(8);
      }
    } catch {}
  }

  if (alreadyAnswered) {
    return (
      <div className="survey-shell text-white grid place-items-center p-8">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/40">
            <Check className="h-10 w-10 text-emerald-400" strokeWidth={2.5} />
          </div>
          <h2 className="text-[32px] sm:text-[42px] font-semibold tracking-tight">
            Ya respondiste
          </h2>
          <p className="mt-5 text-white/70 leading-relaxed">
            Esta encuesta ya fue contestada desde este dispositivo. Si crees que es un error, contacta al coach.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="survey-shell text-white">
      <div className="survey-progress" />

      {/* Top bar: title + morphing tab bar */}
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-10">
        <div className="mx-auto flex max-w-xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-widest text-white/50">
              LM Sport Gym
            </p>
            <h1 className="truncate text-sm font-semibold">{survey.title}</h1>
          </div>
          <div className="tabbar self-start sm:self-auto" ref={tabBarRef}>
            {phases.map((p, i) => (
              <button
                key={p.key}
                data-tab={p.key}
                data-active={i === activePhase}
                className="tab-btn"
                onClick={() => {
                  if (p.key === "intro") {
                    setDir("b");
                    setStep(0);
                  } else if (p.key === "preguntas" && totalQuestions > 0) {
                    setDir(step > totalQuestions ? "b" : "f");
                    setStep(Math.min(1, totalQuestions));
                  } else if (p.key === "enviar") {
                    const target = nameStepIndex > 0 ? nameStepIndex : totalSteps - 2;
                    setDir("f");
                    setStep(target);
                  }
                }}
                type="button"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Stage */}
      <main className="relative mx-auto flex min-h-[calc(100dvh-240px)] max-w-xl flex-col justify-center px-4 py-6 sm:px-8 sm:py-10">
        <div
          key={step}
          className={`stage ${dir === "f" ? "stage-enter-forward" : "stage-enter-backward"}`}
        >
          {step === 0 && (
            <Cover survey={survey} onStart={next} />
          )}

          {current && (
            <QuestionStage
              q={current}
              value={answers[current.id]}
              onChange={(v) => updateAnswer(current, v)}
              index={step}
              total={totalQuestions}
            />
          )}

          {step === nameStepIndex && (
            <NameStage
              name={clientName}
              phone={clientPhone}
              setName={setClientName}
              setPhone={setClientPhone}
            />
          )}

          {step === totalSteps - 1 && (
            <Done
              thanks={survey.thanksMessage ?? "¡Gracias por tu tiempo!"}
              success={done}
            />
          )}
        </div>
      </main>

      {/* Nav bar: no en la portada (el Cover tiene su propio "Comenzar") */}
      {!done && step > 0 && step < totalSteps - 1 && (
        <footer
          className="sticky bottom-0 bg-gradient-to-t from-black/80 via-black/60 to-transparent backdrop-blur-xl px-4 pt-3 sm:px-8"
          style={{
            paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
          }}
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            {step > 0 ? (
              <button
                onClick={prev}
                className="inline-flex h-11 items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm font-medium text-white/80 backdrop-blur-xl hover:bg-white/[0.08] active:scale-[0.97] transition"
              >
                <ArrowLeft className="h-4 w-4" />
                Atrás
              </button>
            ) : (
              <span />
            )}

            {submitError && (
              <span className="text-xs text-rose-300">{submitError}</span>
            )}

            {step === totalSteps - 2 ? (
              <button
                onClick={submit}
                disabled={submitting}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-orange-500 px-5 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.6)] hover:bg-orange-500/90 active:scale-[0.97] transition disabled:opacity-60"
              >
                {submitting ? "Enviando…" : "Enviar"}
                <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            ) : (
              <button
                onClick={next}
                disabled={blockedByRequired}
                className={`group inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition ${
                  blockedByRequired
                    ? "bg-white/10 text-white/40 cursor-not-allowed"
                    : "bg-orange-500 text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.6)] hover:bg-orange-500/90 active:scale-[0.97]"
                }`}
                title={blockedByRequired ? "Responde para continuar" : undefined}
              >
                {step === 0 ? "Comenzar" : "Siguiente"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}

function Cover({ survey, onStart }: { survey: Survey; onStart: () => void }) {
  const words = survey.title.split(/\s+/);
  const afterTitle = words.length + 1;
  return (
    <div className="text-center">
      {survey.coverEmoji && (
        <div
          className="text-7xl sm:text-8xl mb-6 animate-float q-word"
          style={{ ["--i" as string]: 0 }}
        >
          {survey.coverEmoji}
        </div>
      )}
      <h1 className="text-[36px] leading-[1.05] sm:text-[56px] font-semibold tracking-tight q-title">
        {words.map((w, i) => (
          <span
            key={i}
            className="q-word mr-[0.22em]"
            style={{ ["--i" as string]: i + 1 }}
          >
            {w}
          </span>
        ))}
      </h1>
      {survey.description && (
        <p
          className="mt-6 text-white/70 text-lg leading-relaxed max-w-md mx-auto q-word"
          style={{ ["--i" as string]: afterTitle }}
        >
          {survey.description}
        </p>
      )}
      <p
        className="mt-10 text-xs uppercase tracking-widest text-white/40 q-word"
        style={{ ["--i" as string]: afterTitle + 1 }}
      >
        {survey.questions.length} preguntas · ~{Math.max(1, Math.round(survey.questions.length / 2))} min
      </p>
      <button
        onClick={onStart}
        className="mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-orange-500 px-7 text-[15px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.6)] hover:bg-orange-500/90 transition press-spring cascade-in"
        style={{ ["--i" as string]: afterTitle + 2 }}
      >
        Comenzar
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function QuestionStage({
  q,
  value,
  onChange,
  index,
  total,
}: {
  q: Question;
  value: AnswerValue | undefined;
  onChange: (v: AnswerValue) => void;
  index: number;
  total: number;
}) {
  const options: string[] = q.options ? JSON.parse(q.options) : [];

  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-widest text-orange-400 q-word" style={{ ["--i" as string]: 0 }}>
        Pregunta {index} de {total}
      </p>
      <h2 className="mt-3 text-[26px] sm:text-[36px] font-semibold leading-tight tracking-tight q-title">
        {q.question.split(/\s+/).map((w, i) => (
          <span
            key={i}
            className="q-word mr-[0.28em]"
            style={{ ["--i" as string]: i + 1 }}
          >
            {w}
          </span>
        ))}
        {q.required && (
          <span
            className="q-word text-orange-400"
            style={{ ["--i" as string]: q.question.split(/\s+/).length + 1 }}
          >
            *
          </span>
        )}
      </h2>
      {q.helpText && (
        <p
          className="mt-3 text-white/60 leading-relaxed q-word"
          style={{ ["--i" as string]: q.question.split(/\s+/).length + 2 }}
        >
          {q.helpText}
        </p>
      )}

      <div className="mt-8">
        {q.type === "short_text" && (
          <input
            type="text"
            value={value?.type === "text" ? value.value : ""}
            onChange={(e) => onChange({ type: "text", value: e.target.value })}
            placeholder={smartPlaceholder(q.question, "Tu respuesta…")}
            className="w-full bg-transparent border-0 border-b-2 border-white/20 focus:border-orange-400 py-3 text-xl sm:text-2xl placeholder:text-white/30 outline-none transition-colors"
          />
        )}

        {q.type === "date" && (
          <div>
            <input
              type="date"
              value={value?.type === "text" ? value.value : ""}
              onChange={(e) => onChange({ type: "text", value: e.target.value })}
              max={new Date().toISOString().slice(0, 10)}
              className="w-full bg-transparent border-0 border-b-2 border-white/20 focus:border-orange-400 py-3 text-xl sm:text-2xl placeholder:text-white/30 outline-none transition-colors [color-scheme:dark]"
            />
            {(() => {
              const isBirth = /nacimiento|nac[ií]|birth/i.test(q.question);
              if (!isBirth || !(value?.type === "text" && value.value)) return null;
              const age = yearsBetween(value.value, new Date());
              if (age === null) return null;
              return (
                <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-orange-400/40 bg-orange-500/10 px-4 py-2 text-base text-white">
                  🎂 Tienes <strong className="text-orange-300">{age} años</strong>
                </div>
              );
            })()}
          </div>
        )}

        {q.type === "email" && (
          <EmailInput
            value={value?.type === "text" ? value.value : ""}
            onChange={(v) => onChange({ type: "text", value: v })}
          />
        )}

        {q.type === "tel" && (
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={value?.type === "text" ? value.value : ""}
            onChange={(e) => onChange({ type: "text", value: e.target.value })}
            placeholder={smartPlaceholder(q.question, "786 139 4708")}
            className="w-full bg-transparent border-0 border-b-2 border-white/20 focus:border-orange-400 py-3 text-xl sm:text-2xl placeholder:text-white/30 outline-none transition-colors"
          />
        )}

        {q.type === "number" && (
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            value={
              value?.type === "num"
                ? value.value
                : value?.type === "text"
                  ? value.value
                  : ""
            }
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange(
                Number.isFinite(n) && e.target.value !== ""
                  ? { type: "num", value: n }
                  : { type: "text", value: "" }
              );
            }}
            placeholder="0"
            className="w-full bg-transparent border-0 border-b-2 border-white/20 focus:border-orange-400 py-3 text-xl sm:text-2xl placeholder:text-white/30 outline-none transition-colors"
          />
        )}

        {q.type === "long_text" && (
          <textarea
            rows={4}
            value={value?.type === "text" ? value.value : ""}
            onChange={(e) => onChange({ type: "text", value: e.target.value })}
            placeholder={smartPlaceholder(q.question, "Escribe aquí…")}
            className="w-full rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 text-base placeholder:text-white/30 outline-none focus:border-orange-400 transition"
          />
        )}

        {q.type === "times" && (
          <TimesInput
            options={(q.options ? JSON.parse(q.options) : ["Desayuno", "Comida", "Cena", "Colaciones"]) as string[]}
            value={value?.type === "text" ? value.value : ""}
            onChange={(v) => onChange({ type: "text", value: v })}
          />
        )}

        {q.type === "single_choice" && (
          <div className="flex flex-col gap-3">
            {options.map((opt, i) => {
              const selected = value?.type === "single" && value.value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  data-selected={selected}
                  className="choice cascade-in press-spring"
                  style={{ ["--i" as string]: i }}
                  onClick={() => onChange({ type: "single", value: opt })}
                >
                  <span className="choice-dot" />
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {q.type === "multi_choice" && (
          <div className="flex flex-col gap-3">
            {options.map((opt, i) => {
              const current = value?.type === "multi" ? value.value : [];
              const selected = current.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  data-selected={selected}
                  className="choice cascade-in press-spring"
                  style={{ ["--i" as string]: i }}
                  onClick={() => {
                    const next = selected
                      ? current.filter((v) => v !== opt)
                      : [...current, opt];
                    onChange({ type: "multi", value: next });
                  }}
                >
                  <span className="choice-dot">
                    {selected && (
                      <Check
                        className="absolute inset-0 m-auto h-3 w-3 text-white"
                        strokeWidth={3}
                      />
                    )}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {q.type === "rating" && (
          <div className="star-row">
            {Array.from({ length: q.maxValue ?? 5 }).map((_, i) => {
              const n = i + 1;
              const on = value?.type === "num" && value.value >= n;
              return (
                <button
                  key={n}
                  type="button"
                  data-on={on}
                  className="star cascade-in press-spring"
                  style={{ ["--i" as string]: i }}
                  onClick={() => onChange({ type: "num", value: n })}
                  aria-label={`${n} estrellas`}
                >
                  <Star className="h-10 w-10 fill-current" />
                </button>
              );
            })}
          </div>
        )}

        {(q.type === "nps" || q.type === "scale") && (
          <div>
            <div className="scale-row">
              {Array.from({
                length: (q.maxValue ?? (q.type === "nps" ? 10 : 10)) - (q.minValue ?? (q.type === "nps" ? 0 : 1)) + 1,
              }).map((_, i) => {
                const n = (q.minValue ?? (q.type === "nps" ? 0 : 1)) + i;
                const on = value?.type === "num" && value.value === n;
                return (
                  <button
                    key={n}
                    type="button"
                    data-on={on}
                    className="scale-pill cascade-in press-spring"
                    style={{ ["--i" as string]: i }}
                    onClick={() => onChange({ type: "num", value: n })}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            {(q.minLabel || q.maxLabel) && (
              <div className="mt-3 flex justify-between text-xs text-white/50">
                <span>{q.minLabel}</span>
                <span>{q.maxLabel}</span>
              </div>
            )}
          </div>
        )}

        {q.type === "signature" && (
          <SignaturePad
            consentText={q.helpText ?? ""}
            value={value?.type === "text" ? value.value : ""}
            onChange={(v) => onChange({ type: "text", value: v })}
          />
        )}
      </div>
    </div>
  );
}

function SignaturePad({
  consentText,
  value,
  onChange,
}: {
  consentText: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [accepted, setAccepted] = useState(false);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hasInk = useRef(false);

  // Stored value format: "ACCEPTED|<base64 PNG>" or ""
  useEffect(() => {
    if (value && value.startsWith("ACCEPTED|")) {
      setAccepted(true);
      const dataUrl = value.slice("ACCEPTED|".length);
      const canvas = canvasRef.current;
      if (!canvas || !dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        hasInk.current = true;
      };
      img.src = dataUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redimensionar canvas al DPR real para firma nítida
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#ffffff";
    }
  }, []);

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    canvasRef.current?.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = getPos(e);
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const p = getPos(e);
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !last.current) return;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    hasInk.current = true;
  }
  function onPointerUp() {
    drawing.current = false;
    last.current = null;
    commit();
  }
  function commit() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!hasInk.current || !accepted) {
      onChange("");
      return;
    }
    const dataUrl = canvas.toDataURL("image/png");
    onChange(`ACCEPTED|${dataUrl}`);
  }
  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    hasInk.current = false;
    if (accepted) onChange(""); // invalida hasta volver a firmar
  }

  // Cuando el usuario marca aceptar DESPUÉS de haber firmado
  useEffect(() => {
    commit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accepted]);

  return (
    <div className="space-y-4">
      {consentText && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/80 leading-relaxed max-h-56 overflow-y-auto whitespace-pre-line">
          {consentText}
        </div>
      )}

      <label className="flex items-start gap-3 cursor-pointer select-none">
        <span
          className={`mt-0.5 shrink-0 h-5 w-5 rounded-md border-2 flex items-center justify-center transition ${
            accepted
              ? "border-orange-500 bg-orange-500"
              : "border-white/30 bg-white/5"
          }`}
        >
          {accepted && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
        </span>
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="sr-only"
        />
        <span className="text-sm text-white/85 leading-relaxed">
          He leído y acepto las condiciones del <strong>Reto 90 Días</strong>.
          Confirmo que la información proporcionada es verídica y me
          comprometo a participar de forma responsable.
        </span>
      </label>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-white/50">
            Firma aquí con tu dedo
          </span>
          <button
            type="button"
            onClick={clear}
            className="text-xs text-white/60 hover:text-white underline underline-offset-2"
          >
            Borrar
          </button>
        </div>
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`block w-full h-40 sm:h-48 rounded-2xl border-2 bg-white/[0.04] touch-none transition ${
            accepted ? "border-orange-400/50" : "border-white/15"
          }`}
          style={{ touchAction: "none" }}
        />
        <p className="mt-2 text-xs text-white/40">
          Fecha: {new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>
    </div>
  );
}

function NameStage({
  name,
  phone,
  setName,
  setPhone,
}: {
  name: string;
  phone: string;
  setName: (v: string) => void;
  setPhone: (v: string) => void;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-widest text-orange-400">
        Último paso
      </p>
      <h2 className="mt-3 text-[26px] sm:text-[36px] font-semibold leading-tight tracking-tight">
        ¿Nos dejas tus datos? <span className="text-white/40 text-base">(opcional)</span>
      </h2>
      <p className="mt-3 text-white/60">
        Para poder contactarte si tu respuesta nos sorprende.
      </p>
      <div className="mt-8 space-y-4">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre"
          className="w-full rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 text-base placeholder:text-white/30 outline-none focus:border-orange-400 transition"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="WhatsApp (ej. 786 139 4708)"
          className="w-full rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 text-base placeholder:text-white/30 outline-none focus:border-orange-400 transition"
        />
      </div>
    </div>
  );
}

function Done({ thanks, success }: { thanks: string; success: boolean }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-orange-500/15 ring-1 ring-orange-500/40">
        <Check className="h-10 w-10 text-orange-400" strokeWidth={2.5} />
      </div>
      <h2 className="text-[36px] sm:text-[48px] font-semibold tracking-tight">
        {success ? "¡Listo!" : "Casi listo"}
      </h2>
      <p className="mt-6 text-lg text-white/70 max-w-md mx-auto leading-relaxed">
        {thanks}
      </p>
    </div>
  );
}

function TimesInput({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  // value is stored as JSON string: {"Desayuno":"08:00",...}
  let parsed: Record<string, string> = {};
  if (value) {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = {};
    }
  }

  function setOne(label: string, time: string) {
    const next = { ...parsed, [label]: time };
    // Limpia vacíos
    for (const k of Object.keys(next)) {
      if (!next[k]) delete next[k];
    }
    onChange(Object.keys(next).length > 0 ? JSON.stringify(next) : "");
  }

  return (
    <div className="space-y-2.5">
      {options.map((label, i) => (
        <div
          key={label}
          className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 transition hover:border-white/20 cascade-in"
          style={{ ["--i" as string]: i }}
        >
          <span className="text-sm sm:text-base font-medium text-white/85 flex-1 min-w-0 truncate">
            {label}
          </span>
          <input
            type="time"
            value={parsed[label] ?? ""}
            onChange={(e) => setOne(label, e.target.value)}
            className="shrink-0 rounded-lg bg-black/40 border border-white/10 px-2.5 py-2 text-base text-white outline-none focus:border-orange-400 [color-scheme:dark] tabular-nums"
          />
        </div>
      ))}
      <p className="text-xs text-white/40 pt-1 px-1">
        Deja en blanco los que no aplican
      </p>
    </div>
  );
}

const EMAIL_DOMAINS = [
  "gmail.com",
  "outlook.com",
  "hotmail.com",
  "yahoo.com",
  "icloud.com",
  "live.com",
];

function EmailInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const atIdx = value.indexOf("@");
  const local = atIdx === -1 ? value : value.slice(0, atIdx);
  const typedDomain = atIdx === -1 ? "" : value.slice(atIdx + 1).toLowerCase();

  // Show suggestions once there's a local part. Filter by typed domain.
  const showSuggestions = local.length > 0;
  const suggestions = showSuggestions
    ? EMAIL_DOMAINS.filter((d) =>
        atIdx === -1 ? true : d.startsWith(typedDomain) && d !== typedDomain
      ).slice(0, 4)
    : [];

  return (
    <div>
      <input
        type="email"
        inputMode="email"
        autoComplete="email"
        list="survey-email-domains"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="tu@correo.com"
        className="w-full bg-transparent border-0 border-b-2 border-white/20 focus:border-orange-400 py-3 text-xl sm:text-2xl placeholder:text-white/30 outline-none transition-colors"
      />
      <datalist id="survey-email-domains">
        {EMAIL_DOMAINS.map((d) => (
          <option key={d} value={`${local || "tucorreo"}@${d}`} />
        ))}
      </datalist>

      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChange(`${local}@${d}`)}
              className="inline-flex max-w-full items-center rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 text-sm text-white/80 backdrop-blur-xl transition active:scale-[0.97] overflow-hidden"
            >
              <span className="text-white/50 truncate max-w-[40%]">{local}</span>
              <span className="text-orange-300 truncate">@{d}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function smartPlaceholder(question: string, fallback: string): string {
  const q = question.toLowerCase();
  if (q.includes("nombre completo"))
    return "Ej. María Guadalupe López Ramírez";
  if (q.includes("domicilio") || q.includes("localidad") || q.includes("colonia"))
    return "Ej. Centro · Irimbo, Mich.";
  if (q.includes("ocupaci") || q.includes("a qué te dedicas"))
    return "Ej. Enfermera, estudiante, ama de casa…";
  if (q.includes("contacto de emergencia"))
    return "Ej. María López — 786 139 4708";
  if (q.includes("qué tipo de entrenamiento"))
    return "Ej. Pesas, yoga, correr, crossfit…";
  if (q.includes("cuánto tiempo") && q.includes("entrenar"))
    return "Ej. 6 meses, 2 años, nunca he entrenado…";
  if (q.includes("enfermedad") || q.includes("diagnóstico"))
    return "Ej. Hipotiroidismo, anemia, migraña…";
  if (q.includes("lesión") || q.includes("dolor") || q.includes("cirugía"))
    return "Ej. Dolor lumbar al cargar peso, cirugía de rodilla 2024…";
  if (q.includes("medicamento"))
    return "Ej. Losartán 50mg, metformina…";
  if (q.includes("embarazo") || q.includes("posparto") || q.includes("otra condición"))
    return "Ej. Posparto reciente, lactancia, menopausia…";
  if (q.includes("alergia") || q.includes("intolerancia"))
    return "Ej. Lácteos, gluten, mariscos…";
  if (q.includes("alimentos que no consumes"))
    return "Ej. Carne roja, picante, cerdo…";
  if (q.includes("horarios") && q.includes("comida"))
    return "Desayuno 8:00 · Comida 14:00 · Cena 20:00";
  if (q.includes("principal objetivo"))
    return "Ej. Bajar 10 kg y tonificar piernas y abdomen…";
  if (q.includes("cambiar o mejorar"))
    return "Ej. Mejorar mi energía, dormir mejor, subir fuerza…";
  if (q.includes("resultado te gustaría lograr"))
    return "Ej. Entrar a mi vestido talla M y hacer 10 lagartijas seguidas";
  if (q.includes("algo más") && q.includes("saber"))
    return "Ej. Trabajo turnos de noche, no puedo entrenar fines de semana…";
  return fallback;
}

function yearsBetween(iso: string, now: Date): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  if (age < 0 || age > 120) return null;
  return age;
}

function launchConfetti() {
  const colors = ["#f97316", "#fbbf24", "#f43f5e", "#38bdf8", "#a78bfa"];
  for (let i = 0; i < 60; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    el.style.setProperty("--x", `${Math.random() * 100}%`);
    el.style.setProperty("--dx", `${(Math.random() - 0.5) * 240}px`);
    el.style.setProperty("--r", `${Math.random() * 1200 - 600}deg`);
    el.style.setProperty("--d", `${1.6 + Math.random() * 1.6}s`);
    el.style.setProperty("--delay", `${Math.random() * 0.4}s`);
    el.style.setProperty("--c", colors[i % colors.length]);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
}
