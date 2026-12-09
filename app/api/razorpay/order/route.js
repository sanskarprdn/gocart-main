import { getRazorpay } from "@/lib/razorpay";
import { NextResponse } from "next/server";

/**
 * POST /api/razorpay/order
 * Creates a Razorpay payment order (converting amount to paise/cents) for the
 * given GoCart orderIds and returns the Razorpay order details + public keyId.
 */
// POST /api/razorpay/order — creates a Razorpay order for the given amount & orderIds
export async function POST(req) {
  try {
    const razorpay = getRazorpay();
    const { orderIds, amount } = await req.json();

    if (!orderIds?.length || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { success: false, message: "orderIds and a valid amount are required" },
        { status: 400 }
      );
    }

    const currency = process.env.RAZORPAY_CURRENCY || "INR";
    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(Number(amount) * 100), // amount in smallest currency unit (paise/cents)
      currency,
      receipt: String(orderIds[0]).slice(0, 40),
      notes: {
        orderIds: orderIds.join(","),
      },
    });

    return NextResponse.json({
      success: true,
      razorpayOrder,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.error?.description || error.message },
      { status: 500 }
    );
  }
}
