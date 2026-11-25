import { query } from "@/lib/db";
import { NextResponse } from "next/server";

// POST /api/user/sync  — called after Clerk sign-in to upsert the user into our DB
export async function POST(req) {
  try {
    const { id, name, email, image } = await req.json();

    if (!id || !email) {
      return NextResponse.json({ success: false, message: "id and email are required" }, { status: 400 });
    }

    const { rows } = await query(
      `INSERT INTO "User" ("id", "name", "email", "image")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("id") DO UPDATE
       SET "name" = EXCLUDED."name",
           "email" = EXCLUDED."email",
           "image" = EXCLUDED."image"
       RETURNING *`,
      [id, name ?? "", email, image ?? ""]
    );

    return NextResponse.json({ success: true, user: rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
