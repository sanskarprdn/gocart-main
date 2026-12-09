import { query, generateId } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/address/add
 * Validates delivery address fields from the request body and inserts
 * a new row into the "Address" table in PostgreSQL, returning the saved address.
 */
// POST /api/address/add
export async function POST(req) {
  try {
    const body = await req.json();
    const { userId, name, email, street, city, state, zip, country, phone } = body;

    if (!userId || !name || !email || !street || !city || !state || !zip || !country || !phone) {
      return NextResponse.json({ success: false, message: "All address fields are required" }, { status: 400 });
    }

    const id = generateId();
    const { rows } = await query(
      `INSERT INTO "Address" ("id", "userId", "name", "email", "street", "city", "state", "zip", "country", "phone")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [id, userId, name, email, street, city, state, String(zip), country, String(phone)]
    );

    return NextResponse.json({ success: true, address: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
