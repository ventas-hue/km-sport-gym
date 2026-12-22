"use client";

import { useEffect, useState, use, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Users,
  Star,
  Download,
  Printer,
  CheckCircle2,
  Edit3,
  Trash2,
  X,
  Save,
  Phone,
  Calendar,
  TrendingUp,
  Target,
  Activity,
} from "lucide-react";

interface Stat {
  questionId: string;
  kind: "numeric" | "choice" | "text";
  avg?: number | null;
  count: number;
  dist?: Record<string, number>;
  counts?: Record<string, number>;
  texts?: string[];
}

interface Question {
  id: string;
  type: string;
  question: string;
  options: string | null;
  helpText?: string | null;
  required?: boolean;
  minValue?: number | null;
  maxValue?: number | null;
}

interface Answer {
  id: string;
  questionId: string;
  valueText: string | null;
  valueNum: number | null;
  valueJson: string | null;
}

interface SurveyResponse {
  id: string;
  submittedAt: string;
  clientName: string | null;
  clientPhone: string | null;
  answers: Answer[];
}

interface Results {
  id: string;
  title: string;
  slug: string;
  isActive: boolean;
  totalResponses: number;
  questions: Question[];
  stats: Stat[];
  responses: SurveyResponse[];
}

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<Results | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  function load() {
    fetch(`/api/admin/surveys/${id}/resultados`)
      .then((r) => r.json())
      .then((d) => setData(d.survey));
  }
  useEffect(load, [id]);

  const compromiso = useMemo(() => {
    if (!data) return null;
    const q = data.questions.find((qq) =>
      qq.question.toLowerCase().includes("comprometido")
    );
    if (!q) return null;
    const stat = data.stats.find((s) => s.questionId === q.id);
    return stat?.avg ?? null;
  }, [data]);

  const hoy = useMemo(() => {
    if (!data) return 0;
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return data.responses.filter((r) => new Date(r.submittedAt) >= t).length;
  }, [data]);

  const semana = useMemo(() => {
    if (!data) return 0;
    const t = new Date();
    t.setDate(t.getDate() - 7);
    return data.responses.filter((r) => new Date(r.submittedAt) >= t).length;
  }, [data]);

  if (!data) return <div className="p-8 text-neutral-500">Cargando…</div>;

  return (
    <div className="p-6 sm:p-8 max-w-6xl print:p-0 print:max-w-none">
      {/* Nav */}
      <div className="mb-6 flex items-center justify-between gap-2 text-sm text-neutral-500 print:hidden">
        <Link
          href={`/admin/encuestas/${id}`}
          className="inline-flex items-center gap-1 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="h-4 w-4" /> Editor
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={`/api/admin/surveys/${id}/export`}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            <Download className="h-3.5 w-3.5" /> CSV / Excel
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            <Printer className="h-3.5 w-3.5" /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Executive header */}
      <div className="rounded-3xl bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-800 text-white p-7 shadow-xl relative overflow-hidden">
        <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="relative">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-300">
            LM Sport Gym · Reporte ejecutivo
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
            {data.title}
          </h1>
          <p className="mt-1 text-xs text-neutral-400 font-mono">
            /encuesta/{data.slug} ·{" "}
            {data.isActive ? (
              <span className="text-emerald-400">● Activa</span>
            ) : (
              <span className="text-neutral-500">● Cerrada</span>
            )}
          </p>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="mt-6 grid gap-4 grid-cols-2 lg:grid-cols-4">
        <KpiTile
          icon={Users}
          value={data.totalResponses}
          label="Respuestas totales"
          accent="orange"
        />
        <KpiTile
          icon={TrendingUp}
          value={semana}
          label="En los últimos 7 días"
          accent="emerald"
        />
        <KpiTile
          icon={Calendar}
          value={hoy}
          label="Hoy"
          accent="sky"
        />
        <KpiTile
          icon={Target}
          value={compromiso ? compromiso.toFixed(1) : "—"}
          suffix="/ 5"
          label="Compromiso promedio"
          accent="amber"
        />
      </div>

      {data.totalResponses === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-neutral-200 bg-white p-12 text-center text-neutral-500">
          Aún sin respuestas. Comparte el link:
          <div className="mt-3 inline-block rounded-full bg-neutral-100 px-3 py-1 text-xs font-mono text-neutral-700">
            /encuesta/{data.slug}
          </div>
        </div>
      ) : (
        <>
          {/* Charts por pregunta */}
          <section className="mt-10">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-orange-500" />
              Análisis por pregunta
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {data.questions.map((q) => {
                const stat = data.stats.find((s) => s.questionId === q.id);
                if (!stat) return null;
                return <QuestionCard key={q.id} q={q} stat={stat} />;
              })}
            </div>
          </section>

          {/* Respuestas individuales editables */}
          <section className="mt-10 print:break-before-page">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-orange-500" />
                Respuestas individuales
                <span className="ml-1 text-xs font-normal text-neutral-500">
                  ({data.responses.length})
                </span>
              </h2>
            </div>

            <div className="rounded-3xl border border-neutral-200 bg-white overflow-hidden shadow-sm divide-y divide-neutral-100">
              {data.responses.map((r, i) => (
                <ResponseRow
                  key={r.id}
                  index={data.responses.length - i}
                  response={r}
                  onEdit={() => setEditingId(r.id)}
                  onDelete={async () => {
                    if (!confirm("¿Eliminar esta respuesta? No se puede deshacer.")) return;
                    await fetch(`/api/admin/surveys/${id}/respuestas/${r.id}`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {editingId && (
        <EditModal
          surveyId={id}
          responseId={editingId}
          questions={data.questions}
          response={data.responses.find((r) => r.id === editingId)!}
          onClose={() => setEditingId(null)}
          onSaved={() => {
            setEditingId(null);
            load();
          }}
        />
      )}

      <style>{`
        @media print {
          @page { size: A4; margin: 15mm; }
          body { background: white !important; }
        }
      `}</style>
    </div>
  );
}

function KpiTile({
  icon: Icon,
  value,
  suffix,
  label,
  accent,
}: {
  icon: React.ElementType;
  value: string | number;
  suffix?: string;
  label: string;
  accent: "orange" | "emerald" | "sky" | "amber";
}) {
  const colors = {
    orange: "from-orange-500/15 to-orange-500/5 text-orange-600 ring-orange-200",
    emerald:
      "from-emerald-500/15 to-emerald-500/5 text-emerald-600 ring-emerald-200",
    sky: "from-sky-500/15 to-sky-500/5 text-sky-600 ring-sky-200",
    amber: "from-amber-500/15 to-amber-500/5 text-amber-700 ring-amber-200",
  };
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div
        className={`inline-flex rounded-xl p-2 bg-gradient-to-br ${colors[accent]} ring-1`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tracking-tighter text-neutral-900">
          {value}
        </span>
        {suffix && <span className="text-sm text-neutral-400">{suffix}</span>}
      </div>
      <div className="mt-1 text-xs text-neutral-500">{label}</div>
    </div>
  );
}

function QuestionCard({ q, stat }: { q: Question; stat: Stat }) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm break-inside-avoid print:break-inside-avoid">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400 mb-1">
        {q.type === "rating"
          ? "Rating"
          : q.type === "scale"
            ? "Escala"
            : q.type === "nps"
              ? "NPS"
              : q.type === "single_choice"
                ? "Opción única"
                : q.type === "multi_choice"
                  ? "Opción múltiple"
                  : "Texto"}{" "}
        · {stat.count} respuestas
      </p>
      <h3 className="text-sm font-semibold text-neutral-900 leading-snug">
        {q.question}
      </h3>

      {stat.kind === "numeric" && (
        <div className="mt-4">
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-4xl font-semibold tracking-tighter">
              {stat.avg !== null && stat.avg !== undefined
                ? stat.avg.toFixed(1)
                : "—"}
            </span>
            <span className="text-xs text-neutral-500">promedio</span>
            {q.type === "rating" && (
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            )}
          </div>
          {stat.dist && (
            <div className="space-y-1">
              {Object.entries(stat.dist)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([k, v]) => {
                  const max = Math.max(1, ...Object.values(stat.dist ?? {}));
                  const pct = (v / max) * 100;
                  return (
                    <div key={k} className="flex items-center gap-2">
                      <span className="w-6 text-[10px] font-medium text-neutral-500 text-right">
                        {k}
                      </span>
                      <div className="flex-1 h-5 rounded bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded transition-[width] duration-700 ease-out"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-6 text-[10px] text-neutral-500">
                        {v}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {stat.kind === "choice" && stat.counts && (
        <div className="mt-4 space-y-2">
          {Object.entries(stat.counts).map(([opt, v]) => {
            const total = Object.values(stat.counts ?? {}).reduce(
              (s, n) => s + n,
              0
            );
            const pct = total > 0 ? (v / total) * 100 : 0;
            return (
              <div key={opt}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-neutral-800 truncate pr-2">
                    {opt}
                  </span>
                  <span className="text-neutral-500 tabular-nums">
                    {v} · {pct.toFixed(0)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 rounded-full transition-[width] duration-700 ease-out"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {stat.kind === "text" && stat.texts && (
        <div className="mt-4 space-y-2 max-h-56 overflow-y-auto">
          {stat.texts.length === 0 ? (
            <p className="text-xs text-neutral-400">Sin respuestas de texto</p>
          ) : (
            stat.texts.slice(0, 20).map((t, i) => (
              <blockquote
                key={i}
                className="rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-xs text-neutral-700 italic leading-relaxed"
              >
                “{t}”
              </blockquote>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function ResponseRow({
  index,
  response,
  onEdit,
  onDelete,
}: {
  index: number;
  response: SurveyResponse;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50 transition">
      <div className="flex items-center gap-3 min-w-0">
        <span className="shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-600 tabular-nums">
          #{index}
        </span>
        <div className="min-w-0">
          <div className="font-medium text-sm text-neutral-900 truncate">
            {response.clientName || "Anónimo"}
          </div>
          <div className="text-xs text-neutral-500 flex items-center gap-3 mt-0.5">
            {response.clientPhone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" /> {response.clientPhone}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />{" "}
              {new Date(response.submittedAt).toLocaleString("es-MX", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <CheckCircle2 className="h-3 w-3" /> {response.answers.length} respuestas
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1 print:hidden">
        <button
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-full bg-neutral-900 text-white px-3 py-1.5 text-xs font-semibold hover:bg-neutral-800 transition"
        >
          <Edit3 className="h-3 w-3" /> Editar
        </button>
        <button
          onClick={onDelete}
          className="inline-flex items-center justify-center rounded-full border border-neutral-200 w-7 h-7 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition"
          aria-label="Eliminar"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

function EditModal({
  surveyId,
  responseId,
  questions,
  response,
  onClose,
  onSaved,
}: {
  surveyId: string;
  responseId: string;
  questions: Question[];
  response: SurveyResponse;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initial = useMemo(() => {
    const map = new Map<string, Answer>();
    for (const a of response.answers) map.set(a.questionId, a);
    return map;
  }, [response]);

  const [name, setName] = useState(response.clientName ?? "");
  const [phone, setPhone] = useState(response.clientPhone ?? "");
  const [edits, setEdits] = useState<
    Record<string, { valueText?: string; valueNum?: number; valueJson?: string[] }>
  >({});
  const [saving, setSaving] = useState(false);

  function patch(qId: string, v: { valueText?: string; valueNum?: number; valueJson?: string[] }) {
    setEdits((prev) => ({ ...prev, [qId]: { ...prev[qId], ...v } }));
  }
  function getVal(qId: string, q: Question): { text?: string; num?: number; multi?: string[] } {
    const edit = edits[qId];
    const orig = initial.get(qId);
    if (q.type === "multi_choice") {
      if (edit?.valueJson !== undefined) return { multi: edit.valueJson };
      if (orig?.valueJson) {
        try {
          return { multi: JSON.parse(orig.valueJson) };
        } catch {
          return { multi: [] };
        }
      }
      return { multi: [] };
    }
    if (q.type === "rating" || q.type === "scale" || q.type === "nps") {
      if (edit?.valueNum !== undefined) return { num: edit.valueNum };
      if (orig?.valueNum !== null && orig?.valueNum !== undefined)
        return { num: orig.valueNum };
      return {};
    }
    if (edit?.valueText !== undefined) return { text: edit.valueText };
    return { text: orig?.valueText ?? "" };
  }

  async function save() {
    setSaving(true);
    try {
      const answers = Object.entries(edits).map(([qId, v]) => ({
        questionId: qId,
        valueText: v.valueText,
        valueNum: v.valueNum,
        valueJson: v.valueJson,
      }));
      await fetch(`/api/admin/surveys/${surveyId}/respuestas/${responseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientName: name, clientPhone: phone, answers }),
      });
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm p-4 sm:p-8">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 p-5 border-b border-neutral-200 sticky top-0 bg-white rounded-t-3xl z-10">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              Editar respuesta
            </h3>
            <p className="text-xs text-neutral-500">
              {new Date(response.submittedAt).toLocaleString("es-MX")}
            </p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-full border border-neutral-200 w-9 h-9 hover:bg-neutral-50 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                Nombre
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm outline-none focus:border-orange-400"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                Teléfono
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm outline-none focus:border-orange-400"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {questions.map((q, i) => {
              const options: string[] = q.options ? JSON.parse(q.options) : [];
              const v = getVal(q.id, q);
              return (
                <div key={q.id} className="rounded-xl border border-neutral-100 bg-neutral-50/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-orange-600 mb-1">
                    #{i + 1}
                  </div>
                  <div className="text-xs font-medium text-neutral-800 mb-2 leading-snug">
                    {q.question}
                  </div>
                  {q.type === "short_text" && (
                    <input
                      value={v.text ?? ""}
                      onChange={(e) =>
                        patch(q.id, { valueText: e.target.value })
                      }
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-orange-400"
                    />
                  )}
                  {q.type === "signature" && v.text && v.text.startsWith("ACCEPTED|") && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-700 mb-1.5">
                        <CheckCircle2 className="h-3 w-3" /> Consentimiento firmado
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={v.text.slice("ACCEPTED|".length)}
                        alt="Firma"
                        className="w-full max-h-32 object-contain bg-white rounded"
                      />
                    </div>
                  )}
                  {q.type === "long_text" && (
                    <textarea
                      value={v.text ?? ""}
                      rows={2}
                      onChange={(e) =>
                        patch(q.id, { valueText: e.target.value })
                      }
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-orange-400"
                    />
                  )}
                  {q.type === "single_choice" && (
                    <div className="flex flex-wrap gap-1.5">
                      {options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            patch(q.id, { valueText: opt })
                          }
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            v.text === opt
                              ? "bg-orange-500 text-white"
                              : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                  {q.type === "multi_choice" && (
                    <div className="flex flex-wrap gap-1.5">
                      {options.map((opt) => {
                        const cur = v.multi ?? [];
                        const on = cur.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              patch(q.id, {
                                valueJson: on
                                  ? cur.filter((x) => x !== opt)
                                  : [...cur, opt],
                              })
                            }
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                              on
                                ? "bg-orange-500 text-white"
                                : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {(q.type === "rating" || q.type === "scale" || q.type === "nps") && (
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({
                        length:
                          (q.maxValue ?? (q.type === "nps" ? 10 : 5)) -
                          (q.minValue ?? (q.type === "nps" ? 0 : 1)) +
                          1,
                      }).map((_, j) => {
                        const n =
                          (q.minValue ?? (q.type === "nps" ? 0 : 1)) + j;
                        const on = v.num === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => patch(q.id, { valueNum: n })}
                            className={`h-8 min-w-8 px-2 rounded-lg text-xs font-semibold transition ${
                              on
                                ? "bg-orange-500 text-white"
                                : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-neutral-200 flex items-center justify-end gap-2 sticky bottom-0 bg-white rounded-b-3xl">
          <button
            onClick={onClose}
            className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold hover:bg-neutral-50 transition"
          >
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500/90 transition disabled:opacity-60"
          >
            {saving ? (
              "Guardando…"
            ) : (
              <>
                <Save className="h-3.5 w-3.5" /> Guardar cambios
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
