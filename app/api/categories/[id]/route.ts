
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

type Props = {
  params: Promise<{ id: string }>;
};

// UPDATE: mengubah nama kategori
export async function PUT(
  request: Request,
  { params }: Props
) {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { message: "ID kategori tidak valid" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name || typeof name !== "string" || name.length > 100) {
      return NextResponse.json(
        { message: "Nama kategori wajib diisi, maksimal 100 karakter" },
        { status: 400 }
      );
    }

    const category = await prisma.category.update({
      where: { id: BigInt(id) },
      data: { name },
    });

    return NextResponse.json({
      id: category.id.toString(),
      name: category.name,
    });
  } catch (error) {
    console.error("PUT category error:", error);

    return NextResponse.json(
      { message: "Kategori tidak ditemukan atau gagal diperbarui" },
      { status: 404 }
    );
  }
}

// DELETE: menghapus kategori
export async function DELETE(
  _request: Request,
  { params }: Props
) {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { message: "ID kategori tidak valid" },
        { status: 400 }
      );
    }

    const categoryId = BigInt(id);

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      return NextResponse.json(
        { message: "Kategori tidak ditemukan" },
        { status: 404 }
      );
    }

    const jumlahMenu = await prisma.menu.count({
      where: { categoryId },
    });

    if (jumlahMenu > 0) {
      return NextResponse.json(
        {
          message: "Kategori tidak bisa dihapus karena masih memiliki menu",
        },
        { status: 409 }
      );
    }

    await prisma.category.delete({
      where: { id: categoryId },
    });

    return NextResponse.json({
      message: "Kategori berhasil dihapus",
    });
  } catch (error) {
    console.error("DELETE category error:", error);

    return NextResponse.json(
      { message: "Gagal menghapus kategori" },
      { status: 500 }
    );
  }
}
