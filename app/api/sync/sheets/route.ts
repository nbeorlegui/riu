import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

type EpicFromBundle = {
  key: string;
  summary: string;
  initiative: string;
  hours: number;
  stories: number;
  subtasks: number;
};

type BundleResponse = {
  ok: boolean;
  initiatives?: string[];
  totals?: {
    hoursAll: number;
    hoursByInitiative: Record<string, number>;
    storiesCount: number;
    subtasksCount: number;
  };
  epicsByInitiative?: Record<string, EpicFromBundle[]>;
  assignees?: string[];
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

    const syncLogInsert = await supabaseAdmin
      .from("sync_logs")
      .insert({
        source: "google_sheets",
        status: "running",
        message: "Sincronización iniciada",
        started_at: startedAt,
      })
      .select("id")
      .single();

    const syncLogId = syncLogInsert.data?.id;

    const appsScriptUrl = getAppsScriptUrl();

    const response = await fetch(`${appsScriptUrl}?action=bundle`, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Apps Script respondió con status ${response.status}`);
    }

    const bundle = (await response.json()) as BundleResponse;

    if (!bundle.ok) {
      throw new Error("Apps Script respondió ok=false");
    }

    const epicsByInitiative = bundle.epicsByInitiative ?? {};

    const issuesMap = new Map<string, EpicFromBundle>();

    for (const [initiative, epics] of Object.entries(epicsByInitiative)) {
      for (const epic of epics) {
        if (!epic.key) continue;

        const previous = issuesMap.get(epic.key);

        if (!previous) {
          issuesMap.set(epic.key, {
            ...epic,
            initiative: epic.initiative || initiative,
          });
          continue;
        }

        /*
          Si viene duplicado desde Apps Script/Sheets,
          conservamos el registro con más horas.
        */
        if ((epic.hours ?? 0) > (previous.hours ?? 0)) {
          issuesMap.set(epic.key, {
            ...epic,
            initiative: epic.initiative || initiative,
          });
        }
      }
    }

    const issues = Array.from(issuesMap.values()).map((epic) => ({
      issue_key: epic.key,
      issue_type: "epic",
      summary: epic.summary,
      parent_key: null,
      parent_summary: null,
      initiative: epic.initiative,
      status: null,
      assignee: null,
      labels: null,
      total_hours: epic.hours ?? 0,
      jira_url: `https://factoriamindata.atlassian.net/browse/${epic.key}`,
      raw_data: epic,
      updated_at: new Date().toISOString(),
    }));

    if (issues.length > 0) {
      const { error: upsertError } = await supabaseAdmin
        .from("issues")
        .upsert(issues, {
          onConflict: "issue_key",
        });

      if (upsertError) {
        throw new Error(upsertError.message);
      }
    }

    const finishedAt = new Date().toISOString();

    if (syncLogId) {
      await supabaseAdmin
        .from("sync_logs")
        .update({
          status: "success",
          message: `Sincronización completada. Issues sincronizados: ${issues.length}`,
          rows_count: issues.length,
          finished_at: finishedAt,
        })
        .eq("id", syncLogId);
    }

    return NextResponse.json({
      ok: true,
      message: "Sincronización completada",
      totals: bundle.totals,
      initiatives: bundle.initiatives ?? [],
      assignees: bundle.assignees ?? [],
      issuesSynced: issues.length,
      duplicatedHandled: true,
    });
  } catch (error) {
    const finishedAt = new Date().toISOString();

    await supabaseAdmin.from("sync_logs").insert({
      source: "google_sheets",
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