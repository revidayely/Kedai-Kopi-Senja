import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

function isUniqueConstraintError(error: unknown) {
    return typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002";
}


export async function GET() {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const ingredients = await prisma.ingredient.findMany({
            orderBy: {
                id:"asc",
            },
            include: {
                supplierPrices: {
                    orderBy: { fetchedAt: "desc" },
                    take: 1,
                    select: {
                        supplierUpdatedAt: true,
                        fetchedAt: true,
                    },
                },
            },
        });

        const result = ingredients.map((ingredient)=> ({
            id: ingredient.id.toString(),
            name: ingredient.name,
            unit: ingredient.unit,
            stock: Number(ingredient.stock),
            minimumStock: Number(ingredient.minimumStock),
            costPerUnit: Number(ingredient.costPerUnit),
            supplierCode: ingredient.supplierCode,
            supplierUpdatedAt: ingredient.supplierPrices[0]?.supplierUpdatedAt?.toISOString() ?? null,
            supplierFetchedAt: ingredient.supplierPrices[0]?.fetchedAt.toISOString() ?? null,
        }));
        return NextResponse.json(result);
    } catch (error) {
        console.error("GET INGREDIENTS ERROR: ", error)

        return NextResponse.json(
             { message: "Gagal mengambil data bahan baku" },
            { status: 500 }
        )
    }
}

export async function POST(request: Request) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const body = await request.json();

        const name = typeof body.name === "string" ? body.name.trim() : "";
        const unit = typeof body.unit === "string" ? body.unit.trim() : "";

        const stock = Number(body.stock);
        const minimumStock = Number(body.minimumStock);
        const costPerUnit = Number(body.costPerUnit);

        if(!name || name.length > 150) {
            return NextResponse.json(
                 { message: "Nama bahan wajib diisi (maksimal 150 karakter)" },
                { status: 400 }
            )
        }

        if(!unit || unit.length > 20) {
            return NextResponse.json(
                 { message: "Satuan wajib diisi (maksimal 20 karakter)" },
                { status: 400 }
            );
        }

        if(
            body.stock === undefined ||
            body.minimumStock === undefined ||
            body.costPerUnit === undefined ||
            body.stock === "" ||
            body.minimumStock === "" ||
            body.costPerUnit === ""
        ){
            return NextResponse.json(
                 { message: "Stok, stok minimum, dan harga modal wajib diisi" },
                { status: 400 }
            );
        }
        if(
            !Number.isFinite(stock) || stock < 0 ||
            !Number.isFinite(minimumStock) || minimumStock < 0 ||
            !Number.isFinite(costPerUnit) || costPerUnit < 0 ||
            stock > 999999999.999 ||
            minimumStock > 999999999.999 ||
            costPerUnit > 9999999999.99
        ) {
            return NextResponse.json(
                 { message: "Nilai stok atau harga melebihi batas yang didukung" },
                { status: 400 }
            )
        }
        const duplicate = await prisma.ingredient.findFirst({
            where: { name: { equals: name } },
        });

        if (duplicate) {
            return NextResponse.json(
                { message: "Nama bahan baku sudah digunakan" },
                { status: 409 }
            );
        }

        const ingredient = await prisma.$transaction(async (transaction) => {
            const created = await transaction.ingredient.create({
                data: { name, unit, stock, minimumStock, costPerUnit },
            });

            if (stock > 0) {
                await transaction.stockMovement.create({
                    data: {
                        ingredientId: created.id,
                        userId: BigInt(authorization.user.id),
                        type: "in",
                        quantity: stock,
                        note: "Stok awal bahan baku",
                    },
                });
            }

            return created;
        });
        return NextResponse.json(
            {
                id: ingredient.id.toString(),
                name: ingredient.name,
                unit: ingredient.unit,
                stock: Number(ingredient.stock),
                minimumStock: Number(ingredient.minimumStock),
                costPerUnit: Number(ingredient.costPerUnit),
            },
            { status: 201}
        );
    } catch (error) {
        if (isUniqueConstraintError(error)) {
            return NextResponse.json(
                { message: "Nama bahan baku sudah digunakan" },
                { status: 409 }
            );
        }

        console.error("POST INGREDIENTS ERROR : ", error);

        return NextResponse.json(
            { message: "Gagal menambahkan bahan baku" },
            { status: 500 }
        )
    }
}