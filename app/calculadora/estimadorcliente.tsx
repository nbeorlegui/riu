"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";

type IssueRow = {
  issue_key: string;
  issue_type: string | null;
  summary: string | null;
  initiative: string | null;
  parent_key: string | null;
  total_hours: number | null;
  assignee: string | null;
  jira_url: string | null;
};

type EstimateItem = {
  id: string;
  name: string;
  initiative: string;
  suggestedHours: number;
  adjustedHours: number;
  referenceIssues: IssueRow[];
};

type SavedEstimationItem = {
  id: string;
  name: string;
  initiative: string | null;
  suggested_hours: number | null;
  adjusted_hours: number | null;
  reference_count: number | null;
  reference_keys: string | null;
};

type SavedEstimation = {
  id: string;
  project_name: string;
  total_suggested: number | null;
  total_adjusted: number | null;
  total_with_margin: number | null;
  created_at: string | null;
  project_estimation_items?: SavedEstimationItem[];
};

type Props = {
  issues: IssueRow[];
};

const INITIATIVES = ["ORACLE", "JAVA", "FRONTEND", "SIN DATO"];

function formatHours(value: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "-";

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function normalizeText(value: string | null | undefined) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function normalizeInitiative(value: string | null) {
  return value || "SIN DATO";
}

function getBadgeClass(initiative: string) {
  if (initiative === "ORACLE") return "bg-violet-100 text-violet-700";
  if (initiative === "JAVA") return "bg-blue-100 text-blue-700";
  if (initiative === "FRONTEND") return "bg-cyan-100 text-cyan-700";
  return "bg-slate-100 text-slate-600";
}

function getDotClass(initiative: string) {
  if (initiative === "ORACLE") return "bg-violet-500";
  if (initiative === "JAVA") return "bg-blue-500";
  if (initiative === "FRONTEND") return "bg-cyan-500";
  return "bg-slate-400";
}

function tokenize(value: string) {
  return normalizeText(value)
    .split(/[\s\-_/.,;:()]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 3);
}

function scoreIssue(taskName: string, initiative: string, issue: IssueRow) {
  const taskTokens = tokenize(taskName);
  const summary = normalizeText(issue.summary);
  const issueKey = normalizeText(issue.issue_key);
  const issueInitiative = normalizeInitiative(issue.initiative);

  let score = 0;

  if (issueInitiative === initiative) score += 10;

  for (const token of taskTokens) {
    if (summary.includes(token)) score += 5;
    if (issueKey.includes(token)) score += 2;
  }

  if (issue.issue_type === "subtask") score += 2;
  if (issue.issue_type === "story") score += 1;

  return score;
}

function findReferences(taskName: string, initiative: string, issues: IssueRow[]) {
  if (!taskName.trim()) return [];

  return issues
    .map((issue) => ({ issue, score: scoreIssue(taskName, initiative, issue) }))
    .filter((item) => Number(item.issue.total_hours ?? 0) > 0 && item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return Number(b.issue.total_hours ?? 0) - Number(a.issue.total_hours ?? 0);
    })
    .slice(0, 5)
    .map((item) => item.issue);
}

function getAverageHours(references: IssueRow[]) {
  if (!references.length) return 0;
  return (
    references.reduce((acc, item) => acc + Number(item.total_hours ?? 0), 0) /
    references.length
  );
}

function KpiCard({ label, value, helper }: { label: string; value: string; helper: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <h3 className="mt-1 text-2xl font-semibold text-slate-900">{value}</h3>
      <p className="mt-1 text-[11px] text-slate-500">{helper}</p>
    </div>
  );
}

export default function EstimadorClient({ issues = [] }: Partial<Props>) {
  const safeIssues = Array.isArray(issues) ? issues : [];

  const [projectName, setProjectName] = useState("");
  const [taskName, setTaskName] = useState("");
  const [initiative, setInitiative] = useState("FRONTEND");
  const [items, setItems] = useState<EstimateItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [savedEstimations, setSavedEstimations] = useState<SavedEstimation[]>([]);
  const [expandedSaved, setExpandedSaved] = useState<string[]>([]);

  const previewReferences = useMemo(() => {
    return findReferences(taskName, initiative, safeIssues);
  }, [taskName, initiative, safeIssues]);

  const previewSuggestedHours = getAverageHours(previewReferences);

  const totalSuggested = items.reduce((acc, item) => acc + Number(item.suggestedHours || 0), 0);
  const totalAdjusted = items.reduce((acc, item) => acc + Number(item.adjustedHours || 0), 0);
  const margin15 = totalAdjusted * 1.15;

  const totalsByInitiative = INITIATIVES.map((initiativeName) => {
    const total = items
      .filter((item) => item.initiative === initiativeName)
      .reduce((acc, item) => acc + Number(item.adjustedHours || 0), 0);

    return { initiative: initiativeName, total };
  }).filter((item) => item.total > 0);

  async function loadSavedEstimations() {
    try {
      setLoadingSaved(true);
      const response = await fetch("/api/estimations", { method: "GET", cache: "no-store" });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "No se pudieron cargar las estimaciones.");
      }

      setSavedEstimations(result.data || []);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "No se pudieron cargar las estimaciones.",
      });
    } finally {
      setLoadingSaved(false);
    }
  }

  useEffect(() => {
    loadSavedEstimations();
  }, []);

  function addItem() {
    if (!taskName.trim()) return;

    const references = findReferences(taskName, initiative, safeIssues);
    const suggestedHours = getAverageHours(references);

    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: taskName.trim(),
        initiative,
        suggestedHours,
        adjustedHours: suggestedHours,
        referenceIssues: references,
      },
    ]);

    setTaskName("");
    setMessage(null);
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function updateAdjustedHours(id: string, value: string) {
    const numberValue = Number(value);
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, adjustedHours: Number.isNaN(numberValue) ? 0 : numberValue }
          : item
      )
    );
  }

  function toggleSaved(id: string) {
    setExpandedSaved((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  function exportSavedEstimation(estimation: SavedEstimation) {
    const rows = estimation.project_estimation_items || [];
    const headers = [
      "proyecto",
      "tarea",
      "tecnologia",
      "horas_sugeridas",
      "horas_ajustadas",
      "referencias",
      "keys_referencia",
    ];

    const csvRows = rows.map((item) =>
      [
        estimation.project_name,
        item.name,
        item.initiative || "SIN DATO",
        String(item.suggested_hours ?? 0).replace(".", ","),
        String(item.adjusted_hours ?? 0).replace(".", ","),
        String(item.reference_count ?? 0),
        item.reference_keys || "",
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(";")
    );

    const csv = [headers.join(";"), ...csvRows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `estimacion-${estimation.project_name.toLowerCase().replace(/\s+/g, "-")}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  function duplicateEstimation(estimation: SavedEstimation) {
    const rows = estimation.project_estimation_items || [];

    const duplicatedItems: EstimateItem[] = rows.map((item) => ({
      id: crypto.randomUUID(),
      name: item.name,
      initiative: item.initiative || "SIN DATO",
      suggestedHours: Number(item.suggested_hours ?? 0),
      adjustedHours: Number(item.adjusted_hours ?? 0),
      referenceIssues: [],
    }));

    setProjectName(`${estimation.project_name} - copia`);
    setItems(duplicatedItems);
    setMessage({ type: "success", text: "Estimación duplicada. Podés editarla y guardarla como nueva." });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEstimation(id: string) {
    const confirmed = window.confirm(
      "¿Seguro que querés eliminar esta estimación? Esta acción no se puede deshacer."
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/estimations?id=${id}`, { method: "DELETE" });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "No se pudo eliminar la estimación.");
      }

      setMessage({ type: "success", text: result.message || "Estimación eliminada correctamente." });
      await loadSavedEstimations();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "No se pudo eliminar la estimación.",
      });
    }
  }

  async function saveEstimation() {
    setMessage(null);

    if (!projectName.trim()) {
      setMessage({ type: "error", text: "Ingresá el nombre del proyecto antes de guardar." });
      return;
    }

    if (items.length === 0) {
      setMessage({ type: "error", text: "Agregá al menos una tarea para guardar la estimación." });
      return;
    }

    try {
      setSaving(true);
      const response = await fetch("/api/estimations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName,
          totalSuggested,
          totalAdjusted,
          totalWithMargin: margin15,
          items,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "No se pudo guardar la estimación.");
      }

      setMessage({ type: "success", text: result.message || "Estimación guardada correctamente." });
      setProjectName("");
      setTaskName("");
      setItems([]);
      await loadSavedEstimations();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "No se pudo guardar la estimación.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {message && (
        <div
          className={[
            "rounded-xl border px-4 py-3 text-sm shadow-sm",
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700",
          ].join(" ")}
        >
          {message.text}
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <KpiCard label="Horas sugeridas" value={`${formatHours(totalSuggested)} h`} helper="Suma de promedios históricos" />
        <KpiCard label="Horas ajustadas" value={`${formatHours(totalAdjusted)} h`} helper="Total editable para presupuesto" />
        <KpiCard label="Con margen 15%" value={`${formatHours(margin15)} h`} helper="Recomendado para contingencia" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <Calculator size={19} />
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900">Nuevo proyecto</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Cargá las tareas/componentes futuros y comparalos contra históricos reales.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-600">Nombre del proyecto</label>
                <input
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                  placeholder="Ej: Portal de clientes"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600">Tarea o componente a estimar</label>
                <input
                  value={taskName}
                  onChange={(event) => setTaskName(event.target.value)}
                  placeholder="Ej: Login con permisos"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600">Tecnología / iniciativa</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INITIATIVES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setInitiative(item)}
                      className={[
                        "rounded-lg px-3 py-1.5 text-[11px] font-semibold transition",
                        initiative === item
                          ? "bg-violet-600 text-white shadow-md shadow-violet-100"
                          : getBadgeClass(item),
                      ].join(" ")}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={addItem}
                disabled={!taskName.trim()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-100 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                <Plus size={15} />
                Agregar tarea estimada
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Search size={16} className="text-slate-400" />
              <h3 className="text-base font-semibold text-slate-900">Históricos sugeridos</h3>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              La app busca coincidencias por texto, tecnología y tipo de issue.
            </p>

            <div className="mt-4 space-y-2">
              {previewReferences.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
                  Escribí una tarea para ver históricos similares.
                </div>
              )}

              {previewReferences.map((issue) => (
                <div key={issue.issue_key} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-violet-700">{issue.issue_key}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{issue.summary}</p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatHours(Number(issue.total_hours ?? 0))} h
                      </p>

                      {issue.jira_url && (
                        <a
                          href={issue.jira_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {previewReferences.length > 0 && (
              <div className="mt-4 rounded-xl bg-violet-50 px-4 py-3">
                <p className="text-xs text-violet-700">
                  Promedio sugerido: <span className="font-semibold">{formatHours(previewSuggestedHours)} h</span>
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Estimación del proyecto</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {projectName.trim() ? projectName : "Proyecto sin nombre todavía"}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setItems([])}
                  disabled={items.length === 0}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Limpiar
                </button>

                <button
                  type="button"
                  onClick={saveEstimation}
                  disabled={saving || items.length === 0}
                  className="flex h-9 items-center gap-2 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white shadow-md shadow-violet-100 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                >
                  <Save size={14} />
                  {saving ? "Guardando..." : "Guardar estimación"}
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tarea</th>
                    <th className="px-4 py-3">Tecnología</th>
                    <th className="px-4 py-3 text-right">Sugeridas</th>
                    <th className="px-4 py-3 text-right">Ajustadas</th>
                    <th className="px-4 py-3 text-right">Históricos</th>
                    <th className="px-4 py-3 text-center">Quitar</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                        Todavía no agregaste tareas a estimar.
                      </td>
                    </tr>
                  )}

                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{item.name}</p>
                      </td>

                      <td className="px-4 py-3">
                        <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${getBadgeClass(item.initiative)}`}>
                          {item.initiative}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatHours(item.suggestedHours)} h
                      </td>

                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          value={Number(item.adjustedHours.toFixed(1))}
                          onChange={(event) => updateAdjustedHours(item.id, event.target.value)}
                          className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-right text-xs font-semibold text-slate-800 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                        />
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">{item.referenceIssues.length}</td>

                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Total por tecnología</h3>
              <div className="mt-4 space-y-3">
                {totalsByInitiative.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
                    Sin datos todavía.
                  </div>
                )}

                {totalsByInitiative.map((item) => (
                  <div key={item.initiative} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${getDotClass(item.initiative)}`} />
                      <span className="text-xs font-medium text-slate-700">{item.initiative}</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-900">{formatHours(item.total)} h</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Resumen final</h3>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Total sugerido</span>
                  <span className="font-semibold text-slate-800">{formatHours(totalSuggested)} h</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Total ajustado</span>
                  <span className="font-semibold text-slate-800">{formatHours(totalAdjusted)} h</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="font-medium text-slate-700">Total con margen 15%</span>
                  <span className="text-lg font-semibold text-violet-700">{formatHours(margin15)} h</span>
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-xs leading-5 text-slate-500">
                  Esta primera versión calcula promedios históricos según coincidencias de texto. Luego podemos mejorarla con etiquetas, complejidad, tipo de tarea y programador.
                </p>
              </div>
            </div>
          </section>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Estimaciones guardadas</h3>
            <p className="mt-1 text-xs text-slate-500">Últimas estimaciones persistidas en Supabase.</p>
          </div>

          <button
            type="button"
            onClick={loadSavedEstimations}
            disabled={loadingSaved}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loadingSaved ? "Actualizando..." : "Actualizar"}
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Proyecto</th>
                <th className="px-4 py-3 text-right">Sugeridas</th>
                <th className="px-4 py-3 text-right">Ajustadas</th>
                <th className="px-4 py-3 text-right">Con margen</th>
                <th className="px-4 py-3 text-right">Fecha</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {savedEstimations.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                    Todavía no hay estimaciones guardadas.
                  </td>
                </tr>
              )}

              {savedEstimations.map((estimation) => {
                const isOpen = expandedSaved.includes(estimation.id);
                const estimationItems = estimation.project_estimation_items || [];

                return (
                  <React.Fragment key={estimation.id}>
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => toggleSaved(estimation.id)} className="flex items-center gap-2 text-left">
                          <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-slate-600">
                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </span>
                          <span>
                            <span className="block font-semibold text-slate-800">{estimation.project_name}</span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">{estimationItems.length} tarea/s estimadas</span>
                          </span>
                        </button>
                      </td>

                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatHours(Number(estimation.total_suggested ?? 0))} h
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatHours(Number(estimation.total_adjusted ?? 0))} h
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-violet-700">
                        {formatHours(Number(estimation.total_with_margin ?? 0))} h
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">{formatDate(estimation.created_at)}</td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => duplicateEstimation(estimation)}
                            title="Duplicar estimación"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportSavedEstimation(estimation)}
                            title="Exportar CSV"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Download size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEstimation(estimation.id)}
                            title="Eliminar estimación"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr>
                        <td colSpan={6} className="bg-slate-50 px-4 py-3">
                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-white text-[11px] uppercase text-slate-500">
                                <tr>
                                  <th className="px-4 py-3">Tarea</th>
                                  <th className="px-4 py-3">Tecnología</th>
                                  <th className="px-4 py-3 text-right">Sugeridas</th>
                                  <th className="px-4 py-3 text-right">Ajustadas</th>
                                  <th className="px-4 py-3 text-right">Referencias</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {estimationItems.map((item) => (
                                  <tr key={item.id}>
                                    <td className="px-4 py-3">
                                      <p className="font-medium text-slate-800">{item.name}</p>
                                      {item.reference_keys && (
                                        <p className="mt-0.5 text-[11px] text-slate-500">Ref: {item.reference_keys}</p>
                                      )}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${getBadgeClass(item.initiative || "SIN DATO")}`}>
                                        {item.initiative || "SIN DATO"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right text-slate-600">
                                      {formatHours(Number(item.suggested_hours ?? 0))} h
                                    </td>
                                    <td className="px-4 py-3 text-right font-medium text-slate-800">
                                      {formatHours(Number(item.adjusted_hours ?? 0))} h
                                    </td>
                                    <td className="px-4 py-3 text-right text-slate-600">{item.reference_count ?? 0}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
