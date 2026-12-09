import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * DELETE /api/order/delete?orderId=xxx&userId=xxx
 * Verifies the order belongs to the requesting user and has not been shipped
 * or delivered yet, then deletes its "OrderItem" rows and the "Order" row.
 */
// DELETE /api/order/delete?orderId=xxx&userId=xxx
export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId");
    const userId = searchParams.get("userId");

    if (!orderId || !userId) {
      return NextResponse.json(
        { success: false, message: "orderId and userId are required" },
        { status: 400 }
      );
    }

    const { rows } = await query(
      `SELECT "id", "userId", "status" FROM "Order" WHERE "id" = $1`,
      [orderId]
    );
    const order = rows[0];

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    if (order.userId !== userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 403 }
      );
    }

    if (order.status === "SHIPPED" || order.status === "DELIVERED") {
      return NextResponse.json(
        { success: false, message: "Cannot delete an order that has been shipped or delivered" },
        { status: 400 }
      );
    }

    await query(`DELETE FROM "OrderItem" WHERE "orderId" = $1`, [orderId]);
    await query(`DELETE FROM "Order" WHERE "id" = $1`, [orderId]);

    return NextResponse.json({ success: true, message: "Order deleted successfully" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
