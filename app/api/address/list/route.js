import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/address/list?userId=xxx
 * Reads userId from the URL query string and returns all saved delivery
 * addresses for that user from the "Address" table, newest first.
 */
// GET /api/address/list?userId=xxx
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ success: false, message: "userId is required" }, { status: 400 });
    }

    const { rows: addresses } = await query(
      `SELECT * FROM "Address" WHERE "userId" = $1 ORDER BY "createdAt" DESC`,
      [userId]
    );

    return NextResponse.json({ success: true, addresses });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
