"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  GripVertical,
  Save,
  BarChart3,
  ExternalLink,
  X,
} from "lucide-react";

const QUESTION_TYPES = [
  { v: "short_text", l: "Texto corto" },
  { v: "long_text", l: "Texto largo" },
  { v: "date", l: "Fecha (calendario)" },
  { v: "email", l: "Email" },
  { v: "tel", l: "Teléfono" },
  { v: "number", l: "Número" },
  { v: "single_choice", l: "Opción única" },
  { v: "multi_choice", l: "Opción múltiple" },
  { v: "rating", l: "Rating (estrellas)" },
  { v: "nps", l: "NPS 0-10" },
  { v: "scale", l: "Escala 1-10" },
  { v: "times", l: "Horarios (reloj por fila)" },
  { v: "signature", l: "Consentimiento + firma" },
];

interface Question {
  id: string;
  order: number;
  type: string;
  question: string;
  helpText: string | null;
  required: boolean;
  options: string | null;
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
  isActive: boolean;
  requiresLogin: boolean;
  thanksMessage: string | null;
  questions: Question[];
  _count?: { responses: number };
}

export default function SurveyEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/admin/surveys/${id}`)
      .then((r) => r.json())
      .then((d) => setSurvey(d.survey));
  }, [id]);

  useEffect(load, [load]);

  function updateMeta<K extends keyof Survey>(key: K, value: Survey[K]) {
    setSurvey((s) => (s ? { ...s, [key]: value } : s));
  }

  function updateQuestion(idx: number, patch: Partial<Question>) {
    setSurvey((s) => {
      if (!s) return s;
      const questions = s.questions.slice();
      questions[idx] = { ...questions[idx], ...patch };
      return { ...s, questions };
    });
  }

  function addQuestion() {
    setSurvey((s) => {
      if (!s) return s;
      const q: Question = {
        id: `new-${Date.now()}`,
        order: s.questions.length,
        type: "short_text",
        question: "",
        helpText: null,
        required: false,
        options: null,
        minValue: null,
        maxValue: null,
        minLabel: null,
        maxLabel: null,
      };
      return { ...s, questions: [...s.questions, q] };
    });
  }

  function removeQuestion(idx: number) {
    setSurvey((s) => {
      if (!s) return s;
      return { ...s, questions: s.questions.filter((_, i) => i !== idx) };
    });
  }

  function move(idx: number, dir: -1 | 1) {
    setSurvey((s) => {
      if (!s) return s;
      const to = idx + dir;
      if (to < 0 || to >= s.questions.length) return s;
      const questions = s.questions.slice();
      [questions[idx], questions[to]] = [questions[to], questions[idx]];
      return { ...s, questions };
    });
  }

  async function save() {
    if (!survey) return;
    setSaving(true);
    try {
      await fetch(`/api/admin/surveys/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: survey.title,
          description: survey.description,
          coverEmoji: survey.coverEmoji,
          isActive: survey.isActive,
          requiresLogin: survey.requiresLogin,
          thanksMessage: survey.thanksMessage,
        }),
      });
      await fetch(`/api/admin/surveys/${id}/questions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions: survey.questions.map((q) => ({
            type: q.type,
            question: q.question,
            helpText: q.helpText,
            required: q.required,
            options: q.options ? JSON.parse(q.options) : undefined,
            minValue: q.minValue,
            maxValue: q.maxValue,
            minLabel: q.minLabel,
            maxLabel: q.maxLabel,
          })),
        }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      load();
    } finally {
      setSaving(false);
    }
  }

  if (!survey) {
    return <div className="p-8 text-neutral-500">Cargando…</div>;
  }

  return (
    <div className="p-6 sm:p-8 max-w-4xl">
      <div className="mb-6 flex items-center gap-2 text-sm text-neutral-500">
        <Link
          href="/admin/encuestas"
          className="inline-flex items-center gap-1 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="h-4 w-4" /> Encuestas
        </Link>
      </div>

      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="text-5xl">{survey.coverEmoji ?? "📝"}</div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {survey.title}
            </h1>
            <p className="text-xs text-neutral-500">
              /encuesta/<span className="font-mono">{survey.slug}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/encuestas/${id}/resultados`}
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            <BarChart3 className="h-4 w-4" />
            Resultados
          </Link>
          <a
            href={`/encuesta/${survey.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            <ExternalLink className="h-4 w-4" />
            Vista previa
          </a>
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500/90 active:scale-[0.97] transition disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Guardando…" : saved ? "¡Guardado!" : "Guardar"}
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="mb-8 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-neutral-500">
          Portada
        </h2>
        <div className="grid grid-cols-[80px_1fr] gap-3">
          <input
            type="text"
            value={survey.coverEmoji ?? ""}
            onChange={(e) => updateMeta("coverEmoji", e.target.value)}
            maxLength={4}
            placeholder="📝"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-center text-2xl outline-none focus:border-orange-400"
          />
          <input
            type="text"
            value={survey.title}
            onChange={(e) => updateMeta("title", e.target.value)}
            placeholder="Título"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-base outline-none focus:border-orange-400"
          />
        </div>
        <textarea
          value={survey.description ?? ""}
          onChange={(e) => updateMeta("description", e.target.value)}
          rows={2}
          placeholder="Descripción corta (opcional)"
          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
        />
        <input
          type="text"
          value={survey.thanksMessage ?? ""}
          onChange={(e) => updateMeta("thanksMessage", e.target.value)}
          placeholder="Mensaje al terminar (opcional)"
          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
        />
        <div className="flex items-center gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={survey.isActive}
              onChange={(e) => updateMeta("isActive", e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
            Encuesta activa
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={survey.requiresLogin}
              onChange={(e) => updateMeta("requiresLogin", e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
            Solo miembros logueados
          </label>
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-neutral-500">
            Preguntas · {survey.questions.length}
          </h2>
          <button
            onClick={addQuestion}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Agregar pregunta
          </button>
        </div>

        {survey.questions.map((q, idx) => (
          <QuestionEditor
            key={q.id}
            index={idx}
            total={survey.questions.length}
            q={q}
            onChange={(patch) => updateQuestion(idx, patch)}
            onRemove={() => removeQuestion(idx)}
            onMove={(dir) => move(idx, dir)}
          />
        ))}

        {survey.questions.length === 0 && (
          <div className="rounded-3xl border border-dashed border-neutral-200 bg-white p-12 text-center text-neutral-500">
            Agrega tu primera pregunta
          </div>
        )}
      </div>
    </div>
  );
}

function QuestionEditor({
  index,
  total,
  q,
  onChange,
  onRemove,
  onMove,
}: {
  index: number;
  total: number;
  q: Question;
  onChange: (patch: Partial<Question>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const isChoice =
    q.type === "single_choice" ||
    q.type === "multi_choice" ||
    q.type === "times";
  const isScale = q.type === "scale" || q.type === "nps";
  const options: string[] = q.options ? JSON.parse(q.options) : [];

  function setOptions(arr: string[]) {
    onChange({ options: arr.length > 0 ? JSON.stringify(arr) : null });
  }

  return (
    <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <GripVertical className="h-4 w-4 text-neutral-300" />
        <span className="text-xs font-semibold text-orange-600">
          #{index + 1}
        </span>
        <select
          value={q.type}
          onChange={(e) => onChange({ type: e.target.value })}
          className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium outline-none focus:border-orange-400"
        >
          {QUESTION_TYPES.map((t) => (
            <option key={t.v} value={t.v}>
              {t.l}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-neutral-600">
          <input
            type="checkbox"
            checked={q.required}
            onChange={(e) => onChange({ required: e.target.checked })}
            className="h-3.5 w-3.5 accent-orange-500"
          />
          Obligatoria
        </label>
        <div className="ml-auto flex gap-1">
          <button
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 transition"
          >
            ↑
          </button>
          <button
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 transition"
          >
            ↓
          </button>
          <button
            onClick={onRemove}
            className="rounded-lg px-2 py-1 text-xs text-rose-500 hover:bg-rose-50 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <input
        type="text"
        value={q.question}
        onChange={(e) => onChange({ question: e.target.value })}
        placeholder="Escribe tu pregunta…"
        className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-base font-medium outline-none focus:border-orange-400"
      />
      <input
        type="text"
        value={q.helpText ?? ""}
        onChange={(e) => onChange({ helpText: e.target.value || null })}
        placeholder="Texto de ayuda (opcional)"
        className="mt-2 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm text-neutral-600 outline-none focus:border-orange-400"
      />

      {isChoice && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">
            Opciones
          </p>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const arr = [...options];
                    arr[i] = e.target.value;
                    setOptions(arr);
                  }}
                  className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm outline-none focus:border-orange-400"
                />
                <button
                  onClick={() => setOptions(options.filter((_, j) => j !== i))}
                  className="rounded-lg px-2 py-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-500 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              onClick={() => setOptions([...options, ""])}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-xs text-neutral-500 hover:border-neutral-400 hover:text-neutral-700 transition"
            >
              <Plus className="h-3 w-3" /> Agregar opción
            </button>
          </div>
        </div>
      )}

      {isScale && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <input
            type="text"
            value={q.minLabel ?? ""}
            onChange={(e) => onChange({ minLabel: e.target.value || null })}
            placeholder={q.type === "nps" ? "Nada probable" : "Mínimo"}
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm outline-none focus:border-orange-400"
          />
          <input
            type="text"
            value={q.maxLabel ?? ""}
            onChange={(e) => onChange({ maxLabel: e.target.value || null })}
            placeholder={q.type === "nps" ? "Muy probable" : "Máximo"}
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm outline-none focus:border-orange-400"
          />
        </div>
      )}

      {q.type === "rating" && (
        <div className="mt-3 text-xs text-neutral-500">
          Rating de 1 a{" "}
          <input
            type="number"
            min={3}
            max={10}
            value={q.maxValue ?? 5}
            onChange={(e) =>
              onChange({ maxValue: Number(e.target.value) || 5 })
            }
            className="mx-1 w-14 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-center text-xs outline-none focus:border-orange-400"
          />{" "}
          estrellas
        </div>
      )}
    </div>
  );
}
