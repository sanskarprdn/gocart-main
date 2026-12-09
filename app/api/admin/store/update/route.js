import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * PATCH /api/admin/store/update
 * Updates a vendor store's approval status and/or isActive flag in the "Store" table.
 * Automatically activates the store when approved and deactivates it when rejected.
 */
// PATCH /api/admin/store/update  { storeId, status?, isActive? }
export async function PATCH(req) {
  try {
    const { storeId, status, isActive } = await req.json();

    if (!storeId) {
      return NextResponse.json({ success: false, message: "storeId is required" }, { status: 400 });
    }

    let nextIsActive = isActive;
    if (status === "approved") nextIsActive = true;
    if (status === "rejected") nextIsActive = false;

    const updates = [];
    const params = [];

    if (status !== undefined) {
      params.push(status);
      updates.push(`"status" = $${params.length}`);
    }
    if (nextIsActive !== undefined) {
      params.push(nextIsActive);
      updates.push(`"isActive" = $${params.length}`);
    }

    updates.push(`"updatedAt" = NOW()`);
    params.push(storeId);

    const { rows } = await query(
      `UPDATE "Store" SET ${updates.join(", ")} WHERE "id" = $${params.length} RETURNING *`,
      params
    );

    if (rows.length === 0) {
      return NextResponse.json({ success: false, message: "Store not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, store: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
