import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * Admin Coupon API (/api/admin/coupon)
 * - GET:    Lists all coupons from the "Coupon" table, newest first.
 * - POST:   Creates a new discount coupon (returns 409 if the code already exists).
 * - DELETE: Deletes a coupon matching the ?code= query parameter.
 */
// GET /api/admin/coupon — list all coupons
export async function GET() {
  try {
    const { rows: coupons } = await query(
      `SELECT * FROM "Coupon" ORDER BY "createdAt" DESC`
    );
    return NextResponse.json({ success: true, coupons });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

// POST /api/admin/coupon — add a coupon
export async function POST(req) {
  try {
    const body = await req.json();
    const { code, description, discount, forNewUser, forMember, isPublic, expiresAt } = body;

    if (!code || !description || discount === undefined || !expiresAt) {
      return NextResponse.json({ success: false, message: "code, description, discount and expiresAt are required" }, { status: 400 });
    }

    const { rows } = await query(
      `INSERT INTO "Coupon" ("code", "description", "discount", "forNewUser", "forMember", "isPublic", "expiresAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        code.trim().toUpperCase(),
        description,
        parseFloat(discount),
        !!forNewUser,
        !!forMember,
        !!isPublic,
        new Date(expiresAt),
      ]
    );

    return NextResponse.json({ success: true, coupon: rows[0] });
  } catch (error) {
    if (error.code === "23505") {
      return NextResponse.json({ success: false, message: "Coupon code already exists" }, { status: 409 });
    }
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

// DELETE /api/admin/coupon?code=SAVE10
export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) {
      return NextResponse.json({ success: false, message: "Coupon code is required" }, { status: 400 });
    }

    await query(`DELETE FROM "Coupon" WHERE "code" = $1`, [code]);
    return NextResponse.json({ success: true, message: "Coupon deleted" });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
