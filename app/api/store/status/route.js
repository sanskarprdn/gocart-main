import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/store/status?userId=xxx
 * Looks up a user's store in the "Store" table (falling back to a demo store
 * if none exists) so the frontend knows whether the user has an approved store.
 */
// GET /api/store/status?userId=xxx — get a store's status for the given user
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ success: false, message: "userId is required" }, { status: 400 });
    }

    // 1. Check if store exists for this user directly
    let { rows } = await query(
      `SELECT * FROM "Store" WHERE "userId" = $1 LIMIT 1`,
      [userId]
    );
    let store = rows[0] ?? null;

    // 2. Fallback to check if a demo store exists
    if (!store) {
      const fallback = await query(
        `SELECT * FROM "Store" WHERE "userId" = 'USER_ID' OR "id" = 'seller_1' LIMIT 1`
      );
      store = fallback.rows[0] ?? null;
    }

    return NextResponse.json({ success: true, store });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
