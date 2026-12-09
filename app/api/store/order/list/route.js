import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/store/order/list?storeId=xxx
 * Lists all orders placed for a specific vendor store, including the buyer's
 * "User" info, delivery "Address", and each "OrderItem" with its "Product".
 */
// GET /api/store/order/list?storeId=xxx
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get("storeId");

    if (!storeId) {
      return NextResponse.json({ success: false, message: "storeId is required" }, { status: 400 });
    }

    const { rows: orders } = await query(
      `SELECT
         o.*,
         row_to_json(a.*) AS "address",
         row_to_json(u.*) AS "user",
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
       LEFT JOIN "User" u ON u."id" = o."userId"
       WHERE o."storeId" = $1
       ORDER BY o."createdAt" DESC`,
      [storeId]
    );

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
