import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { getAvailableMenuQuantity } from "@/app/lib/menu-availability";
import { calculateMenuPricing } from "@/app/lib/menu-pricing";



export async function GET() {
    try {
        const authorization = await authorizeApiRequest(["manager", "cashier"]);
        if ("response" in authorization) return authorization.response;

        const menus = await prisma.menu.findMany({
            where: {
                deletedAt: null,
                ...(authorization.user.role === "cashier" ? { isActive: true } : {}),
            },
            include: {
                category: true,
                recipes: {
                    include: {
                        ingredient: true,
                    },
                },
            },
            orderBy: {
                id: "asc",
            },
        });

        const result = menus.map((menu) => {
            const availableQuantity = getAvailableMenuQuantity(
                menu.recipes.map((recipe) => ({
                    quantityPerPortion: Number(recipe.quantity),
                    ingredientStock: Number(recipe.ingredient.stock),
                }))
            );

            if (authorization.user.role === "cashier") {
                return {
                    id: menu.id.toString(),
                    name: menu.name,
                    price: Number(menu.price),
                    isActive: menu.isActive,
                    categoryId: menu.categoryId.toString(),
                    category: {
                        id: menu.category.id.toString(),
                        name: menu.category.name,
                    },
                    availableQuantity,
                };
            }

            // Manager needs ingredient cost data to review recipe cost and margin.
            const pricing = calculateMenuPricing(
                Number(menu.price),
                menu.recipes.map((recipe) => ({
                    quantity: Number(recipe.quantity),
                    costPerUnit: Number(recipe.ingredient.costPerUnit),
                }))
            );

            return {
                id: menu.id.toString(),
                name: menu.name,
                price: Number(menu.price),
                isActive: menu.isActive,

                categoryId: menu.categoryId.toString(),

                category: {
                    id: menu.category.id.toString(),
                    name: menu.category.name,
                },

                recipes: menu.recipes.map((recipe) => ({
                    id: recipe.id.toString(),
                    quantity: Number(recipe.quantity),

                    ingredient: {
                        id: recipe.ingredient.id.toString(),
                        name: recipe.ingredient.name,
                        unit: recipe.ingredient.unit,
                        stock: Number(recipe.ingredient.stock),
                        minimumStock: Number(
                            recipe.ingredient.minimumStock
                        ),
                        costPerUnit: Number(
                            recipe.ingredient.costPerUnit
                        ),
                    },
                })),

                hpp: pricing.hpp,
                grossProfit: pricing.grossProfit,
                marginPercent: pricing.marginPercent,
                hasValidRecipe: pricing.isValid,
                availableQuantity,
            };
        });

        return NextResponse.json(result);

    } catch (error) {
        console.error("GET MENUS ERROR:", error);

        return NextResponse.json(
            { message: "Gagal mengambil data menu" },
            { status: 500 }
        );
    }
}


export async function POST(request: Request) {
    try {
        const authorization = await authorizeApiRequest(["manager"]);
        if ("response" in authorization) return authorization.response;

        const body = await request.json();

        const name= typeof body.name === "string" ? body.name.trim() : "";
        const categoryId = String(body.categoryId ?? "")
        const price = Number(body.price);
        const isActive = 
            typeof body.isActive === "boolean" ? body.isActive: true;

            if (!name || name.length > 150) {
                return NextResponse.json(
                     { message: "Name menu wajib diisi (maksimal 150 karakter)"},
                     { status: 400}
                );
            }

            if(!/^[1-9]\d*$/.test(categoryId)) {
                return NextResponse.json(
                    { message: "kategori tidak valid"},
                    { status : 400}
                );
            }

            if(!Number.isFinite(price) || price <= 0 || price > 9999999999.99) {
                return NextResponse.json(
                    { message: "Harga menu harus lebih dari 0"},
                    { status: 400}
                );
            }

            const category = await prisma.category.findUnique({
                where: {
                    id: BigInt(categoryId),
                },
            });
            if (!category) {
                return NextResponse.json(
                    {message: "Kategori tidak ditemukan"},
                    {status: 400}
                );
            }

            const menu = await prisma.menu.create({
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
            return NextResponse.json(
                {
                   id:menu.id.toString(),
                   name: menu.name,
                   price: Number(menu.price),
                   isActive: menu.isActive,
                   categoryId: menu.categoryId.toString(),
                   category: {
                    id: menu.category.id.toString(),
                    name: menu.category.name,
                   }, 
                },
                {status: 201}
            );
    } catch (error) {
        console.error("POST MENUS ERROR: ", error)

        return NextResponse.json(
            { message: "Gagal menambahkan menu"},
            { status: 500}
        )
    }
}