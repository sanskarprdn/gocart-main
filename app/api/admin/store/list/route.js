import { query } from "@/lib/db"; // Import the PostgreSQL query helper from lib/db.js
import { NextResponse } from "next/server"; // Import Next.js helper for sending JSON HTTP responses

/**
 * GET /api/admin/store/list?status=pending
 * Lists vendor stores joined with their owner's "User" record (nested as "user").
 * Optionally filters by store status (e.g. pending, approved) when ?status= is provided.
 */
export async function GET(req) { // Export the GET handler for /api/admin/store/list
  try { // Wrap logic in try/catch to handle any database or runtime errors
    const { searchParams } = new URL(req.url); // Parse the request URL to access query parameters (?key=value)
    const status = searchParams.get("status"); // Read the optional "status" query param (e.g. "pending" or null)

    const sql = status // Choose the SQL query depending on whether a status filter was provided
      ? `SELECT s.*, row_to_json(u.*) AS "user" -- Select all Store columns + nest the matching User row as JSON
         FROM "Store" s                         -- Read from the "Store" table (temporarily nicknamed 's')
         JOIN "User" u ON u."id" = s."userId"   -- Match each store to its owner in "User" (nicknamed 'u')
         WHERE s."status" = $1                  -- Filter to only stores matching the 1st parameter ($1 = status)
         ORDER BY s."createdAt" DESC`           // Sort results with the newest store first
      : `SELECT s.*, row_to_json(u.*) AS "user" -- Select all Store columns + nest the matching User row as JSON
         FROM "Store" s                         -- Read from the "Store" table (temporarily nicknamed 's')
         JOIN "User" u ON u."id" = s."userId"   -- Match each store to its owner in "User" (nicknamed 'u')
         ORDER BY s."createdAt" DESC`;          // Sort all stores with the newest store first

    const { rows: stores } = await query(sql, status ? [status] : []); // Run the SQL query (passing [status] for $1 if set, or []) and store rows in "stores"

    return NextResponse.json({ success: true, stores }); // Return HTTP 200 JSON with { success: true, stores }
  } catch (error) { // Catch any error thrown inside the try block
    return NextResponse.json({ success: false, message: error.message }, { status: 500 }); // Return HTTP 500 JSON with the error message
  }
}
