import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/store/product/list?storeId=xxx
 * Returns all products belonging to a vendor's store from the "Product" table,
 * ordered from newest to oldest.
 */
// GET /api/store/product/list?storeId=xxx
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get("storeId");

    if (!storeId) {
      return NextResponse.json({ success: false, message: "storeId is required" }, { status: 400 });
    }

    const { rows: products } = await query(
      `SELECT * FROM "Product" WHERE "storeId" = $1 ORDER BY "createdAt" DESC`,
      [storeId]
    );

    return NextResponse.json({ success: true, products });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
