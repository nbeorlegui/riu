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

    const params = new URLSearchParams({
      action: "rangeIssues",
      from: "2024-01-01",
      to: "2026-12-31",
    });

    const response = await fetch(`${appsScriptUrl}?${params.toString()}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "No se pudo obtener rangeIssues desde Apps Script",
          status: response.status,
        },
        { status: 500 }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      ok: true,
      totalHours: data.totalHours ?? 0,
      count: Array.isArray(data.items) ? data.items.length : 0,
      sample: Array.isArray(data.items) ? data.items.slice(0, 5) : [],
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