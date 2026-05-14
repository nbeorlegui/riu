"use client";

import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Layers3,
  Search,
  Table2,
} from "lucide-react";
import { Fragment, useMemo, useState } from "react";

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

type WorklogRow = {
  hours: number | null;
  initiative: string | null;
  assignee: string | null;
  work_date: string | null;
  issue_key: string | null;
};

type Props = {
  issues: IssueRow[];
  worklogs: WorklogRow[];
};

const JIRA_BROWSE_BASE = "https://factoriamindata.atlassian.net/browse/";
const JIRA_SEARCH_BASE = "https://factoriamindata.atlassian.net/issues/?jql=";

function formatHours(value: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function normalizeInitiative(value: string | null) {
  return value || "SIN DATO";
}

function getIssueUrl(issue: IssueRow) {
  return issue.jira_url || `${JIRA_BROWSE_BASE}${issue.issue_key}`;
}

function getInitiativeUrl(initiative: string) {
  const jql = encodeURIComponent(`text ~ "${initiative}"`);
  return `${JIRA_SEARCH_BASE}${jql}`;
}

function LinkButton({ href, title }: { href: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={title}
      onClick={(event) => event.stopPropagation()}
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
    >
      <ExternalLink size={14} />
    </a>
  );
}

function InitiativeBadge({ value }: { value: string }) {
  const classes =
    value === "ORACLE"
      ? "bg-violet-100 text-violet-700"
      : value === "JAVA"
      ? "bg-blue-100 text-blue-700"
      : value === "FRONTEND"
      ? "bg-cyan-100 text-cyan-700"
      : "bg-slate-100 text-slate-600";

  return (
    <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${classes}`}>
      {value}
    </span>
  );
}

function Dot({ initiative }: { initiative: string }) {
  const color =
    initiative === "ORACLE"
      ? "bg-violet-500"
      : initiative === "JAVA"
      ? "bg-blue-500"
      : initiative === "FRONTEND"
      ? "bg-cyan-500"
      : "bg-slate-400";

  return <span className={`h-2.5 w-2.5 rounded-full ${color}`} />;
}

function issueMatchesSearch(issue: IssueRow, query: string) {
  if (!query) return true;

  return (
    issue.issue_key.toLowerCase().includes(query) ||
    String(issue.summary || "").toLowerCase().includes(query) ||
    String(issue.assignee || "").toLowerCase().includes(query) ||
    String(issue.issue_type || "").toLowerCase().includes(query)
  );
}

function epicMatchesSearch(epic: IssueRow, initiative: string, query: string) {
  if (!query) return true;

  return (
    epic.issue_key.toLowerCase().includes(query) ||
    String(epic.summary || "").toLowerCase().includes(query) ||
    initiative.toLowerCase().includes(query)
  );
}

export default function IniciativasExplorer({ issues, worklogs }: Props) {
  const [expandedInitiatives, setExpandedInitiatives] = useState<string[]>([]);
  const [expandedEpics, setExpandedEpics] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();

  const initiatives = useMemo(() => {
    const order = ["ORACLE", "JAVA", "FRONTEND", "SIN DATO"];

    return order
      .map((initiative) => {
        const initiativeIssues = issues.filter(
          (issue) => normalizeInitiative(issue.initiative) === initiative
        );

        const initiativeWorklogs = worklogs.filter(
          (worklog) => normalizeInitiative(worklog.initiative) === initiative
        );

        const epics = initiativeIssues
          .filter((issue) => issue.issue_type === "epic")
          .sort(
            (a, b) => Number(b.total_hours ?? 0) - Number(a.total_hours ?? 0)
          );

        const children = initiativeIssues.filter(
          (issue) => issue.issue_type !== "epic"
        );

        const visibleEpics = epics
          .map((epic) => {
            const epicChildren = children
              .filter((child) => child.parent_key === epic.issue_key)
              .sort(
                (a, b) =>
                  Number(b.total_hours ?? 0) - Number(a.total_hours ?? 0)
              );

            const filteredChildren = query
              ? epicChildren.filter((child) => issueMatchesSearch(child, query))
              : epicChildren;

            const epicMatches = epicMatchesSearch(epic, initiative, query);

            if (query && !epicMatches && filteredChildren.length === 0) {
              return null;
            }

            const childrenToShow = query
              ? filteredChildren.length > 0
                ? filteredChildren
                : epicMatches
                ? epicChildren
                : []
              : epicChildren;

            const visibleHours =
              query && filteredChildren.length > 0
                ? filteredChildren.reduce(
                    (acc, item) => acc + Number(item.total_hours ?? 0),
                    0
                  )
                : Number(epic.total_hours ?? 0);

            return {
              epic,
              children: childrenToShow,
              visibleHours,
              stories: childrenToShow.filter((item) => item.issue_type === "story")
                .length,
              subtasks: childrenToShow.filter(
                (item) => item.issue_type === "subtask"
              ).length,
              users: Array.from(
                new Set(
                  childrenToShow.map((item) => item.assignee).filter(Boolean)
                )
              ).length,
            };
          })
          .filter(Boolean) as {
          epic: IssueRow;
          children: IssueRow[];
          visibleHours: number;
          stories: number;
          subtasks: number;
          users: number;
        }[];

        const visibleChildren = visibleEpics.flatMap((item) => item.children);

        const totalHours = query
          ? visibleEpics.reduce((acc, item) => acc + item.visibleHours, 0)
          : initiativeWorklogs.reduce(
              (acc, item) => acc + Number(item.hours ?? 0),
              0
            );

        const users = query
          ? Array.from(
              new Set(
                visibleChildren.map((item) => item.assignee).filter(Boolean)
              )
            ).length
          : Array.from(
              new Set(
                initiativeWorklogs.map((item) => item.assignee).filter(Boolean)
              )
            ).length;

        const stories = query
          ? visibleChildren.filter((item) => item.issue_type === "story").length
          : initiativeIssues.filter((item) => item.issue_type === "story").length;

        const subtasks = query
          ? visibleChildren.filter((item) => item.issue_type === "subtask").length
          : initiativeIssues.filter((item) => item.issue_type === "subtask").length;

        return {
          initiative,
          visibleEpics,
          totalHours,
          users,
          stories,
          subtasks,
        };
      })
      .filter((item) => {
        if (query) return item.visibleEpics.length > 0;
        return item.totalHours > 0 || item.visibleEpics.length > 0;
      });
  }, [issues, worklogs, query]);

  function toggleInitiative(initiative: string) {
    setExpandedInitiatives((current) =>
      current.includes(initiative)
        ? current.filter((item) => item !== initiative)
        : [...current, initiative]
    );
  }

  function toggleEpic(epicKey: string) {
    setExpandedEpics((current) =>
      current.includes(epicKey)
        ? current.filter((item) => item !== epicKey)
        : [...current, epicKey]
    );
  }

  const totalHours = initiatives.reduce((acc, item) => acc + item.totalHours, 0);

  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Horas visibles</p>
          <h3 className="mt-1 text-2xl font-semibold text-slate-900">
            {formatHours(totalHours)} h
          </h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Iniciativas</p>
          <h3 className="mt-1 text-2xl font-semibold text-slate-900">
            {initiatives.length}
          </h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Épicas visibles</p>
          <h3 className="mt-1 text-2xl font-semibold text-slate-900">
            {initiatives.reduce((acc, item) => acc + item.visibleEpics.length, 0)}
          </h3>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Issues visibles</p>
          <h3 className="mt-1 text-2xl font-semibold text-slate-900">
            {initiatives.reduce(
              (acc, item) =>
                acc +
                item.visibleEpics.reduce(
                  (subAcc, epic) => subAcc + epic.children.length,
                  0
                ),
              0
            )}
          </h3>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Explorador de iniciativas
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Seleccioná una iniciativa para ver sus épicas. Luego desplegá cada
              épica para ver sus issues.
            </p>
          </div>

          <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 lg:w-[320px]">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar épica, issue o usuario"
              className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="w-[38%] px-4 py-3">Nombre</th>
                <th className="px-4 py-3 text-center">Link</th>
                <th className="px-4 py-3 text-right">Horas</th>
                <th className="px-4 py-3 text-right">Épicas</th>
                <th className="px-4 py-3 text-right">Historias</th>
                <th className="px-4 py-3 text-right">Subtareas</th>
                <th className="px-4 py-3 text-right">Usuarios</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {initiatives.map((initiative) => {
                const isInitiativeOpen = expandedInitiatives.includes(
                  initiative.initiative
                );

                return (
                  <Fragment key={initiative.initiative}>
                    <tr className="bg-white hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleInitiative(initiative.initiative)}
                          className="flex w-full items-center gap-3 text-left"
                        >
                          <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-slate-600">
                            {isInitiativeOpen ? (
                              <ChevronDown size={15} />
                            ) : (
                              <ChevronRight size={15} />
                            )}
                          </span>

                          <Dot initiative={initiative.initiative} />
                          <InitiativeBadge value={initiative.initiative} />
                        </button>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <LinkButton
                          href={getInitiativeUrl(initiative.initiative)}
                          title={`Buscar ${initiative.initiative} en Jira`}
                        />
                      </td>

                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                        {formatHours(initiative.totalHours)} h
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">
                        {initiative.visibleEpics.length}
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">
                        {initiative.stories}
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">
                        {initiative.subtasks}
                      </td>

                      <td className="px-4 py-3 text-right text-slate-600">
                        {initiative.users}
                      </td>
                    </tr>

                    {isInitiativeOpen &&
                      initiative.visibleEpics.map((epicItem) => {
                        const { epic, children, visibleHours, stories, subtasks } =
                          epicItem;

                        const isEpicOpen = expandedEpics.includes(epic.issue_key);

                        return (
                          <Fragment key={epic.issue_key}>
                            <tr className="bg-slate-50/70 hover:bg-slate-100">
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => toggleEpic(epic.issue_key)}
                                  className="ml-8 flex w-full items-center gap-3 text-left"
                                >
                                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-white text-slate-600 ring-1 ring-slate-200">
                                    {isEpicOpen ? (
                                      <ChevronDown size={15} />
                                    ) : (
                                      <ChevronRight size={15} />
                                    )}
                                  </span>

                                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-violet-600">
                                    <Layers3 size={15} />
                                  </span>

                                  <span>
                                    <span className="block font-semibold text-violet-700">
                                      {epic.issue_key}
                                    </span>
                                    <span className="mt-0.5 block max-w-[520px] truncate text-[11px] text-slate-500">
                                      {epic.summary}
                                    </span>
                                  </span>
                                </button>
                              </td>

                              <td className="px-4 py-3 text-center">
                                <LinkButton
                                  href={getIssueUrl(epic)}
                                  title={`Abrir ${epic.issue_key} en Jira`}
                                />
                              </td>

                              <td className="px-4 py-3 text-right font-semibold text-slate-800">
                                {formatHours(visibleHours)} h
                              </td>

                              <td className="px-4 py-3 text-right text-slate-400">
                                -
                              </td>

                              <td className="px-4 py-3 text-right text-slate-600">
                                {stories}
                              </td>

                              <td className="px-4 py-3 text-right text-slate-600">
                                {subtasks}
                              </td>

                              <td className="px-4 py-3 text-right text-slate-400">
                                -
                              </td>
                            </tr>

                            {isEpicOpen &&
                              children.map((issue) => (
                                <tr
                                  key={issue.issue_key}
                                  className="bg-white hover:bg-slate-50"
                                >
                                  <td className="px-4 py-3">
                                    <div className="ml-20 flex items-center gap-3">
                                      <div className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
                                        {issue.issue_type === "story" ? (
                                          <FileText size={14} />
                                        ) : (
                                          <Table2 size={14} />
                                        )}
                                      </div>

                                      <div>
                                        <p className="font-medium text-slate-800">
                                          {issue.issue_key}
                                        </p>
                                        <p className="mt-0.5 max-w-[560px] truncate text-[11px] text-slate-500">
                                          {issue.summary}
                                        </p>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="px-4 py-3 text-center">
                                    <LinkButton
                                      href={getIssueUrl(issue)}
                                      title={`Abrir ${issue.issue_key} en Jira`}
                                    />
                                  </td>

                                  <td className="px-4 py-3 text-right font-medium text-slate-700">
                                    {formatHours(Number(issue.total_hours ?? 0))} h
                                  </td>

                                  <td className="px-4 py-3 text-right text-slate-400">
                                    -
                                  </td>

                                  <td className="px-4 py-3 text-right text-slate-600">
                                    {issue.issue_type === "story" ? "1" : "-"}
                                  </td>

                                  <td className="px-4 py-3 text-right text-slate-600">
                                    {issue.issue_type === "subtask" ? "1" : "-"}
                                  </td>

                                  <td className="px-4 py-3 text-right text-slate-600">
                                    {issue.assignee || "-"}
                                  </td>
                                </tr>
                              ))}
                          </Fragment>
                        );
                      })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}