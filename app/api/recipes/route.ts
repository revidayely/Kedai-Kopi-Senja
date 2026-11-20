
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

// GET: Mengambil seluruh data resep
export async function GET() {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const recipes = await prisma.recipe.findMany({
            include: {
                menu: true,
                ingredient: true,
            },
            orderBy: {
                id: "asc",
            },
        });

        const result = recipes.map((recipe) => ({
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
        }));

        return NextResponse.json(result);

    } catch (error) {
        console.error("GET RECIPES ERROR:", error);

        return NextResponse.json(
            { message: "Gagal mengambil data resep" },
            { status: 500 }
        );
    }
}


// POST: Menambahkan bahan ke dalam resep menu
export async function POST(request: Request) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const body = await request.json();

        const menuId = String(body.menuId ?? "");
        const ingredientId = String(body.ingredientId ?? "");
        const quantity = Number(body.quantity);

        // Validasi ID
        if (
            !/^[1-9]\d*$/.test(menuId) ||
            !/^[1-9]\d*$/.test(ingredientId)
        ) {
            return NextResponse.json(
                { message: "Menu atau bahan baku tidak valid" },
                { status: 400 }
            );
        }

        // Validasi takaran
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

        // Memastikan menu tersedia
        const menu = await prisma.menu.findUnique({
            where: {
                id: BigInt(menuId),
            },
        });

        if (!menu) {
            return NextResponse.json(
                { message: "Menu tidak ditemukan" },
                { status: 404 }
            );
        }

        // Memastikan bahan tersedia
        const ingredient = await prisma.ingredient.findUnique({
            where: {
                id: BigInt(ingredientId),
            },
        });

        if (!ingredient) {
            return NextResponse.json(
                { message: "Bahan baku tidak ditemukan" },
                { status: 404 }
            );
        }

        // Memeriksa apakah bahan sudah ada dalam resep menu
        const existing = await prisma.recipe.findFirst({
            where: {
                menuId: BigInt(menuId),
                ingredientId: BigInt(ingredientId),
            },
        });

        if (existing) {
            return NextResponse.json(
                {
                    message:
                        "Bahan ini sudah terdaftar dalam resep menu tersebut",
                },
                { status: 409 }
            );
        }

        // Menyimpan resep
        const recipe = await prisma.recipe.create({
            data: {
                menuId: BigInt(menuId),
                ingredientId: BigInt(ingredientId),
                quantity,
            },
            include: {
                menu: true,
                ingredient: true,
            },
        });

        return NextResponse.json(
            {
                message: "Resep berhasil ditambahkan",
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
            },
            { status: 201 }
        );

    } catch (error) {
        console.error("POST RECIPES ERROR:", error);

        return NextResponse.json(
            { message: "Gagal menambahkan resep" },
            { status: 500 }
        );
    }
}
