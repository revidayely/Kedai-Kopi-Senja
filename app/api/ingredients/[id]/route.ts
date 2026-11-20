
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

// PUT: Mengubah informasi bahan baku
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await params;
        const body = await request.json();

        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID bahan baku tidak valid" },
                { status: 400 }
            );
        }

        const name = typeof body.name === "string" ? body.name.trim() : "";
        const unit = typeof body.unit === "string" ? body.unit.trim() : "";
        const stock = Number(body.stock);
        const minimumStock = Number(body.minimumStock);
        const costPerUnit = Number(body.costPerUnit);

        if (!name || name.length > 150) {
            return NextResponse.json(
                { message: "Nama bahan wajib diisi (maksimal 150 karakter)" },
                { status: 400 }
            );
        }

        if (!unit || unit.length > 20) {
            return NextResponse.json(
                { message: "Satuan wajib diisi (maksimal 20 karakter)" },
                { status: 400 }
            );
        }

        if (
            body.minimumStock === undefined ||
            body.minimumStock === "" ||
            body.stock === undefined ||
            body.stock === "" ||
            body.costPerUnit === undefined ||
            body.costPerUnit === ""
        ) {
            return NextResponse.json(
                { message: "Stok minimum dan harga modal wajib diisi" },
                { status: 400 }
            );
        }

        if (
            !Number.isFinite(stock) ||
            stock < 0 ||
            stock > 999999999.999 ||
            !Number.isFinite(minimumStock) ||
            minimumStock < 0 ||
            minimumStock > 999999999.999 ||
            !Number.isFinite(costPerUnit) ||
            costPerUnit < 0 ||
            costPerUnit > 9999999999.99
        ) {
            return NextResponse.json(
                { message: "Nilai stok atau harga melebihi batas yang didukung" },
                { status: 400 }
            );
        }

        const existing = await prisma.ingredient.findUnique({
            where: { id: BigInt(id) },
        });

        if (!existing) {
            return NextResponse.json(
                { message: "Bahan baku tidak ditemukan" },
                { status: 404 }
            );
        }

        // Periksa nama bahan yang sama
        const duplicate = await prisma.ingredient.findFirst({
            where: {
                name: {
                    equals: name,
                },
                NOT: {
                    id: BigInt(id),
                },
            },
        });

        if (duplicate) {
            return NextResponse.json(
                { message: "Nama bahan baku sudah digunakan" },
                { status: 409 }
            );
        }

        const ingredient = await prisma.$transaction(async (transaction) => {
            const updated = await transaction.ingredient.update({
                where: { id: BigInt(id) },
                data: { name, unit, stock, minimumStock, costPerUnit },
            });

            const difference = stock - Number(existing.stock);
            if (difference !== 0) {
                await transaction.stockMovement.create({
                    data: {
                        ingredientId: existing.id,
                        userId: BigInt(authorization.user.id),
                        type: "adjust",
                        quantity: Math.abs(difference),
                        note: "Penyesuaian stok bahan baku",
                    },
                });
            }

            return updated;
        });

        return NextResponse.json({
            message: "Bahan baku berhasil diperbarui",
            data: {
                id: ingredient.id.toString(),
                name: ingredient.name,
                unit: ingredient.unit,
                stock: Number(ingredient.stock),
                minimumStock: Number(ingredient.minimumStock),
                costPerUnit: Number(ingredient.costPerUnit),
            },
        });

    } catch (error) {
        console.error("PUT INGREDIENT ERROR:", error);

        return NextResponse.json(
            { message: "Gagal memperbarui bahan baku" },
            { status: 500 }
        );
    }
}


// DELETE: Menghapus bahan baku
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await params;

        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID bahan baku tidak valid" },
                { status: 400 }
            );
        }

        const ingredient = await prisma.ingredient.findUnique({
            where: { id: BigInt(id) },
            include: {
                _count: {
                    select: {
                        recipes: true,
                        stockMovements: true,
                        supplierPrices: true,
                    },
                },
            },
        });

        if (!ingredient) {
            return NextResponse.json(
                { message: "Bahan baku tidak ditemukan" },
                { status: 404 }
            );
        }

        if (
            ingredient._count.recipes > 0 ||
            ingredient._count.stockMovements > 0 ||
            ingredient._count.supplierPrices > 0
        ) {
            return NextResponse.json(
                {
                    message:
                        "Bahan tidak bisa dihapus karena sudah memiliki riwayat resep, stok, atau harga supplier.",
                },
                { status: 409 }
            );
        }

        await prisma.ingredient.delete({
            where: { id: BigInt(id) },
        });

        return NextResponse.json({
            message: "Bahan baku berhasil dihapus",
        });

    } catch (error) {
        console.error("DELETE INGREDIENT ERROR:", error);

        return NextResponse.json(
            { message: "Gagal menghapus bahan baku" },
            { status: 500 }
        );
    }
}
