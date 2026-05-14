import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  CalendarDays,
  Clock3,
  FileText,
  Gauge,
  GitBranch,
  Home,
  Layers3,
  LineChart,
  RefreshCcw,
  Settings,
  Table2,
  Users,
} from "lucide-react";
import Link from "next/link";

type IssueRow = {
  issue_key: string;
  issue_type: string | null;
  summary: string | null;
  initiative: string | null;
  total_hours: number | null;
  assignee: string | null;
};

type WorklogRow = {
  hours: number | null;
  initiative: string | null;
  assignee: string | null;
  work_date: string | null;
};

function formatHours(value: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function SidebarItem({
  icon: Icon,
  label,
  active = false,
}: {
  icon: any;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      className={[
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition",
        active
          ? "bg-violet-600 text-white shadow-md shadow-violet-950/20"
          : "text-slate-300 hover:bg-white/10 hover:text-white",
      ].join(" ")}
    >
      <Icon size={16} strokeWidth={2} />
      <span>{label}</span>
    </button>
  );
}

function KpiCard({
  title,
  value,
  helper,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  helper: string;
  icon: any;
  tone: "violet" | "blue" | "green" | "orange" | "red";
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-600",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    orange: "bg-orange-50 text-orange-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="min-h-[98px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div className="flex h-full items-center gap-3">
        <div
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
        >
          <Icon size={20} strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium leading-4 text-slate-500">
            {title}
          </p>

          <h3 className="mt-1 text-[25px] font-semibold leading-none tracking-tight text-slate-900">
            {value}
          </h3>

          <p className="mt-1.5 text-[11px] font-normal leading-4 text-emerald-600">
            {helper}
          </p>
        </div>
      </div>
    </div>
  );
}

function InitiativeBadge({ value }: { value: string | null }) {
  const clean = value || "SIN DATO";

  const classes =
    clean === "ORACLE"
      ? "bg-violet-100 text-violet-700"
      : clean === "JAVA"
      ? "bg-blue-100 text-blue-700"
      : clean === "FRONTEND"
      ? "bg-cyan-100 text-cyan-700"
      : "bg-slate-100 text-slate-600";

  return (
    <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${classes}`}>
      {clean}
    </span>
  );
}

export default async function DashboardPage() {
  const { data: issues } = await supabaseAdmin
    .from("issues")
    .select("issue_key, issue_type, summary, initiative, total_hours, assignee")
    .order("total_hours", { ascending: false });

  const { data: worklogs } = await supabaseAdmin
    .from("worklogs")
    .select("hours, initiative, assignee, work_date");

  const safeIssues = (issues ?? []) as IssueRow[];
  const safeWorklogs = (worklogs ?? []) as WorklogRow[];

  const totalHours = safeWorklogs.reduce(
    (acc, item) => acc + Number(item.hours ?? 0),
    0
  );

  const epicsCount = safeIssues.filter(
    (item) => item.issue_type === "epic"
  ).length;

  const storiesCount = safeIssues.filter(
    (item) => item.issue_type === "story"
  ).length;

  const subtasksCount = safeIssues.filter(
    (item) => item.issue_type === "subtask"
  ).length;

  const activeUsers = Array.from(
    new Set(safeWorklogs.map((item) => item.assignee).filter(Boolean))
  ).length;

  const hoursByInitiative = safeWorklogs.reduce<Record<string, number>>(
    (acc, item) => {
      const key = item.initiative || "SIN DATO";
      acc[key] = (acc[key] || 0) + Number(item.hours ?? 0);
      return acc;
    },
    {}
  );

  const orderedHoursByInitiative = Object.entries(hoursByInitiative).sort(
    ([a], [b]) => {
      const order = ["ORACLE", "JAVA", "FRONTEND", "SIN DATO"];
      const indexA = order.indexOf(a);
      const indexB = order.indexOf(b);

      if (indexA === -1 && indexB === -1) return a.localeCompare(b);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;

      return indexA - indexB;
    }
  );

  const topIssues = safeIssues.filter(
    (item) => item.issue_type === "epic" && Number(item.total_hours ?? 0) > 0
  );

  const latestWorklogs = [...safeWorklogs]
    .filter((item) => item.work_date)
    .sort((a, b) => String(b.work_date).localeCompare(String(a.work_date)))
    .slice(0, 6);

  const syncUrl =
    "/api/sync/range?secret=gestor_clave_cron&from=2024-01-01&to=2026-12-31";

  const maxEpicHours = Math.max(
    ...topIssues.map((item) => Number(item.total_hours ?? 0)),
    1
  );

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-950">
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-[220px] flex-col bg-[#061a34] px-4 py-5 text-white lg:flex">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 items-end justify-center gap-1 rounded-xl">
            <span className="h-4 w-1.5 rounded-full bg-violet-500" />
            <span className="h-6 w-1.5 rounded-full bg-violet-400" />
            <span className="h-8 w-1.5 rounded-full bg-violet-300" />
          </div>

          <div>
            <h1 className="text-lg font-bold leading-none">Factoría</h1>
            <p className="text-xs text-slate-300">Mindata</p>
          </div>
        </div>

        <nav className="mt-7 space-y-1.5">
          <SidebarItem icon={Home} label="Dashboard" active />
          <SidebarItem icon={GitBranch} label="Iniciativas" />
          <SidebarItem icon={Clock3} label="Imputaciones" />
          <SidebarItem icon={LineChart} label="Timeline" />
          <SidebarItem icon={Users} label="Usuarios" />
          <SidebarItem icon={FileText} label="Reportes" />
        </nav>

        <div className="my-4 h-px bg-white/10" />

        <nav className="space-y-1.5">
          <SidebarItem icon={Gauge} label="Calculadora" />
          <SidebarItem icon={CalendarDays} label="Gantt" />
          <SidebarItem icon={Settings} label="Administración" />
        </nav>

        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-violet-500 text-xs font-bold">
              AA
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">Administrador</p>
              <p className="truncate text-[11px] text-slate-300">
                admin@factoria.io
              </p>
            </div>
          </div>
        </div>
      </aside>

      <main className="lg:pl-[220px]">
        <div className="mx-auto max-w-[1480px] px-4 py-5 md:px-6 xl:px-8">
          <header className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                Dashboard
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Resumen general de proyectos e imputaciones desde Jira
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <RefreshCcw size={16} />
                <div>
                  <p>Última actualización</p>
                  <p className="font-medium text-slate-700">Datos en Supabase</p>
                </div>
              </div>

              <button className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-sm">
                <CalendarDays size={16} />
                Última semana
              </button>

              <Link
                href={syncUrl}
                className="flex h-11 items-center gap-2 rounded-xl bg-violet-600 px-5 text-xs font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700"
              >
                <RefreshCcw size={16} />
                Sincronizar ahora
              </Link>
            </div>
          </header>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <KpiCard
              title="Horas totales (h)"
              value={formatHours(totalHours)}
              helper="Datos sincronizados"
              icon={Clock3}
              tone="violet"
            />

            <KpiCard
              title="Épicas"
              value={String(epicsCount)}
              helper={`${subtasksCount} subtareas`}
              icon={Layers3}
              tone="blue"
            />

            <KpiCard
              title="Historias"
              value={String(storiesCount)}
              helper="Desde issues"
              icon={FileText}
              tone="green"
            />

            <KpiCard
              title="Usuarios activos"
              value={String(activeUsers)}
              helper="Con imputaciones"
              icon={Users}
              tone="orange"
            />

            <KpiCard
              title="Worklogs"
              value={String(safeWorklogs.length)}
              helper="Registros diarios"
              icon={CalendarDays}
              tone="red"
            />
          </section>

          <section className="mt-5 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">
                Horas por iniciativa
              </h3>

              <div className="mt-5 flex items-center justify-center">
                <div className="relative grid h-44 w-44 place-items-center rounded-full bg-[conic-gradient(#8b5cf6_0deg_130deg,#3b82f6_130deg_260deg,#06b6d4_260deg_360deg)]">
                  <div className="grid h-28 w-28 place-items-center rounded-full bg-white text-center">
                    <div>
                      <p className="text-xl font-semibold text-slate-900">
                        {formatHours(totalHours)}
                      </p>
                      <p className="text-xs text-slate-500">horas totales</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Iniciativa</th>
                      <th className="px-3 py-2.5 text-right">%</th>
                      <th className="px-3 py-2.5 text-right">Horas</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {orderedHoursByInitiative.map(([key, value]) => {
                      const percent =
                        totalHours > 0 ? (value / totalHours) * 100 : 0;

                      const dotColor =
                        key === "ORACLE"
                          ? "bg-violet-500"
                          : key === "JAVA"
                          ? "bg-blue-500"
                          : key === "FRONTEND"
                          ? "bg-cyan-500"
                          : "bg-slate-400";

                      return (
                        <tr key={key} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${dotColor}`}
                              />
                              <span className="font-medium text-slate-700">
                                {key}
                              </span>
                            </div>
                          </td>

                          <td className="px-3 py-2.5 text-right font-medium text-slate-600">
                            {percent.toFixed(1)}%
                          </td>

                          <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                            {formatHours(value)} h
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">
                Imputación por día
              </h3>

              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Usuario</th>
                      <th className="px-3 py-2.5">Estado</th>
                      <th className="px-3 py-2.5 text-right">Horas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {latestWorklogs.map((item, index) => (
                      <tr key={`${item.assignee}-${item.work_date}-${index}`}>
                        <td className="max-w-[120px] px-3 py-2.5 font-medium leading-4 text-slate-700">
                          {item.assignee || "Sin usuario"}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={[
                              "inline-block h-3 w-3 rounded-full",
                              Number(item.hours ?? 0) >= 8
                                ? "bg-emerald-500"
                                : Number(item.hours ?? 0) > 0
                                ? "bg-amber-500"
                                : "bg-red-500",
                            ].join(" ")}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                          {formatHours(Number(item.hours ?? 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Completo
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Parcial
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  Sin imputar
                </span>
              </div>
            </div>
          </section>

          <section className="mt-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Épicas principales
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Listado de épicas con mayor cantidad de horas imputadas
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Mostrando 1-5 de {topIssues.length}</span>
                </div>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Épica</th>
                      <th className="px-4 py-3">Iniciativa</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3 text-right">Horas</th>
                      <th className="px-4 py-3">Progreso</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {topIssues.slice(0, 5).map((issue) => {
                      const hours = Number(issue.total_hours ?? 0);
                      const progress = Math.round((hours / maxEpicHours) * 100);

                      return (
                        <tr key={issue.issue_key} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-violet-700">
                              {issue.issue_key}
                            </p>
                            <p className="mt-1 max-w-[520px] truncate text-[11px] text-slate-500">
                              {issue.summary}
                            </p>
                          </td>

                          <td className="px-4 py-3">
                            <InitiativeBadge value={issue.initiative} />
                          </td>

                          <td className="px-4 py-3 text-slate-600">
                            {issue.issue_type}
                          </td>

                          <td className="px-4 py-3 text-right font-semibold text-slate-800">
                            {formatHours(hours)}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-blue-500"
                                  style={{ width: `${Math.max(8, progress)}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-slate-500">
                                {progress}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  Se muestran las 5 épicas con más horas imputadas.
                </p>

                <div className="flex items-center gap-2">
                  <button
                    disabled
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-400"
                  >
                    Anterior
                  </button>

                  <button className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white">
                    1
                  </button>

                  <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">
                    2
                  </button>

                  <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">
                    3
                  </button>

                  <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">
                    Siguiente
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}