import { NextResponse } from "next/server";
import { DEMO_MODE, MODEL } from "@/lib/claude";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ demo: DEMO_MODE, model: MODEL });
}
