import { query, generateId } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/rating/add
 * Validates a 1–5 star product review and inserts it into the "Rating" table
 * (returns 409 if the user has already rated that product for the same order).
 */
// POST /api/rating/add
export async function POST(req) {
  try {
    const { userId, productId, orderId, rating, review } = await req.json();

    if (!userId || !productId || !orderId || !rating) {
      return NextResponse.json({ success: false, message: "userId, productId, orderId and rating are required" }, { status: 400 });
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, message: "Rating must be between 1 and 5" }, { status: 400 });
    }

    const id = generateId();
    const { rows } = await query(
      `INSERT INTO "Rating" ("id", "userId", "productId", "orderId", "rating", "review", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING *`,
      [id, userId, productId, orderId, parseInt(rating), review || ""]
    );

    return NextResponse.json({ success: true, rating: rows[0] });
  } catch (error) {
    // PostgreSQL unique violation error code
    if (error.code === "23505") {
      return NextResponse.json({ success: false, message: "You already rated this product" }, { status: 409 });
    }
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
