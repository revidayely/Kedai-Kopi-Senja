import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

// PUT: Mengubah takaran bahan dalam resep
export async function PUT(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await context.params;
        const body = await request.json();

        const quantity = Number(body.quantity);

        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID resep tidak valid" },
                { status: 400 }
            );
        }

        if (
            body.quantity === undefined ||
            body.quantity === "" ||
            !Number.isFinite(quantity) ||
            quantity <= 0 ||
            quantity > 999999999.999
        ) {
            return NextResponse.json(
                { message: "Takaran harus lebih dari 0" },
                { status: 400 }
            );
        }

        const existing = await prisma.recipe.findUnique({
            where: {
                id: BigInt(id),
            },
        });

        if (!existing) {
            return NextResponse.json(
                { message: "Resep tidak ditemukan" },
                { status: 404 }
            );
        }

        const recipe = await prisma.recipe.update({
            where: {
                id: BigInt(id),
            },
            data: {
                quantity,
            },
            include: {
                menu: true,
                ingredient: true,
            },
        });

        return NextResponse.json({
            message: "Takaran resep berhasil diperbarui",
            data: {
                id: recipe.id.toString(),
                menuId: recipe.menuId.toString(),
                ingredientId: recipe.ingredientId.toString(),
                quantity: Number(recipe.quantity),
                menu: {
                    id: recipe.menu.id.toString(),
                    name: recipe.menu.name,
                },
                ingredient: {
                    id: recipe.ingredient.id.toString(),
                    name: recipe.ingredient.name,
                    unit: recipe.ingredient.unit,
                },
            },
        });
    } catch (error) {
        console.error("PUT RECIPE ERROR:", error);

        return NextResponse.json(
            { message: "Gagal memperbarui resep" },
            { status: 500 }
        );
    }
}

// DELETE: Menghapus bahan dari resep
export async function DELETE(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const { id } = await context.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return NextResponse.json(
                { message: "ID resep tidak valid" },
                { status: 400 }
            );
        }

        const existing = await prisma.recipe.findUnique({
            where: {
                id: BigInt(id),
            },
        });

        if (!existing) {
            return NextResponse.json(
                { message: "Resep tidak ditemukan" },
                { status: 404 }
            );
        }

        await prisma.recipe.delete({
            where: {
                id: BigInt(id),
            },
        });

        return NextResponse.json({
            message: "Bahan berhasil dihapus dari resep",
        });
    } catch (error) {
        console.error("DELETE RECIPE ERROR:", error);

        return NextResponse.json(
            { message: "Gagal menghapus resep" },
            { status: 500 }
        );
    }
}
