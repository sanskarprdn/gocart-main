import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/admin/dashboard
 * Runs parallel SQL queries to fetch platform-wide admin metrics:
 * total products, active stores count, order count, total revenue, and all orders.
 */
// GET /api/admin/dashboard
export async function GET() {
  try {
    const [productsRes, storesRes, ordersRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS count FROM "Product"`),
      query(`SELECT COUNT(*)::int AS count FROM "Store" WHERE "isActive" = true`),
      query(`SELECT "total", "createdAt" FROM "Order"`),
    ]);

    const products = productsRes.rows[0]?.count ?? 0;
    const stores = storesRes.rows[0]?.count ?? 0;
    const orders = ordersRes.rows;
    const revenue = orders.reduce((sum, o) => sum + o.total, 0);

    return NextResponse.json({
      success: true,
      data: {
        products,
        stores,
        orders: orders.length,
        revenue,
        allOrders: orders,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
