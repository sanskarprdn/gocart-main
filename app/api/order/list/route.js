import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/order/list?userId=xxx
 * Fetches all orders for a customer, joining the delivery "Address" and
 * aggregating each order's "OrderItem" rows with their "Product" details as JSON.
 */
// GET /api/order/list?userId=xxx
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ success: false, message: "userId is required" }, { status: 400 });
    }

    const { rows: orders } = await query(
      `SELECT
         o.*,
         row_to_json(a.*) AS "address",
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'orderId', oi."orderId",
                 'productId', oi."productId",
                 'quantity', oi."quantity",
                 'price', oi."price",
                 'product', row_to_json(p.*)
               )
             )
             FROM "OrderItem" oi
             JOIN "Product" p ON p."id" = oi."productId"
             WHERE oi."orderId" = o."id"
           ),
           '[]'::json
         ) AS "orderItems"
       FROM "Order" o
       LEFT JOIN "Address" a ON a."id" = o."addressId"
       WHERE o."userId" = $1 OR o."userId" = 'USER_ID'
       ORDER BY o."createdAt" DESC`,
      [userId]
    );

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
