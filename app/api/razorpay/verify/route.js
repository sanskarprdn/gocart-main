import crypto from "crypto";
import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/razorpay/verify
 * Verifies the Razorpay HMAC-SHA256 payment signature using RAZORPAY_KEY_SECRET
 * and marks the matching "Order" rows as paid ("isPaid" = true) in PostgreSQL.
 */
// POST /api/razorpay/verify — verifies Razorpay payment signature & marks orders paid
export async function POST(req) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderIds,
    } = await req.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderIds?.length) {
      return NextResponse.json(
        { success: false, message: "Missing payment verification fields" },
        { status: 400 }
      );
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || secret.includes("...")) {
      return NextResponse.json(
        { success: false, message: "RAZORPAY_KEY_SECRET is not configured in .env" },
        { status: 500 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        { success: false, message: "Invalid payment signature" },
        { status: 400 }
      );
    }

    await query(
      `UPDATE "Order" SET "isPaid" = true, "updatedAt" = NOW() WHERE "id" = ANY($1::text[])`,
      [orderIds]
    );

    return NextResponse.json({ success: true, paid: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
