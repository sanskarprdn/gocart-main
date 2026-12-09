import { query, generateId } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/store/create
 * Registers a new vendor store in the "Store" table (pending admin approval),
 * checking first that the user doesn't already own a store or use a taken username.
 */
// POST /api/store/create
export async function POST(req) {
  try {
    const body = await req.json();
    const { userId, name, username, description, email, contact, address, logo } = body;

    if (!userId || !name || !username || !email || !contact || !address || !logo) {
      return NextResponse.json({ success: false, message: "All fields are required" }, { status: 400 });
    }

    const { rows: existing } = await query(
      `SELECT "id" FROM "Store" WHERE "userId" = $1 OR "username" = $2 LIMIT 1`,
      [userId, username]
    );
    if (existing.length > 0) {
      return NextResponse.json({ success: false, message: "Store already exists for this user or username is taken" }, { status: 409 });
    }

    const id = generateId();
    const { rows } = await query(
      `INSERT INTO "Store" ("id", "userId", "name", "username", "description", "email", "contact", "address", "logo", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       RETURNING *`,
      [id, userId, name, username, description ?? "", email, contact, address, logo]
    );

    return NextResponse.json({ success: true, store: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
