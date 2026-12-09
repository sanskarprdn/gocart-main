import pool, { generateId } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/order/create
 * Creates a customer order inside a PostgreSQL transaction (BEGIN/COMMIT/ROLLBACK):
 * ensures the buyer, store, address, and products exist in the DB, then inserts
 * the "Order" row and its corresponding "OrderItem" rows.
 */
// POST /api/order/create
// Accepts either addressId (existing DB address) OR a full address object.
export async function POST(req) {
  const client = await pool.connect();
  try {
    const body = await req.json();
    const {
      userId,
      userInfo,
      storeId,
      addressId,
      address,
      items,
      total,
      paymentMethod,
      coupon,
    } = body;

    if (!userId || !storeId || !items?.length || !total || !paymentMethod) {
      return NextResponse.json({ success: false, message: "Missing required fields" }, { status: 400 });
    }

    if (!addressId && !address) {
      return NextResponse.json({ success: false, message: "Provide addressId or a full address object" }, { status: 400 });
    }

    await client.query("BEGIN");

    // 1. Upsert the user so the FK is always satisfied (pre-auth phase)
    await client.query(
      `INSERT INTO "User" ("id", "name", "email", "image")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("id") DO NOTHING`,
      [
        userId,
        userInfo?.name ?? "Guest",
        userInfo?.email ?? `${userId}@gocart.local`,
        userInfo?.image ?? "",
      ]
    );

    // 1b. Ensure the store (and its owner) exist — handles dummy/placeholder storeIds
    const { rows: storeRows } = await client.query(
      `SELECT "id" FROM "Store" WHERE "id" = $1`,
      [storeId]
    );

    if (storeRows.length === 0) {
      const sellerUserId = `seller_owner_${storeId}`;
      await client.query(
        `INSERT INTO "User" ("id", "name", "email", "image")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("id") DO NOTHING`,
        [sellerUserId, "Store Owner", `${sellerUserId}@gocart.local`, ""]
      );

      await client.query(
        `INSERT INTO "Store" ("id", "userId", "name", "description", "username", "address", "logo", "email", "contact", "status", "isActive", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'approved', true, NOW())`,
        [
          storeId,
          sellerUserId,
          "Demo Store",
          "Auto-created placeholder store",
          `store_${storeId}`,
          "Demo Address",
          "",
          `${storeId}@gocart.local`,
          "0000000000",
        ]
      );
    }

    // 2. Resolve the address — use existing id or create a new address row
    let resolvedAddressId = addressId;
    let resolvedAddress = null;

    if (!resolvedAddressId) {
      const newAddressId = generateId();
      const { rows: addrRows } = await client.query(
        `INSERT INTO "Address" ("id", "userId", "name", "email", "street", "city", "state", "zip", "country", "phone")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          newAddressId,
          userId,
          address.name,
          address.email,
          address.street,
          address.city,
          address.state,
          String(address.zip),
          address.country,
          String(address.phone),
        ]
      );
      resolvedAddress = addrRows[0];
      resolvedAddressId = resolvedAddress.id;
    } else {
      const { rows: addrRows } = await client.query(
        `SELECT * FROM "Address" WHERE "id" = $1`,
        [resolvedAddressId]
      );
      resolvedAddress = addrRows[0] ?? null;
    }

    // 3. Upsert each product so the OrderItem FK is satisfied
    const productMap = {};
    for (const item of items) {
      const imageUrls = (item.images ?? [])
        .map((img) => (typeof img === "string" ? img : img?.src ?? ""))
        .filter(Boolean);

      const { rows: prodRows } = await client.query(
        `INSERT INTO "Product" ("id", "storeId", "name", "description", "mrp", "price", "category", "images", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT ("id") DO UPDATE SET "id" = EXCLUDED."id"
         RETURNING *`,
        [
          item.productId,
          storeId,
          item.name ?? "Product",
          item.description ?? "",
          parseFloat(item.price),
          parseFloat(item.price),
          item.category ?? "Others",
          imageUrls,
        ]
      );
      productMap[item.productId] = prodRows[0];
    }

    // 4. Create the order
    const orderId = generateId();
    const { rows: orderRows } = await client.query(
      `INSERT INTO "Order" ("id", "userId", "storeId", "addressId", "total", "paymentMethod", "isCouponUsed", "coupon", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6::"PaymentMethod", $7, $8::jsonb, NOW())
       RETURNING *`,
      [
        orderId,
        userId,
        storeId,
        resolvedAddressId,
        parseFloat(total),
        paymentMethod,
        !!coupon?.code,
        JSON.stringify(coupon ?? {}),
      ]
    );
    const order = orderRows[0];

    // 5. Create order items
    const orderItems = [];
    for (const item of items) {
      const { rows: oiRows } = await client.query(
        `INSERT INTO "OrderItem" ("orderId", "productId", "quantity", "price")
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [orderId, item.productId, parseInt(item.quantity), parseFloat(item.price)]
      );
      orderItems.push({
        ...oiRows[0],
        product: productMap[item.productId],
      });
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      order: {
        ...order,
        address: resolvedAddress,
        orderItems,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}
