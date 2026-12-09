import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/store/dashboard?storeId=xxx
 * Fetches vendor dashboard metrics in parallel: total products, total earnings,
 * order count, and the 10 most recent customer ratings for that store's products.
 */
// GET /api/store/dashboard?storeId=xxx
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get("storeId");

    if (!storeId) {
      return NextResponse.json({ success: false, message: "storeId is required" }, { status: 400 });
    }

    const [productCountRes, ordersRes, ratingsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS count FROM "Product" WHERE "storeId" = $1`, [storeId]),
      query(`SELECT "total" FROM "Order" WHERE "storeId" = $1`, [storeId]),
      query(
        `SELECT
           r.*,
           row_to_json(u.*) AS "user",
           row_to_json(p.*) AS "product"
         FROM "Rating" r
         JOIN "Product" p ON p."id" = r."productId"
         JOIN "User" u ON u."id" = r."userId"
         WHERE p."storeId" = $1
         ORDER BY r."createdAt" DESC
         LIMIT 10`,
        [storeId]
      ),
    ]);

    const totalProducts = productCountRes.rows[0]?.count ?? 0;
    const orders = ordersRes.rows;
    const totalEarnings = orders.reduce((sum, o) => sum + o.total, 0);

    return NextResponse.json({
      success: true,
      data: {
        totalProducts,
        totalEarnings,
        totalOrders: orders.length,
        ratings: ratingsRes.rows,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
