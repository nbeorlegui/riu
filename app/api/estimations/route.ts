import { supabaseAdmin } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

type EstimationItemPayload = {
  name: string;
  initiative: string;
  suggestedHours: number;
  adjustedHours: number;
  referenceIssues: {
    issue_key: string;
  }[];
};

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from("project_estimations")
    .select(
      `
      id,
      project_name,
      total_suggested,
      total_adjusted,
      total_with_margin,
      created_at,
      project_estimation_items (
        id,
        name,
        initiative,
        suggested_hours,
        adjusted_hours,
        reference_count,
        reference_keys
      )
    `
    )
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    data: data ?? [],
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const projectName = String(body.projectName || "").trim();
    const totalSuggested = Number(body.totalSuggested || 0);
    const totalAdjusted = Number(body.totalAdjusted || 0);
    const totalWithMargin = Number(body.totalWithMargin || 0);
    const items = Array.isArray(body.items) ? body.items : [];

    if (!projectName) {
      return NextResponse.json(
        {
          ok: false,
          error: "El nombre del proyecto es obligatorio.",
        },
        { status: 400 }
      );
    }

    if (items.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "La estimación debe tener al menos una tarea.",
        },
        { status: 400 }
      );
    }

    const { data: estimation, error: estimationError } = await supabaseAdmin
      .from("project_estimations")
      .insert({
        project_name: projectName,
        total_suggested: totalSuggested,
        total_adjusted: totalAdjusted,
        total_with_margin: totalWithMargin,
      })
      .select("id")
      .single();

    if (estimationError || !estimation) {
      return NextResponse.json(
        {
          ok: false,
          error: estimationError?.message || "No se pudo crear la estimación.",
        },
        { status: 500 }
      );
    }

    const rows = items.map((item: EstimationItemPayload) => ({
      estimation_id: estimation.id,
      name: item.name,
      initiative: item.initiative,
      suggested_hours: Number(item.suggestedHours || 0),
      adjusted_hours: Number(item.adjustedHours || 0),
      reference_count: item.referenceIssues?.length || 0,
      reference_keys: (item.referenceIssues || [])
        .map((issue) => issue.issue_key)
        .join(", "),
    }));

    const { error: itemsError } = await supabaseAdmin
      .from("project_estimation_items")
      .insert(rows);

    if (itemsError) {
      return NextResponse.json(
        {
          ok: false,
          error: itemsError.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      estimationId: estimation.id,
      message: "Estimación guardada correctamente.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Error inesperado.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Falta el ID de la estimación.",
        },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from("project_estimations")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Estimación eliminada correctamente.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Error inesperado.",
      },
      { status: 500 }
    );
  }
}
