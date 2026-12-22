"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, BarChart3, ExternalLink, Trash2, Clipboard, Check, Pencil } from "lucide-react";

interface SurveyRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverEmoji: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { responses: number; questions: number };
}

export default function SurveysAdminPage() {
  const [surveys, setSurveys] = useState<SurveyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newEmoji, setNewEmoji] = useState("📝");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/surveys")
      .then((r) => r.json())
      .then((d) => setSurveys(d.surveys ?? []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function create() {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          coverEmoji: newEmoji.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("create failed");
      const data = await res.json();
      // go to editor
      window.location.href = `/admin/encuestas/${data.survey.id}`;
    } finally {
      setCreating(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("¿Eliminar encuesta y todas sus respuestas?")) return;
    await fetch(`/api/admin/surveys/${id}`, { method: "DELETE" });
    load();
  }

  async function copyLink(slug: string, id: string) {
    const url = `${window.location.origin}/encuesta/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="p-6 sm:p-8">
      <div className="mb-8 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Encuestas</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Crea encuestas con animación tipo Typeform y comparte el link.
          </p>
        </div>
      </div>

      {/* Create form */}
      <div className="mb-8 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex gap-3 items-stretch">
          <input
            type="text"
            placeholder="🎯"
            value={newEmoji}
            onChange={(e) => setNewEmoji(e.target.value)}
            maxLength={4}
            className="w-20 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-center text-2xl outline-none focus:border-orange-400"
          />
          <input
            type="text"
            placeholder="Título de la encuesta (ej. Satisfacción del gym)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") create();
            }}
            className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-base outline-none focus:border-orange-400"
          />
          <button
            onClick={create}
            disabled={creating || !newTitle.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white hover:bg-orange-500/90 active:scale-[0.97] transition disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Crear
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-neutral-500">Cargando…</div>
      ) : surveys.length === 0 ? (
        <div className="text-center py-20 text-neutral-500">
          Aún no hay encuestas. Crea la primera arriba.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {surveys.map((s) => (
            <div
              key={s.id}
              className="group relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm hover:shadow-md transition"
            >
              <div className="text-5xl mb-3">{s.coverEmoji ?? "📝"}</div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold tracking-tight truncate">
                    {s.title}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    {s._count.questions} preguntas · {s._count.responses} respuestas
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    s.isActive
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {s.isActive ? "Activa" : "Cerrada"}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <Link
                  href={`/admin/encuestas/${s.id}/resultados`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-orange-500 text-white px-3 py-2 text-xs font-semibold hover:bg-orange-500/90 transition"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Ver respuestas
                </Link>
                <button
                  onClick={() => copyLink(s.slug, s.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-neutral-900 text-white px-3 py-2 text-xs font-semibold hover:bg-neutral-800 transition"
                >
                  {copiedId === s.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      ¡Copiado!
                    </>
                  ) : (
                    <>
                      <Clipboard className="h-3.5 w-3.5" />
                      Copiar link
                    </>
                  )}
                </button>
                <Link
                  href={`/admin/encuestas/${s.id}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar preguntas
                </Link>
                <a
                  href={`/encuesta/${s.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir encuesta
                </a>
                <button
                  onClick={() => remove(s.id)}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-500 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar encuesta
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
