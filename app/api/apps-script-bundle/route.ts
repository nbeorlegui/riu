import { NextResponse } from "next/server";

export async function GET() {
  try {
    const appsScriptUrl = process.env.APPS_SCRIPT_URL;

    if (!appsScriptUrl) {
      return NextResponse.json(
        { ok: false, error: "Falta APPS_SCRIPT_URL en .env.local" },
        { status: 500 }
      );
    }

    const response = await fetch(`${appsScriptUrl}?action=bundle`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "No se pudo obtener bundle desde Apps Script",
          status: response.status,
        },
        { status: 500 }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      ok: true,
      source: "apps_script",
      initiatives: data.initiatives ?? [],
      totals: data.totals ?? null,
      epicsByInitiative: data.epicsByInitiative ?? {},
      assignees: data.assignees ?? [],
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}