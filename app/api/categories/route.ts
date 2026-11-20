
import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

// READ: mengambil semua kategori
export async function GET() {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const categories = await prisma.category.findMany({
      orderBy: {
        id: "asc",
      },
    });

    const result = categories.map((category) => ({
      id: category.id.toString(),
      name: category.name,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET categories error:", error);

    return NextResponse.json(
      { message: "Gagal mengambil kategori" },
      { status: 500 }
    );
  }
}

// CREATE: menambahkan kategori
export async function POST(request: Request) {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name || typeof name !== "string") {
      return NextResponse.json(
        { message: "Nama kategori wajib diisi" },
        { status: 400 }
      );
    }

    if (name.length > 100) {
      return NextResponse.json(
        { message: "Nama kategori maksimal 100 karakter" },
        { status: 400 }
      );
    }

    const category = await prisma.category.create({
      data: { name },
    });

    return NextResponse.json(
      {
        id: category.id.toString(),
        name: category.name,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST categories error:", error);

    return NextResponse.json(
      { message: "Gagal menambahkan kategori" },
      { status: 500 }
    );
  }
}
