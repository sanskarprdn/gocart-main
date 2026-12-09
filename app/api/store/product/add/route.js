import { query, generateId } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/store/product/add
 * Validates product details (name, description, mrp, price, category, images)
 * and inserts a new product for the vendor store into the "Product" table.
 */
// POST /api/store/product/add
export async function POST(req) {
  try {
    const body = await req.json();
    const { storeId, name, description, mrp, price, category, images } = body;

    if (!storeId || !name || !description || !mrp || !price || !category || !images?.length) {
      return NextResponse.json({ success: false, message: "All fields are required" }, { status: 400 });
    }

    const id = generateId();
    const { rows } = await query(
      `INSERT INTO "Product" ("id", "storeId", "name", "description", "mrp", "price", "category", "images", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       RETURNING *`,
      [id, storeId, name, description, parseFloat(mrp), parseFloat(price), category, images]
    );

    return NextResponse.json({ success: true, product: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
