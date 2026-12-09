import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * PATCH /api/store/order/update-status
 * Validates the target status (ORDER_PLACED, PROCESSING, SHIPPED, DELIVERED)
 * and updates that order's status in the "Order" table.
 */
// PATCH /api/store/order/update-status  { orderId, status }
export async function PATCH(req) {
  try {
    const { orderId, status } = await req.json();

    const validStatuses = ["ORDER_PLACED", "PROCESSING", "SHIPPED", "DELIVERED"];
    if (!orderId || !validStatuses.includes(status)) {
      return NextResponse.json({ success: false, message: "Valid orderId and status are required" }, { status: 400 });
    }

    const { rows } = await query(
      `UPDATE "Order"
       SET "status" = $1::"OrderStatus", "updatedAt" = NOW()
       WHERE "id" = $2
       RETURNING *`,
      [status, orderId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, order: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
