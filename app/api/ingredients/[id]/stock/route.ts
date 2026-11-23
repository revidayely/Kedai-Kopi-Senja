import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { prisma } from "@/app/lib/prisma";

const MAX_STOCK = 999999999.999;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasUniqueDecimals(value: number) {
    return Math.abs(value * 1000 - Math.round(value * 1000)) < 0.000001;
}

export async function POST(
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

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { message: "Data stok masuk tidak valid" },
                { status: 400 }
            );
        }

        if (!isRecord(body) || body.quantity === undefined || body.quantity === "") {
            return NextResponse.json(
                { message: "Jumlah stok masuk wajib diisi" },
                { status: 400 }
            );
        }

        if (
            typeof body.quantity !== "number" &&
            typeof body.quantity !== "string"
        ) {
            return NextResponse.json(
                { message: "Jumlah stok masuk tidak valid" },
                { status: 400 }
            );
        }

        if (body.note !== undefined && typeof body.note !== "string") {
            return NextResponse.json(
                { message: "Keterangan stok masuk tidak valid" },
                { status: 400 }
            );
        }

        const quantity = Number(body.quantity);
        const note = typeof body.note === "string" ? body.note.trim() : "";

        if (
            !Number.isFinite(quantity) ||
            quantity <= 0 ||
            quantity > MAX_STOCK ||
            !hasUniqueDecimals(quantity)
        ) {
            return NextResponse.json(
                { message: "Jumlah stok masuk harus lebih dari 0 dan maksimal 3 angka desimal" },
                { status: 400 }
            );
        }

        if (note.length > 255) {
            return NextResponse.json(
                { message: "Keterangan maksimal 255 karakter" },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(async (transaction) => {
            const updated = await transaction.ingredient.updateMany({
                where: {
                    id: BigInt(id),
                    stock: { lte: MAX_STOCK - quantity },
                },
                data: { stock: { increment: quantity } },
            });

            if (updated.count !== 1) {
                const ingredient = await transaction.ingredient.findUnique({
                    where: { id: BigInt(id) },
                    select: { id: true },
                });

                if (!ingredient) {
                    return { error: "NOT_FOUND" as const };
                }

                return { error: "STOCK_LIMIT" as const };
            }

            const ingredient = await transaction.ingredient.findUniqueOrThrow({
                where: { id: BigInt(id) },
                select: { id: true, name: true, unit: true, stock: true },
            });
            await transaction.stockMovement.create({
                data: {
                    ingredientId: ingredient.id,
                    userId: BigInt(authorization.user.id),
                    type: "in",
                    quantity,
                    note: note || "Stok masuk",
                },
            });

            return { ingredient };
        });

        if (result.error === "NOT_FOUND") {
            return NextResponse.json(
                { message: "Bahan baku tidak ditemukan" },
                { status: 404 }
            );
        }

        if (result.error === "STOCK_LIMIT") {
            return NextResponse.json(
                { message: "Jumlah stok masuk melebihi batas stok yang didukung" },
                { status: 409 }
            );
        }

        return NextResponse.json({
            message: "Stok masuk berhasil dicatat",
            data: {
                id: result.ingredient.id.toString(),
                name: result.ingredient.name,
                unit: result.ingredient.unit,
                stock: Number(result.ingredient.stock),
                addedQuantity: quantity,
            },
        });
    } catch (error) {
        console.error("POST INGREDIENT STOCK IN ERROR:", error);
        return NextResponse.json(
            { message: "Gagal mencatat stok masuk" },
            { status: 500 }
        );
    }
}
