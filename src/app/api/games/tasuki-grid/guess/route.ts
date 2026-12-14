import { NextResponse } from "next/server";
import { validateTasukiGridGuess } from "@/lib/tasuki-grid";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      seedKey?: string;
      rowIndex?: number;
      colIndex?: number;
      personId?: string;
    };

    if (
      typeof body.seedKey !== "string" ||
      typeof body.rowIndex !== "number" ||
      typeof body.colIndex !== "number" ||
      typeof body.personId !== "string"
    ) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const result = await validateTasukiGridGuess(
      body.seedKey,
      body.rowIndex,
      body.colIndex,
      body.personId,
    );

    if (!result) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
