import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  CalendarDays,
  Clock3,
  FileText,
  Gauge,
  GitBranch,
  Home,
  LineChart,
  RefreshCcw,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import GanttExplorer from "./ganttexplorer";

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

function SidebarItem({
  icon: Icon,
  label,
  href,
  active = false,
}: {
  icon: any;
  label: string;
  href: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={[
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition",
        active
          ? "bg-violet-600 text-white shadow-md shadow-violet-950/20"
          : "text-slate-300 hover:bg-white/10 hover:text-white",
      ].join(" ")}
    >
      <Icon size={16} strokeWidth={2} />
      <span>{label}</span>
    </Link>
  );
}

export default async function GanttPage() {
  const { data: issues } = await supabaseAdmin
    .from("issues")
    .select(
      "issue_key, issue_type, summary, parent_key, initiative, total_hours, assignee, jira_url"
    )
    .order("total_hours", { ascending: false });

  const { data: worklogs } = await supabaseAdmin
    .from("worklogs")
    .select(
      "issue_key, issue_type, summary, parent_key, initiative, assignee, work_date, hours"
    )
    .not("work_date", "is", null)
    .order("work_date", { ascending: true });

  const safeIssues = (issues ?? []) as IssueRow[];
  const safeWorklogs = (worklogs ?? []) as WorklogRow[];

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
          <SidebarItem icon={Home} label="Dashboard" href="/dashboard" />
          <SidebarItem icon={GitBranch} label="Iniciativas" href="/iniciativas" />
          <SidebarItem icon={Clock3} label="Imputaciones" href="/imputaciones" />
          <SidebarItem icon={LineChart} label="Timeline" href="/timeline" />
          <SidebarItem icon={Users} label="Usuarios" href="/usuarios" />
          <SidebarItem icon={FileText} label="Reportes" href="/reportes" />
        </nav>

        <div className="my-4 h-px bg-white/10" />

        <nav className="space-y-1.5">
          <SidebarItem icon={Gauge} label="Calculadora" href="/calculadora" />
          <SidebarItem icon={CalendarDays} label="Gantt" href="/gantt" active />
          <SidebarItem icon={Settings} label="Administración" href="/admin" />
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
                Gantt
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Visualización por iniciativa, épicas e issues imputadas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <RefreshCcw size={16} />
                <div>
                  <p>Origen</p>
                  <p className="font-medium text-slate-700">Supabase / Worklogs</p>
                </div>
              </div>

              <Link
                href="/iniciativas"
                className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Ver iniciativas
              </Link>
            </div>
          </header>

          <GanttExplorer issues={safeIssues} worklogs={safeWorklogs} />
        </div>
      </main>
    </div>
  );
}