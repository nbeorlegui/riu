"use client";

import {
  Download,
  ExternalLink,
  FileDown,
  Maximize2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

type IssueRow = {
  issue_key: string;
  issue_type: string | null;
  summary: string | null;
  parent_key: string | null;
  initiative: string | null;
  total_hours: number | null;
  assignee: string | null;
  jira_url: string | null;
};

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

type Props = {
  issues: IssueRow[];
  worklogs: WorklogRow[];
};

type DailyEntry = {
  date: string;
  assignee: string;
  hours: number;
};

type GanttRow = {
  key: string;
  title: string;
  type: string;
  initiative: string;
  startDate: string;
  endDate: string;
  totalHours: number;
  programmers: string[];
  entries: DailyEntry[];
  jiraUrl?: string | null;
};

type ModalState = {
  title: string;
  subtitle: string;
  rows: GanttRow[];
  initiative: string;
} | null;

const INITIATIVES = ["ORACLE", "JAVA", "FRONTEND", "SIN DATO"];

const DAY_WIDTH = 22;
const LEFT_PANEL_WIDTH = 240;

function normalizeInitiative(value: string | null | undefined) {
  return value || "SIN DATO";
}

function formatHours(value: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function parseDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatDate(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number) {
  const date = parseDate(dateStr);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

function daysBetween(start: string, end: string) {
  const startDate = parseDate(start);
  const endDate = parseDate(end);
  const diff = endDate.getTime() - startDate.getTime();

  return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
}

function dateDiff(start: string, current: string) {
  const startDate = parseDate(start);
  const currentDate = parseDate(current);
  const diff = currentDate.getTime() - startDate.getTime();

  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
}

function eachDayBetween(start: string, end: string) {
  const total = daysBetween(start, end);
  return Array.from({ length: total }, (_, index) => addDays(start, index));
}

function getMonthLabel(dateStr: string) {
  return new Intl.DateTimeFormat("es-AR", {
    month: "short",
    year: "2-digit",
  }).format(parseDate(dateStr));
}

function getDayNumber(dateStr: string) {
  return parseDate(dateStr).getDate();
}

function getWeekdayShort(dateStr: string) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
  })
    .format(parseDate(dateStr))
    .slice(0, 2)
    .toUpperCase();
}

function getColorClass(initiative: string) {
  if (initiative === "ORACLE") return "bg-violet-500";
  if (initiative === "JAVA") return "bg-blue-500";
  if (initiative === "FRONTEND") return "bg-cyan-500";
  return "bg-slate-400";
}

function getColorHex(initiative: string) {
  if (initiative === "ORACLE") return "#8b5cf6";
  if (initiative === "JAVA") return "#3b82f6";
  if (initiative === "FRONTEND") return "#06b6d4";
  return "#94a3b8";
}

function getBadgeClass(initiative: string) {
  if (initiative === "ORACLE") return "bg-violet-100 text-violet-700";
  if (initiative === "JAVA") return "bg-blue-100 text-blue-700";
  if (initiative === "FRONTEND") return "bg-cyan-100 text-cyan-700";
  return "bg-slate-100 text-slate-600";
}

function mergeDailyEntries(worklogs: WorklogRow[]) {
  const map = new Map<string, DailyEntry>();

  for (const item of worklogs) {
    if (!item || !item.work_date) continue;

    const assignee = item.assignee || "Sin asignar";
    const key = `${item.work_date}-${assignee}`;

    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        date: item.work_date,
        assignee,
        hours: Number(item.hours ?? 0),
      });
    } else {
      existing.hours += Number(item.hours ?? 0);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.assignee.localeCompare(b.assignee);
  });
}

function exportCsv(filename: string, rows: GanttRow[]) {
  const headers = [
    "key",
    "titulo",
    "tipo",
    "iniciativa",
    "fecha_inicio",
    "fecha_fin",
    "horas",
    "programadores",
    "detalle_diario",
    "jira",
  ];

  const csvRows = rows.map((row) => {
    const detail = row.entries
      .map((entry) => `${entry.date} - ${entry.assignee}: ${entry.hours}h`)
      .join(" | ");

    return [
      row.key,
      row.title,
      row.type,
      row.initiative,
      row.startDate,
      row.endDate,
      String(row.totalHours).replace(".", ","),
      row.programmers.join(", "),
      detail,
      row.jiraUrl || "",
    ]
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(";");
  });

  const csv = [headers.join(";"), ...csvRows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}

function buildPrintHtml(
  title: string,
  subtitle: string,
  rows: GanttRow[],
  initiative: string
) {
  if (!rows.length) {
    return `
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 18px; color: #0f172a; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <p>${subtitle}</p>
          <p>No hay datos para exportar.</p>
        </body>
      </html>
    `;
  }

  const firstDate = rows.reduce(
    (min, row) => (row.startDate < min ? row.startDate : min),
    rows[0].startDate
  );

  const lastDate = rows.reduce(
    (max, row) => (row.endDate > max ? row.endDate : max),
    rows[0].endDate
  );

  const days = eachDayBetween(firstDate, lastDate);
  const printDayWidth = 11;
  const printLeftWidth = 210;
  const timelineWidth = days.length * printDayWidth;

  const headerDays = days
    .map(
      (day) => `
        <div class="day">
          <span>${getDayNumber(day)}</span>
        </div>
      `
    )
    .join("");

  const rowsHtml = rows
    .map((row) => {
      const blocks = row.entries
        .map((entry) => {
          const offset = dateDiff(firstDate, entry.date);
          const left = offset * printDayWidth + 1;

          return `
            <div
              class="daily-block"
              style="left:${left}px;background:${getColorHex(initiative)};"
              title="${entry.assignee} - ${formatHours(entry.hours)} h"
            >
              ${formatHours(entry.hours).replace(",0", "")}
            </div>
          `;
        })
        .join("");

      return `
        <div class="row">
          <div class="left">
            <div class="key">${row.key}</div>
            <div class="title">${row.title}</div>
            <div class="meta">${formatHours(row.totalHours)} h · ${
              row.programmers.length
            } prog.</div>
          </div>

          <div class="timeline" style="width:${timelineWidth}px;">
            ${days.map(() => `<div class="grid-cell"></div>`).join("")}
            ${blocks}
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <html>
      <head>
        <title>${title}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 8mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 0;
          }

          h1 {
            margin: 0;
            font-size: 18px;
            line-height: 1.2;
          }

          p {
            margin: 4px 0 14px;
            font-size: 11px;
            color: #64748b;
          }

          .board {
            border: 1px solid #dbe3ef;
            border-radius: 10px;
            overflow: hidden;
            width: ${printLeftWidth + timelineWidth}px;
            max-width: 100%;
          }

          .header {
            display: grid;
            grid-template-columns: ${printLeftWidth}px ${timelineWidth}px;
            background: #f8fafc;
            border-bottom: 1px solid #dbe3ef;
          }

          .header-left {
            padding: 8px 10px;
            border-right: 1px solid #dbe3ef;
            font-size: 10px;
            font-weight: 700;
            color: #475569;
            text-transform: uppercase;
          }

          .header-days {
            display: flex;
          }

          .day {
            width: ${printDayWidth}px;
            height: 26px;
            border-right: 1px solid #e2e8f0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 7px;
            color: #64748b;
          }

          .row {
            display: grid;
            grid-template-columns: ${printLeftWidth}px ${timelineWidth}px;
            min-height: 42px;
            border-bottom: 1px solid #edf2f7;
          }

          .left {
            padding: 7px 10px;
            border-right: 1px solid #dbe3ef;
          }

          .key {
            font-size: 10px;
            font-weight: 700;
          }

          .title {
            margin-top: 2px;
            font-size: 8px;
            color: #64748b;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .meta {
            margin-top: 4px;
            font-size: 8px;
            color: #475569;
          }

          .timeline {
            position: relative;
            display: flex;
            min-height: 42px;
          }

          .grid-cell {
            width: ${printDayWidth}px;
            border-right: 1px solid #edf2f7;
          }

          .daily-block {
            position: absolute;
            top: 13px;
            height: 13px;
            min-width: 10px;
            border-radius: 3px;
            color: white;
            font-size: 6px;
            font-weight: 700;
            line-height: 13px;
            text-align: center;
            padding: 0 1px;
            overflow: hidden;
          }
        </style>
      </head>

      <body>
        <h1>${title}</h1>
        <p>${subtitle}</p>

        <div class="board">
          <div class="header">
            <div class="header-left">Nombre / horas</div>
            <div class="header-days">${headerDays}</div>
          </div>

          ${rowsHtml}
        </div>
      </body>
    </html>
  `;
}

function exportSelectedPdf(
  title: string,
  subtitle: string,
  rows: GanttRow[],
  initiative: string
) {
  const printWindow = window.open("", "_blank", "width=1280,height=900");

  if (!printWindow) return;

  printWindow.document.open();
  printWindow.document.write(buildPrintHtml(title, subtitle, rows, initiative));
  printWindow.document.close();

  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 300);
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: any;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
    >
      <Icon size={13} />
      {label}
    </button>
  );
}

function VisualGanttBoard({
  rows,
  initiative,
}: {
  rows: GanttRow[];
  initiative: string;
}) {
  if (!rows.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
        No hay datos para mostrar.
      </div>
    );
  }

  const firstDate = rows.reduce(
    (min, row) => (row.startDate < min ? row.startDate : min),
    rows[0].startDate
  );

  const lastDate = rows.reduce(
    (max, row) => (row.endDate > max ? row.endDate : max),
    rows[0].endDate
  );

  const days = eachDayBetween(firstDate, lastDate);
  const timelineWidth = days.length * DAY_WIDTH;

  const monthGroups: { label: string; count: number }[] = [];

  for (const day of days) {
    const label = getMonthLabel(day);
    const last = monthGroups[monthGroups.length - 1];

    if (last && last.label === label) {
      last.count += 1;
    } else {
      monthGroups.push({ label, count: 1 });
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <div
        style={{
          minWidth: LEFT_PANEL_WIDTH + timelineWidth,
        }}
      >
        <div
          className="grid border-b border-slate-200 bg-slate-50"
          style={{
            gridTemplateColumns: `${LEFT_PANEL_WIDTH}px ${timelineWidth}px`,
          }}
        >
          <div className="border-r border-slate-200 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Nombre / horas
            </p>
          </div>

          <div>
            <div className="flex border-b border-slate-200">
              {monthGroups.map((group, index) => (
                <div
                  key={`${group.label}-${index}`}
                  className="border-r border-slate-200 px-1 py-1.5 text-center text-[10px] font-semibold uppercase text-slate-500"
                  style={{ width: group.count * DAY_WIDTH }}
                >
                  {group.label}
                </div>
              ))}
            </div>

            <div className="flex">
              {days.map((day) => (
                <div
                  key={day}
                  className="flex h-8 flex-col items-center justify-center border-r border-slate-200 text-[9px] text-slate-500"
                  style={{ width: DAY_WIDTH }}
                >
                  <span className="leading-none">{getDayNumber(day)}</span>
                  <span className="mt-0.5 leading-none text-[8px] uppercase text-slate-400">
                    {getWeekdayShort(day)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => (
            <div
              key={row.key}
              className="grid"
              style={{
                gridTemplateColumns: `${LEFT_PANEL_WIDTH}px ${timelineWidth}px`,
              }}
            >
              <div className="border-r border-slate-200 px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800">
                      {row.key}
                    </p>

                    <p className="mt-0.5 truncate text-[10px] text-slate-500">
                      {row.title}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">
                        {row.programmers.length} prog.
                      </span>

                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${getBadgeClass(
                          initiative
                        )}`}
                      >
                        {row.type}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-semibold text-slate-800">
                      {formatHours(row.totalHours)} h
                    </p>

                    {row.jiraUrl ? (
                      <a
                        href={row.jiraUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                      >
                        <ExternalLink size={12} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="relative h-[54px]">
                <div className="absolute inset-0 flex">
                  {days.map((day, index) => (
                    <div
                      key={`${row.key}-${day}-${index}`}
                      className="h-full border-r border-slate-100"
                      style={{ width: DAY_WIDTH }}
                    />
                  ))}
                </div>

                <div className="absolute inset-0">
                  {row.entries.map((entry, entryIndex) => {
                    const left = dateDiff(firstDate, entry.date) * DAY_WIDTH + 2;

                    const sameDayIndex = row.entries
                      .filter((item) => item.date === entry.date)
                      .findIndex(
                        (item) =>
                          item.assignee === entry.assignee &&
                          item.hours === entry.hours
                      );

                    const top = 9 + Math.max(0, sameDayIndex) * 15;

                    return (
                      <div
                        key={`${entry.date}-${entry.assignee}-${entryIndex}`}
                        className={`absolute flex h-3.5 items-center justify-center rounded-[4px] px-0.5 text-[8px] font-semibold text-white shadow-sm ${getColorClass(
                          initiative
                        )}`}
                        style={{
                          left,
                          top,
                          width: DAY_WIDTH - 4,
                        }}
                        title={`${entry.date} · ${entry.assignee} · ${formatHours(
                          entry.hours
                        )} h`}
                      >
                        {formatHours(entry.hours).replace(",0", "")}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GanttCard({
  title,
  subtitle,
  rows,
  initiative,
  visibleRows = 5,
  onOpenFull,
  onExportExcel,
  onExportPdf,
}: {
  title: string;
  subtitle: string;
  rows: GanttRow[];
  initiative: string;
  visibleRows?: number;
  onOpenFull: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
}) {
  const visibleRowsData = rows.slice(0, visibleRows);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <ActionButton icon={Maximize2} label="Ver completo" onClick={onOpenFull} />
          <ActionButton icon={Download} label="Excel" onClick={onExportExcel} />
          <ActionButton icon={FileDown} label="PDF" onClick={onExportPdf} />
        </div>
      </div>

      <div className="mt-3">
        <VisualGanttBoard rows={visibleRowsData} initiative={initiative} />
      </div>

      <p className="mt-2 text-[10px] text-slate-500">
        Mostrando {Math.min(visibleRows, rows.length)} de {rows.length} registros.
      </p>
    </section>
  );
}

function FullModal({
  modal,
  onClose,
}: {
  modal: ModalState;
  onClose: () => void;
}) {
  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="max-h-[92vh] w-full max-w-[1400px] overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">
              {modal.title}
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">{modal.subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <ActionButton
              icon={Download}
              label="Excel"
              onClick={() =>
                exportCsv(
                  modal.title.toLowerCase().replace(/\s+/g, "-"),
                  modal.rows
                )
              }
            />

            <ActionButton
              icon={FileDown}
              label="PDF"
              onClick={() =>
                exportSelectedPdf(
                  modal.title,
                  modal.subtitle,
                  modal.rows,
                  modal.initiative
                )
              }
            />

            <button
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="max-h-[78vh] overflow-auto p-4">
          <VisualGanttBoard rows={modal.rows} initiative={modal.initiative} />
        </div>
      </div>
    </div>
  );
}

export default function GanttExplorer({
  issues = [],
  worklogs = [],
}: Partial<Props>) {
  const safeIssues = Array.isArray(issues) ? issues : [];
  const safeWorklogs = Array.isArray(worklogs) ? worklogs : [];

  const [selectedInitiative, setSelectedInitiative] = useState("ORACLE");
  const [modal, setModal] = useState<ModalState>(null);

  const initiativesAvailable = INITIATIVES.filter((initiative) =>
    safeWorklogs.some((worklog) => {
      if (!worklog) return false;
      return normalizeInitiative(worklog.initiative) === initiative;
    })
  );

  const finalInitiatives =
    initiativesAvailable.length > 0 ? initiativesAvailable : INITIATIVES;

  const activeInitiative = finalInitiatives.includes(selectedInitiative)
    ? selectedInitiative
    : finalInitiatives[0] || "ORACLE";

  const data = useMemo(() => {
    const initiative = activeInitiative;

    const initiativeIssues = safeIssues.filter((issue) => {
      if (!issue) return false;
      return normalizeInitiative(issue.initiative) === initiative;
    });

    const initiativeWorklogs = safeWorklogs.filter((worklog) => {
      if (!worklog) return false;
      return normalizeInitiative(worklog.initiative) === initiative;
    });

    const epics = initiativeIssues.filter((issue) => issue.issue_type === "epic");

    const epicRows = epics
      .map((epic) => {
        const children = initiativeIssues.filter(
          (issue) => issue.parent_key === epic.issue_key
        );

        const childKeys = children.map((item) => item.issue_key);

        const relatedWorklogs = initiativeWorklogs.filter(
          (worklog) =>
            worklog.issue_key === epic.issue_key ||
            worklog.parent_key === epic.issue_key ||
            childKeys.includes(String(worklog.issue_key))
        );

        const validDates = relatedWorklogs
          .map((item) => item.work_date)
          .filter(Boolean) as string[];

        const entries = mergeDailyEntries(relatedWorklogs);

        const totalHours = entries.reduce(
          (acc, item) => acc + Number(item.hours ?? 0),
          0
        );

        if (validDates.length === 0 && totalHours <= 0) return null;

        const programmers = Array.from(
          new Set(entries.map((item) => item.assignee).filter(Boolean))
        );

        return {
          key: epic.issue_key,
          title: epic.summary || "-",
          type: "epic",
          initiative,
          startDate: validDates.sort()[0],
          endDate: validDates.sort()[validDates.length - 1],
          totalHours,
          programmers,
          entries,
          jiraUrl: epic.jira_url,
        } as GanttRow;
      })
      .filter(Boolean)
      .sort((a, b) => b!.totalHours - a!.totalHours) as GanttRow[];

    const issueMap = new Map<string, WorklogRow[]>();

    for (const worklog of initiativeWorklogs) {
      if (!worklog.issue_key || !worklog.work_date) continue;

      const list = issueMap.get(worklog.issue_key) || [];
      list.push(worklog);
      issueMap.set(worklog.issue_key, list);
    }

    const issueRows = Array.from(issueMap.entries())
      .map(([issueKey, logs]) => {
        const issue = initiativeIssues.find((item) => item.issue_key === issueKey);
        const entries = mergeDailyEntries(logs);

        if (entries.length === 0) return null;

        const dates = entries.map((entry) => entry.date);
        const programmers = Array.from(
          new Set(entries.map((entry) => entry.assignee).filter(Boolean))
        );

        return {
          key: issueKey,
          title: logs[0]?.summary || issue?.summary || "-",
          type: logs[0]?.issue_type || issue?.issue_type || "-",
          initiative,
          startDate: dates.sort()[0],
          endDate: dates.sort()[dates.length - 1],
          totalHours: entries.reduce((acc, entry) => acc + entry.hours, 0),
          programmers,
          entries,
          jiraUrl: issue?.jira_url,
        } as GanttRow;
      })
      .filter(Boolean)
      .sort((a, b) => b!.totalHours - a!.totalHours) as GanttRow[];

    const totalHours = issueRows.reduce((acc, item) => acc + item.totalHours, 0);

    const users = Array.from(
      new Set(issueRows.flatMap((item) => item.programmers))
    ).length;

    return {
      initiative,
      epicRows,
      issueRows,
      totalHours,
      users,
    };
  }, [safeIssues, safeWorklogs, activeInitiative]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">
              Seleccionar iniciativa
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Elegí una tecnología para ver el Gantt de épicas e issues.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {finalInitiatives.map((initiative) => (
              <button
                key={initiative}
                type="button"
                onClick={() => setSelectedInitiative(initiative)}
                className={[
                  "rounded-lg px-3 py-1.5 text-[11px] font-semibold transition",
                  activeInitiative === initiative
                    ? "bg-violet-600 text-white shadow-md shadow-violet-100"
                    : getBadgeClass(initiative),
                ].join(" ")}
              >
                {initiative}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-[11px] font-medium text-slate-500">Iniciativa</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            {data.initiative}
          </h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-[11px] font-medium text-slate-500">
            Horas visibles
          </p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            {formatHours(data.totalHours)} h
          </h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-[11px] font-medium text-slate-500">
            Programadores
          </p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            {data.users}
          </h3>
        </div>
      </section>

      <GanttCard
        title={`Gantt de épicas · ${data.initiative}`}
        subtitle="Vista diaria de las 5 épicas con mayor cantidad de horas."
        rows={data.epicRows}
        initiative={data.initiative}
        visibleRows={5}
        onOpenFull={() =>
          setModal({
            title: `Gantt completo de épicas · ${data.initiative}`,
            subtitle: "Vista completa diaria de épicas.",
            rows: data.epicRows,
            initiative: data.initiative,
          })
        }
        onExportExcel={() =>
          exportCsv(
            `gantt-epicas-${data.initiative.toLowerCase()}`,
            data.epicRows
          )
        }
        onExportPdf={() =>
          exportSelectedPdf(
            `Gantt de épicas · ${data.initiative}`,
            "Vista diaria de épicas.",
            data.epicRows,
            data.initiative
          )
        }
      />

      <GanttCard
        title={`Gantt de issues · ${data.initiative}`}
        subtitle="Vista diaria de los 5 issues con mayor cantidad de horas."
        rows={data.issueRows}
        initiative={data.initiative}
        visibleRows={5}
        onOpenFull={() =>
          setModal({
            title: `Gantt completo de issues · ${data.initiative}`,
            subtitle: "Vista completa diaria de issues.",
            rows: data.issueRows,
            initiative: data.initiative,
          })
        }
        onExportExcel={() =>
          exportCsv(
            `gantt-issues-${data.initiative.toLowerCase()}`,
            data.issueRows
          )
        }
        onExportPdf={() =>
          exportSelectedPdf(
            `Gantt de issues · ${data.initiative}`,
            "Vista diaria de issues.",
            data.issueRows,
            data.initiative
          )
        }
      />

      <FullModal modal={modal} onClose={() => setModal(null)} />
    </div>
  );
}