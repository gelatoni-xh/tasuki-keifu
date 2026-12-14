import { NextResponse } from "next/server";
import { getTasukiGridAnswers } from "@/lib/tasuki-grid";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const seedKey = (searchParams.get("seedKey") ?? "").trim();
  if (!seedKey) {
    return NextResponse.json({ error: "seedKey required" }, { status: 400 });
  }

  const answers = await getTasukiGridAnswers(seedKey);
  return NextResponse.json({ answers });
}
