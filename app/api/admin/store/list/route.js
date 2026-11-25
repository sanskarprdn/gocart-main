import { query } from "@/lib/db";
import { NextResponse } from "next/server";

// GET /api/admin/store/list?status=pending  (or approved, or omit for all)
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const sql = status
      ? `SELECT s.*, row_to_json(u.*) AS "user"
         FROM "Store" s
         JOIN "User" u ON u."id" = s."userId"
         WHERE s."status" = $1
         ORDER BY s."createdAt" DESC`
      : `SELECT s.*, row_to_json(u.*) AS "user"
         FROM "Store" s
         JOIN "User" u ON u."id" = s."userId"
         ORDER BY s."createdAt" DESC`;

    const { rows: stores } = await query(sql, status ? [status] : []);

    return NextResponse.json({ success: true, stores });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
