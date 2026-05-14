import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const { error } = await supabaseAdmin.from("sync_logs").select("id").limit(1);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          source: "supabase",
          error: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      source: "supabase",
      message: "Conexión correcta con Supabase",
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