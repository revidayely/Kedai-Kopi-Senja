
import { connection, NextRequest, NextResponse } from "next/server";
import { deleteSession } from "@/app/lib/auth";

export async function POST(request: NextRequest) {
  try {
    await connection();
    await deleteSession();

    return NextResponse.redirect(
      new URL("/login", request.url),
      { status: 303 }
    );
  } catch (error) {
    console.error("LOGOUT ERROR:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat logout" },
      { status: 500 }
    );
  }
}