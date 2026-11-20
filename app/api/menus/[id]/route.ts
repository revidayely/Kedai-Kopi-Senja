
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await params;

        // Validasi ID
        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID menu tidak valid" },
                { status: 400 }
            );
        }

        // Cari menu beserta jumlah relasinya
        const menu = await prisma.menu.findUnique({
            where: {
                id: BigInt(id),
            },
            include: {
                _count: {
                    select: {
                        orderItems: true,
                        recipes: true,
                    },
                },
            },
        });

        if (!menu) {
            return NextResponse.json(
                { message: "Menu tidak ditemukan" },
                { status: 404 }
            );
        }

        if (menu.deletedAt) {
            return NextResponse.json(
                { message: "Menu sudah dihapus" },
                { status: 409 }
            );
        }

        // Soft delete menjaga riwayat pesanan, resep, dan data order item.
        await prisma.menu.update({
            where: {
                id: BigInt(id),
            },
            data: {
                isActive: false,
                deletedAt: new Date(),
            },
        });

        return NextResponse.json({
            message: "Menu berhasil dihapus",
        });

    } catch (error) {
        console.error("DELETE MENU ERROR:", error);

        return NextResponse.json(
            { message: "Gagal menghapus menu" },
            { status: 500 }
        );
    }
}


export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await params;
        const body = await request.json();

        // Validasi ID
        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID menu tidak valid" },
                { status: 400 }
            );
        }

        const name = typeof body.name === "string" ? body.name.trim() : "";
        const categoryId = String(body.categoryId ?? "");
        const price = Number(body.price);
        const isActive =
            typeof body.isActive === "boolean" ? body.isActive : true;

        // Validasi nama
        if (!name || name.length > 150) {
            return NextResponse.json(
                { message: "Nama menu wajib diisi maksimal 150 karakter" },
                { status: 400 }
            );
        }

        // Validasi kategori
        if (!/^[1-9]\d*$/.test(categoryId)) {
            return NextResponse.json(
                { message: "Kategori tidak valid" },
                { status: 400 }
            );
        }

        // Validasi harga
        if (!Number.isFinite(price) || price <= 0 || price > 9999999999.99) {
            return NextResponse.json(
                { message: "Harga menu harus lebih dari 0" },
                { status: 400 }
            );
        }

        // Pastikan menu tersedia
        const existingMenu = await prisma.menu.findUnique({
            where: {
                id: BigInt(id),
            },
        });

        if (!existingMenu) {
            return NextResponse.json(
                { message: "Menu tidak ditemukan" },
                { status: 404 }
            );
        }

        // Pastikan kategori tersedia
        const category = await prisma.category.findUnique({
            where: {
                id: BigInt(categoryId),
            },
        });

        if (!category) {
            return NextResponse.json(
                { message: "Kategori tidak ditemukan" },
                { status: 404 }
            );
        }

        // Update menu
        const menu = await prisma.menu.update({
            where: {
                id: BigInt(id),
            },
            data: {
                name,
                categoryId: BigInt(categoryId),
                price,
                isActive,
            },
            include: {
                category: true,
            },
        });

        return NextResponse.json({
            message: "Menu berhasil diperbarui",
            data: {
                id: menu.id.toString(),
                name: menu.name,
                categoryId: menu.categoryId.toString(),
                price: Number(menu.price),
                isActive: menu.isActive,
                category: {
                    id: menu.category.id.toString(),
                    name: menu.category.name,
                },
            },
        });

    } catch (error) {
        console.error("PUT MENU ERROR:", error);

        return NextResponse.json(
            { message: "Gagal memperbarui menu" },
            { status: 500 }
        );
    }
}
