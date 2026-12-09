import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/coupon/check?code=SAVE10
 * Looks up a coupon code in the "Coupon" table, verifies it exists and has
 * not expired, and returns the coupon details to apply a cart discount.
 */
// GET /api/coupon/check?code=SAVE10
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) {
      return NextResponse.json({ success: false, message: "Coupon code is required" }, { status: 400 });
    }

    const { rows } = await query(
      `SELECT * FROM "Coupon" WHERE "code" = $1`,
      [code]
    );
    const coupon = rows[0];

    if (!coupon) {
      return NextResponse.json({ success: false, message: "Invalid coupon code" }, { status: 404 });
    }

    if (new Date(coupon.expiresAt) < new Date()) {
      return NextResponse.json({ success: false, message: "Coupon has expired" }, { status: 400 });
    }

    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
