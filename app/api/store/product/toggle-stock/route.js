import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * PATCH /api/store/product/toggle-stock
 * Flips a product's "inStock" boolean (true <-> false) in the "Product" table
 * and returns the updated product row.
 */
// PATCH /api/store/product/toggle-stock  { productId }
export async function PATCH(req) {
  try {
    const { productId } = await req.json();

    if (!productId) {
      return NextResponse.json({ success: false, message: "productId is required" }, { status: 400 });
    }

    const { rows } = await query(
      `UPDATE "Product"
       SET "inStock" = NOT "inStock", "updatedAt" = NOW()
       WHERE "id" = $1
       RETURNING *`,
      [productId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ success: false, message: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, product: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
