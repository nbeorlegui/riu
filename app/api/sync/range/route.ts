import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

type RangeDay = {
  date: string;
  hours: number;
};

type RangeItem = {
  type: string;
  key: string;
  summary: string;
  assignee: string;
  epicKey: string;
  epicSummary: string;
  labels?: string;
  firstImputation?: string | null;
  lastImputation?: string | null;
  hours: number;
  days: RangeDay[];
};

type RangeResponse = {
  ok: boolean;
  items?: RangeItem[];
  totalHours?: number;
};

function getAppsScriptUrl() {
  const url = process.env.APPS_SCRIPT_URL;

  if (!url) {
    throw new Error("Falta APPS_SCRIPT_URL en .env.local");
  }

  return url;
}

function getCronSecret() {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    throw new Error("Falta CRON_SECRET en .env.local");
  }

  return secret;
}

function chunkArray<T>(array: T[], size = 500): T[][] {
  const chunks: T[][] = [];

  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }

  return chunks;
}

export async function GET(request: Request) {
  const startedAt = new Date().toISOString();

  try {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get("secret");

    if (secret !== getCronSecret()) {
      return NextResponse.json(
        {
          ok: false,
          error: "No autorizado",
        },
        { status: 401 }
      );
    }

    const from = searchParams.get("from") || "2024-01-01";
    const to = searchParams.get("to") || "2026-12-31";

    const syncLogInsert = await supabaseAdmin
      .from("sync_logs")
      .insert({
        source: "google_sheets_range",
        status: "running",
        message: `Sincronización rangeIssues iniciada. Rango: ${from} a ${to}`,
        started_at: startedAt,
      })
      .select("id")
      .single();

    const syncLogId = syncLogInsert.data?.id;

    const appsScriptUrl = getAppsScriptUrl();

    const params = new URLSearchParams({
      action: "rangeIssues",
      from,
      to,
    });

    const response = await fetch(`${appsScriptUrl}?${params.toString()}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Apps Script respondió con status ${response.status}`);
    }

    const data = (await response.json()) as RangeResponse;

    if (!data.ok) {
      throw new Error("Apps Script respondió ok=false en rangeIssues");
    }

    const items = data.items ?? [];

    /*
      Buscamos las épicas ya sincronizadas para saber
      a qué iniciativa pertenece cada historia/subtarea.
    */
    const { data: epicRows, error: epicError } = await supabaseAdmin
      .from("issues")
      .select("issue_key, initiative")
      .eq("issue_type", "epic");

    if (epicError) {
      throw new Error(epicError.message);
    }

    const epicInitiativeMap = new Map<string, string | null>();

    for (const row of epicRows ?? []) {
      epicInitiativeMap.set(row.issue_key, row.initiative);
    }

    const now = new Date().toISOString();

    const issues = items
      .filter((item) => item.key)
      .map((item) => {
        const initiative = epicInitiativeMap.get(item.epicKey) ?? null;

        return {
          issue_key: item.key,
          issue_type: item.type,
          summary: item.summary,
          parent_key: item.epicKey || null,
          parent_summary: item.epicSummary || null,
          initiative,
          status: null,
          assignee: item.assignee || null,
          labels: item.labels || null,
          total_hours: item.hours ?? 0,
          jira_url: `https://factoriamindata.atlassian.net/browse/${item.key}`,
          raw_data: item,
          updated_at: now,
        };
      });

    const worklogs = items.flatMap((item) => {
      const initiative = epicInitiativeMap.get(item.epicKey) ?? null;

      return (item.days ?? [])
        .filter((day) => day.date && Number(day.hours) > 0)
        .map((day) => {
          const seconds = Math.round(Number(day.hours) * 3600);

          return {
            issue_key: item.key,
            issue_type: item.type,
            summary: item.summary,
            parent_key: item.epicKey || null,
            initiative,
            assignee: item.assignee || null,
            author_email: null,
            started_at: `${day.date}T00:00:00.000Z`,
            work_date: day.date,
            seconds,
            hours: Number(day.hours),
            updated_at: now,
            raw_data: {
              issue: item,
              day,
            },
          };
        });
    });

    for (const chunk of chunkArray(issues, 500)) {
      const { error } = await supabaseAdmin.from("issues").upsert(chunk, {
        onConflict: "issue_key",
      });

      if (error) {
        throw new Error(`Error sincronizando issues: ${error.message}`);
      }
    }

    for (const chunk of chunkArray(worklogs, 500)) {
      const { error } = await supabaseAdmin.from("worklogs").upsert(chunk, {
        onConflict: "issue_key,assignee,work_date",
      });

      if (error) {
        throw new Error(`Error sincronizando worklogs: ${error.message}`);
      }
    }

    const finishedAt = new Date().toISOString();

    if (syncLogId) {
      await supabaseAdmin
        .from("sync_logs")
        .update({
          status: "success",
          message: `Sincronización rangeIssues completada. Issues: ${issues.length}. Worklogs: ${worklogs.length}`,
          rows_count: issues.length + worklogs.length,
          finished_at: finishedAt,
        })
        .eq("id", syncLogId);
    }

    return NextResponse.json({
      ok: true,
      message: "Sincronización rangeIssues completada",
      range: {
        from,
        to,
      },
      sourceTotalHours: data.totalHours ?? 0,
      issuesSynced: issues.length,
      worklogsSynced: worklogs.length,
    });
  } catch (error) {
    const finishedAt = new Date().toISOString();

    await supabaseAdmin.from("sync_logs").insert({
      source: "google_sheets_range",
      status: "error",
      message: error instanceof Error ? error.message : "Error desconocido",
      started_at: startedAt,
      finished_at: finishedAt,
    });

    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}