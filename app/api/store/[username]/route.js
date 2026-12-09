import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/store/:username
 * Fetches a public vendor store by its unique username along with all of its
 * in-stock products and their customer ratings/reviews.
 */
// GET /api/store/:username — public store page data
export async function GET(req, { params }) {
  try {
    const { username } = await params;
    const { rows: storeRows } = await query(
      `SELECT * FROM "Store" WHERE "username" = $1 LIMIT 1`,
      [username]
    );
    const store = storeRows[0];

    if (!store) {
      return NextResponse.json({ success: false, message: "Store not found" }, { status: 404 });
    }

    const { rows: products } = await query(
      `SELECT
         p.*,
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
       WHERE p."storeId" = $1 AND p."inStock" = true`,
      [store.id]
    );

    return NextResponse.json({
      success: true,
      store: { ...store, Product: products },
      products,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
