"use client";

import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Filter,
  Search,
} from "lucide-react";
import React, { useMemo, useState } from "react";

type WorklogRow = {
  issue_key: string | null;
  issue_type: string | null;
  summary: string | null;
  parent_key: string | null;
  initiative: string | null;
  assignee: string | null;
  work_date: string | null;
  hours: number | null;
};

type IssueRow = {
  issue_key: string;
  jira_url: string | null;
};

type Props = {
  worklogs: WorklogRow[];
  issues: IssueRow[];
};

type DayGroup = {
  date: string;
  totalHours: number;
  entries: WorklogRow[];
  initiatives: string[];
  issuesCount: number;
};

const INITIATIVES = ["TODAS", "ORACLE", "JAVA", "FRONTEND", "SIN DATO"];
const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function normalizeInitiative(value: string | null | undefined) {
  return value || "SIN DATO";
}

function normalizeText(value: string | null | undefined) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function formatHours(value: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function getTodayYearMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  return `${year}-${month}`;
}

function getDaysInMonth(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();

  return Array.from({ length: lastDay }, (_, index) => {
    const day = `${index + 1}`.padStart(2, "0");
    return `${yearMonth}-${day}`;
  });
}

function getDayNumber(date: string) {
  return Number(date.split("-")[2]);
}

function getWeekday(date: string) {
  return new Intl.DateTimeFormat("es-AR", { weekday: "short" })
    .format(new Date(`${date}T00:00:00`))
    .replace(".", "")
    .toUpperCase();
}

function isWeekend(date: string) {
  const day = new Date(`${date}T00:00:00`).getDay();
  return day === 0 || day === 6;
}

function getMonthLabel(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

function getSemaphore(totalHours: number, weekend: boolean) {
  if (weekend && totalHours === 0) {
    return {
      label: "Fin de semana",
      dot: "bg-slate-300",
      cell: "bg-slate-50 text-slate-400 border-slate-100",
      badge: "bg-slate-100 text-slate-500",
    };
  }

  if (totalHours >= 9) {
    return {
      label: "Sobrecarga",
      dot: "bg-blue-500",
      cell: "bg-blue-50 text-blue-700 border-blue-100",
      badge: "bg-blue-100 text-blue-700",
    };
  }

  if (totalHours >= 8) {
    return {
      label: "Completo",
      dot: "bg-emerald-500",
      cell: "bg-emerald-50 text-emerald-700 border-emerald-100",
      badge: "bg-emerald-100 text-emerald-700",
    };
  }

  if (totalHours > 0) {
    return {
      label: "Parcial",
      dot: "bg-amber-500",
      cell: "bg-amber-50 text-amber-700 border-amber-100",
      badge: "bg-amber-100 text-amber-700",
    };
  }

  return {
    label: "Sin imputar",
    dot: "bg-red-500",
    cell: "bg-red-50 text-red-700 border-red-100",
    badge: "bg-red-100 text-red-700",
  };
}

function getInitiativeBadge(initiative: string) {
  if (initiative === "ORACLE") return "bg-violet-100 text-violet-700";
  if (initiative === "JAVA") return "bg-blue-100 text-blue-700";
  if (initiative === "FRONTEND") return "bg-cyan-100 text-cyan-700";
  return "bg-slate-100 text-slate-600";
}

function getIssueUrl(issueKey: string | null, issueUrlMap: Map<string, string | null>) {
  if (!issueKey) return null;
  return issueUrlMap.get(issueKey) || `https://factoriamindata.atlassian.net/browse/${issueKey}`;
}

function KpiCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <h3 className="mt-1 text-xl font-semibold text-slate-900">{value}</h3>
      <p className="mt-1 text-[10px] text-slate-500">{helper}</p>
    </div>
  );
}

export default function ImputacionesClient({
  worklogs = [],
  issues = [],
}: Partial<Props>) {
  const safeWorklogs = Array.isArray(worklogs) ? worklogs : [];
  const safeIssues = Array.isArray(issues) ? issues : [];

  const assignees = useMemo(() => {
    return Array.from(
      new Set(safeWorklogs.map((item) => item.assignee).filter(Boolean) as string[])
    ).sort((a, b) => a.localeCompare(b));
  }, [safeWorklogs]);

  const [selectedAssignee, setSelectedAssignee] = useState(assignees[0] || "TODOS");
  const [selectedMonth, setSelectedMonth] = useState(getTodayYearMonth());
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedInitiative, setSelectedInitiative] = useState("TODAS");
  const [query, setQuery] = useState("");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [expandedDays, setExpandedDays] = useState<string[]>([]);

  const issueUrlMap = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const issue of safeIssues) {
      map.set(issue.issue_key, issue.jira_url);
    }
    return map;
  }, [safeIssues]);

  const filteredWorklogs = useMemo(() => {
    const search = normalizeText(query);
    const monthDays = getDaysInMonth(selectedMonth);
    const monthStart = monthDays[0];
    const monthEnd = monthDays[monthDays.length - 1];
    const start = fromDate || monthStart;
    const end = toDate || monthEnd;

    return safeWorklogs
      .filter((item) => item.work_date)
      .filter((item) => {
        const date = item.work_date || "";
        const initiative = normalizeInitiative(item.initiative);

        if (selectedAssignee !== "TODOS" && item.assignee !== selectedAssignee) return false;
        if (selectedInitiative !== "TODAS" && initiative !== selectedInitiative) return false;
        if (date < start || date > end) return false;

        if (!search) return true;

        return (
          normalizeText(item.issue_key).includes(search) ||
          normalizeText(item.summary).includes(search) ||
          normalizeText(item.assignee).includes(search) ||
          normalizeText(item.issue_type).includes(search) ||
          normalizeText(item.initiative).includes(search)
        );
      })
      .sort((a, b) => String(b.work_date).localeCompare(String(a.work_date)));
  }, [safeWorklogs, selectedAssignee, selectedInitiative, selectedMonth, fromDate, toDate, query]);

  const dayGroups = useMemo(() => {
    const map = new Map<string, WorklogRow[]>();

    for (const item of filteredWorklogs) {
      if (!item.work_date) continue;
      const list = map.get(item.work_date) || [];
      list.push(item);
      map.set(item.work_date, list);
    }

    return Array.from(map.entries())
      .map(([date, entries]) => {
        const initiatives = Array.from(
          new Set(entries.map((item) => normalizeInitiative(item.initiative)))
        );

        return {
          date,
          entries: entries.sort((a, b) => Number(b.hours ?? 0) - Number(a.hours ?? 0)),
          totalHours: entries.reduce((acc, item) => acc + Number(item.hours ?? 0), 0),
          initiatives,
          issuesCount: new Set(entries.map((item) => item.issue_key).filter(Boolean)).size,
        } as DayGroup;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredWorklogs]);

  const dayMap = useMemo(() => {
    const map = new Map<string, DayGroup>();
    for (const day of dayGroups) map.set(day.date, day);
    return map;
  }, [dayGroups]);

  const monthDays = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const stats = useMemo(() => {
    const totalHours = dayGroups.reduce((acc, item) => acc + item.totalHours, 0);
    const imputedDays = dayGroups.filter((item) => item.totalHours > 0).length;
    const workingDays = monthDays.filter((date) => !isWeekend(date)).length;
    const daysWithout = monthDays.filter(
      (date) => !isWeekend(date) && !dayMap.has(date)
    ).length;
    const partialDays = dayGroups.filter(
      (item) => item.totalHours > 0 && item.totalHours < 8 && !isWeekend(item.date)
    ).length;
    const overloadedDays = dayGroups.filter((item) => item.totalHours >= 9).length;
    const average = imputedDays > 0 ? totalHours / imputedDays : 0;
    const issues = new Set(filteredWorklogs.map((item) => item.issue_key).filter(Boolean)).size;

    const initiativeTotals = filteredWorklogs.reduce<Record<string, number>>((acc, item) => {
      const key = normalizeInitiative(item.initiative);
      acc[key] = (acc[key] || 0) + Number(item.hours ?? 0);
      return acc;
    }, {});

    const mainInitiative = Object.entries(initiativeTotals).sort((a, b) => b[1] - a[1])[0];

    return {
      totalHours,
      imputedDays,
      workingDays,
      daysWithout,
      partialDays,
      overloadedDays,
      average,
      issues,
      mainInitiative: mainInitiative?.[0] || "-",
      mainInitiativeHours: mainInitiative?.[1] || 0,
    };
  }, [dayGroups, filteredWorklogs, monthDays, dayMap]);

  const alerts = useMemo(() => {
    const result: string[] = [];

    if (stats.daysWithout > 0) {
      result.push(`${stats.daysWithout} día/s hábil/es sin imputación en el período.`);
    }

    if (stats.partialDays > 0) {
      result.push(`${stats.partialDays} día/s con imputación parcial menor a 8 h.`);
    }

    if (stats.overloadedDays > 0) {
      result.push(`${stats.overloadedDays} día/s con 9 h o más, revisar posible sobrecarga.`);
    }

    if (stats.mainInitiative !== "-") {
      result.push(`${stats.mainInitiative} concentra ${formatHours(stats.mainInitiativeHours)} h.`);
    }

    if (result.length === 0) {
      result.push("Sin alertas relevantes para los filtros seleccionados.");
    }

    return result;
  }, [stats]);

  function toggleDay(date: string) {
    setExpandedDays((current) =>
      current.includes(date)
        ? current.filter((item) => item !== date)
        : [...current, date]
    );
  }

  function selectCalendarDay(date: string) {
    setSelectedDay(date);
    setExpandedDays((current) => (current.includes(date) ? current : [date, ...current]));
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle size={18} />
            </div>

            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Alertas del período</h3>
              <p className="mt-1 text-[11px] text-slate-600">
                Control rápido para detectar días sin imputar, jornadas parciales o sobrecarga.
              </p>
            </div>
          </div>

          <div className="grid flex-1 gap-2 md:grid-cols-2 xl:max-w-[880px] xl:grid-cols-4">
            {alerts.map((alert, index) => (
              <div
                key={`${alert}-${index}`}
                className="rounded-lg border border-amber-200 bg-white/70 px-3 py-2 text-[11px] leading-4 text-amber-800"
              >
                {alert}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-slate-400" />
          <h3 className="text-[15px] font-semibold text-slate-900">Filtros</h3>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div>
            <label className="text-[11px] font-medium text-slate-600">Programador</label>
            <select
              value={selectedAssignee}
              onChange={(event) => setSelectedAssignee(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            >
              <option value="TODOS">Todos</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600">Mes</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) => {
                setSelectedMonth(event.target.value);
                setFromDate("");
                setToDate("");
              }}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600">Desde</label>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600">Hasta</label>
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600">Iniciativa</label>
            <select
              value={selectedInitiative}
              onChange={(event) => setSelectedInitiative(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            >
              {INITIATIVES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600">Buscar</label>
            <div className="mt-1 flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
              <Search size={14} className="text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Issue, resumen..."
                className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Horas" value={`${formatHours(stats.totalHours)} h`} helper="Total filtrado" />
        <KpiCard label="Días imputados" value={String(stats.imputedDays)} helper={`${stats.workingDays} hábiles en el mes`} />
        <KpiCard label="Sin imputar" value={String(stats.daysWithout)} helper="Días hábiles sin carga" />
        <KpiCard label="Promedio" value={`${formatHours(stats.average)} h`} helper="Por día imputado" />
        <KpiCard label="Issues" value={String(stats.issues)} helper="Trabajadas en el período" />
        <KpiCard label="Principal" value={stats.mainInitiative} helper={`${formatHours(stats.mainInitiativeHours)} h`} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">
              Calendario mensual · {getMonthLabel(selectedMonth)}
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Ocupa todo el ancho para visualizar mejor el semáforo diario. Click en un día para desplegar detalle.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-[10px] text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Completo</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Parcial</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" /> Sin imputar</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" /> Sobrecarga</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2">
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => (
            <div key={day} className="rounded-lg bg-slate-50 px-2 py-2 text-center text-[11px] font-semibold uppercase text-slate-500">
              {day}
            </div>
          ))}

          {Array.from({ length: (new Date(`${monthDays[0]}T00:00:00`).getDay() + 6) % 7 }).map((_, index) => (
            <div key={`empty-${index}`} />
          ))}

          {monthDays.map((date) => {
            const group = dayMap.get(date);
            const total = group?.totalHours || 0;
            const semaphore = getSemaphore(total, isWeekend(date));
            const isSelected = selectedDay === date;

            return (
              <button
                key={date}
                type="button"
                onClick={() => selectCalendarDay(date)}
                className={[
                  "min-h-[86px] rounded-xl border p-2 text-left transition hover:shadow-sm",
                  semaphore.cell,
                  isSelected ? "ring-2 ring-violet-300" : "",
                ].join(" ")}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase opacity-70">{getWeekday(date)}</p>
                    <p className="text-lg font-semibold leading-none">{getDayNumber(date)}</p>
                  </div>
                  <span className={`h-2.5 w-2.5 rounded-full ${semaphore.dot}`} />
                </div>

                <div className="mt-3">
                  <p className="text-[15px] font-semibold leading-none">{formatHours(total)} h</p>
                  <p className="mt-1 text-[10px] opacity-70">{group ? `${group.issuesCount} issue/s` : semaphore.label}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Detalle por día</h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Los días aparecen plegados para evitar que la vista sea extensa. Desplegá solo el día que necesites revisar.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setExpandedDays(dayGroups.map((item) => item.date))}
            className="h-8 rounded-lg border border-slate-200 px-3 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
          >
            Desplegar todos
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Día</th>
                <th className="px-4 py-3 text-right">Horas</th>
                <th className="px-4 py-3 text-right">Issues</th>
                <th className="px-4 py-3">Estado</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {dayGroups.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">
                    No hay imputaciones para los filtros seleccionados.
                  </td>
                </tr>
              )}

              {dayGroups.map((day) => {
                const isOpen = expandedDays.includes(day.date);
                const semaphore = getSemaphore(day.totalHours, isWeekend(day.date));

                return (
                  <React.Fragment key={day.date}>
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleDay(day.date)}
                          className="flex items-center gap-2 text-left"
                        >
                          <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-slate-600">
                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </span>
                          <span>
                            <span className="block font-semibold text-slate-800 capitalize">{formatDate(day.date)}</span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {day.initiatives.join(" · ")}
                            </span>
                          </span>
                        </button>
                      </td>

                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                        {formatHours(day.totalHours)} h
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">
                        {day.issuesCount}
                      </td>

                      <td className="px-4 py-3">
                        <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${semaphore.badge}`}>
                          {semaphore.label}
                        </span>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr>
                        <td colSpan={4} className="bg-slate-50 px-4 py-3">
                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-white text-[11px] uppercase text-slate-500">
                                <tr>
                                  <th className="px-4 py-3">Issue</th>
                                  <th className="px-4 py-3">Resumen</th>
                                  <th className="px-4 py-3">Tecnología</th>
                                  <th className="px-4 py-3">Tipo</th>
                                  <th className="px-4 py-3 text-right">Horas</th>
                                  <th className="px-4 py-3 text-center">Jira</th>
                                </tr>
                              </thead>

                              <tbody className="divide-y divide-slate-100">
                                {day.entries.map((entry, index) => {
                                  const url = getIssueUrl(entry.issue_key, issueUrlMap);
                                  const initiative = normalizeInitiative(entry.initiative);

                                  return (
                                    <tr key={`${day.date}-${entry.issue_key}-${index}`}>
                                      <td className="px-4 py-3 font-semibold text-violet-700">
                                        {entry.issue_key || "-"}
                                      </td>
                                      <td className="px-4 py-3">
                                        <p className="max-w-[520px] truncate text-slate-700">{entry.summary || "-"}</p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">{entry.assignee || "Sin usuario"}</p>
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${getInitiativeBadge(initiative)}`}>
                                          {initiative}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-slate-600">{entry.issue_type || "-"}</td>
                                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                                        {formatHours(Number(entry.hours ?? 0))} h
                                      </td>
                                      <td className="px-4 py-3 text-center">
                                        {url ? (
                                          <a
                                            href={url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                                          >
                                            <ExternalLink size={13} />
                                          </a>
                                        ) : (
                                          <span className="text-slate-300">-</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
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
