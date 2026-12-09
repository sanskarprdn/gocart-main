import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/product
 * Fetches all in-stock products from active stores, including each product's
 * "Store" info and aggregated customer "Rating" reviews with reviewer details.
 */
// GET /api/product — fetch all in-stock products with store & ratings
export async function GET() {
  try {
    const { rows: products } = await query(
      `SELECT
         p.*,
         row_to_json(s.*) AS "store",
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id', r."id",
                 'rating', r."rating",
                 'review', r."review",
                 'userId', r."userId",
                 'productId', r."productId",
                 'orderId', r."orderId",
                 'createdAt', r."createdAt",
                 'updatedAt', r."updatedAt",
                 'user', row_to_json(u.*)
               )
             )
             FROM "Rating" r
             JOIN "User" u ON u."id" = r."userId"
             WHERE r."productId" = p."id"
           ),
           '[]'::json
         ) AS "rating"
       FROM "Product" p
       JOIN "Store" s ON s."id" = p."storeId"
       WHERE p."inStock" = true AND s."isActive" = true
       ORDER BY p."createdAt" DESC`
    );

    return NextResponse.json({ success: true, products });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
