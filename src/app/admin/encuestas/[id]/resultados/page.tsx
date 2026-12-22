"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Users, Star } from "lucide-react";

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
}

interface Answer {
  id: string;
  questionId: string;
  valueText: string | null;
  valueNum: number | null;
  valueJson: string | null;
}

interface Response {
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
  responses: Response[];
}

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<Results | null>(null);

  useEffect(() => {
    fetch(`/api/admin/surveys/${id}/resultados`)
      .then((r) => r.json())
      .then((d) => setData(d.survey));
  }, [id]);

  if (!data) return <div className="p-8 text-neutral-500">Cargando…</div>;

  return (
    <div className="p-6 sm:p-8 max-w-5xl">
      <div className="mb-6 flex items-center gap-2 text-sm text-neutral-500">
        <Link
          href={`/admin/encuestas/${id}`}
          className="inline-flex items-center gap-1 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="h-4 w-4" /> Editor
        </Link>
      </div>

      <h1 className="text-3xl font-semibold tracking-tight">{data.title}</h1>
      <p className="mt-1 text-sm text-neutral-500">Resultados</p>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard icon={Users} value={String(data.totalResponses)} label="Respuestas" />
        <StatCard
          value={data.isActive ? "Activa" : "Cerrada"}
          label="Estado"
          color={data.isActive ? "emerald" : "neutral"}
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
        <div className="mt-10 space-y-6">
          {data.questions.map((q) => {
            const stat = data.stats.find((s) => s.questionId === q.id);
            if (!stat) return null;
            return (
              <div
                key={q.id}
                className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-base font-semibold text-neutral-900">
                  {q.question}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {stat.count} respuestas
                </p>

                {stat.kind === "numeric" && (
                  <div className="mt-5">
                    <div className="flex items-baseline gap-2 mb-4">
                      <span className="text-5xl font-semibold tracking-tighter">
                        {stat.avg !== null && stat.avg !== undefined
                          ? stat.avg.toFixed(1)
                          : "—"}
                      </span>
                      <span className="text-sm text-neutral-500">promedio</span>
                      {q.type === "rating" && (
                        <Star className="h-5 w-5 fill-amber-400 text-amber-400 ml-1" />
                      )}
                    </div>
                    {stat.dist && (
                      <div className="space-y-1.5">
                        {Object.entries(stat.dist)
                          .sort(([a], [b]) => Number(a) - Number(b))
                          .map(([k, v]) => {
                            const max = Math.max(
                              1,
                              ...Object.values(stat.dist ?? {})
                            );
                            const pct = (v / max) * 100;
                            return (
                              <div key={k} className="flex items-center gap-3">
                                <span className="w-6 text-xs font-medium text-neutral-500 text-right">
                                  {k}
                                </span>
                                <div className="flex-1 h-6 rounded-md bg-neutral-100 overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-md transition-[width] duration-700 ease-out"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="w-8 text-xs text-neutral-500">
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
                  <div className="mt-5 space-y-2">
                    {Object.entries(stat.counts).map(([opt, v]) => {
                      const total = Object.values(stat.counts ?? {}).reduce(
                        (s, n) => s + n,
                        0
                      );
                      const pct = total > 0 ? (v / total) * 100 : 0;
                      return (
                        <div key={opt}>
                          <div className="flex items-center justify-between text-sm mb-1">
                            <span className="font-medium text-neutral-800">{opt}</span>
                            <span className="text-neutral-500">
                              {v} · {pct.toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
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
                  <div className="mt-5 space-y-2 max-h-80 overflow-y-auto">
                    {stat.texts.length === 0 ? (
                      <p className="text-sm text-neutral-400">Sin respuestas de texto</p>
                    ) : (
                      stat.texts.map((t, i) => (
                        <blockquote
                          key={i}
                          className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700 italic"
                        >
                          “{t}”
                        </blockquote>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Responses table */}
          <div className="rounded-3xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-neutral-100">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-500">
                Respuestas individuales
              </h3>
            </div>
            <div className="divide-y divide-neutral-100">
              {data.responses.map((r) => (
                <div key={r.id} className="px-6 py-3 text-sm flex justify-between items-center">
                  <div>
                    <div className="font-medium text-neutral-800">
                      {r.clientName || "Anónimo"}
                    </div>
                    {r.clientPhone && (
                      <div className="text-xs text-neutral-500">{r.clientPhone}</div>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {new Date(r.submittedAt).toLocaleString("es-MX")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  value,
  label,
  color = "orange",
}: {
  icon?: React.ElementType;
  value: string;
  label: string;
  color?: "orange" | "emerald" | "neutral";
}) {
  const colors = {
    orange: "text-orange-600 bg-orange-50",
    emerald: "text-emerald-700 bg-emerald-50",
    neutral: "text-neutral-500 bg-neutral-50",
  };
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className={`rounded-xl p-2 ${colors[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div>
          <div className="text-2xl font-semibold tracking-tight">{value}</div>
          <div className="text-xs text-neutral-500">{label}</div>
        </div>
      </div>
    </div>
  );
}
