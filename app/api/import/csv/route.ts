import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

type ImportType = "ingredients" | "menus" | "recipes";
type Field =
  | "code"
  | "name"
  | "category"
  | "price"
  | "isActive"
  | "unit"
  | "stock"
  | "costPerUnit"
  | "menuCode"
  | "menuName"
  | "ingredientName"
  | "quantity";

type CsvRow = {
  rowNumber: number;
  values: Record<string, string>;
  error?: string;
};

type ParsedCsv = {
  rows: CsvRow[];
  headers: Set<Field>;
};

type RowFailure = {
  type: ImportType;
  row: number;
  message: string;
};

type RowNote = {
  type: ImportType;
  row: number;
  message: string;
};

const HEADER_ALIASES: Record<ImportType, Partial<Record<Field, string[]>>> = {
  ingredients: {
    name: ["name", "nama", "namabahan"],
    unit: ["unit", "satuan"],
    stock: ["stock", "stok", "stokawal"],
    costPerUnit: ["costperunit", "hargapersatuan", "hargamodal"],
  },
  menus: {
    code: ["kode", "code"],
    name: ["name", "nama", "namamenu"],
    category: ["category", "kategori"],
    price: ["price", "hargajual"],
    isActive: ["isactive", "aktif"],
  },
  recipes: {
    menuCode: ["kodemenu", "menucode"],
    menuName: ["menu", "namamenu"],
    ingredientName: ["ingredient", "namabahan"],
    quantity: ["quantity", "takaran"],
    unit: ["unit", "satuan"],
  },
};

const REQUIRED_FIELDS: Record<ImportType, Field[][]> = {
  ingredients: [["name"], ["unit"], ["stock"], ["costPerUnit"]],
  menus: [["name"], ["category"], ["price"]],
  recipes: [["ingredientName"], ["quantity"], ["unit"], ["menuCode", "menuName"]],
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const next = text[index + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        value += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"' && value.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(value.trim());
      value = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && next === "\n") index++;
      row.push(value.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  if (quoted) throw new Error("CSV memiliki tanda kutip yang belum ditutup");
  if (value !== "" || row.length > 0) {
    row.push(value.trim());
    if (row.some((cell) => cell !== "")) rows.push(row);
  }

  return rows;
}

function canonicalHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s_-]/g, "");
}

function parseDataCsv(csv: string, type: ImportType): ParsedCsv {
  if (!csv.trim()) throw new Error(`File CSV ${type} belum dipilih`);
  if (new TextEncoder().encode(csv).length > 2_000_000) {
    throw new Error(`File CSV ${type} melebihi batas 2 MB`);
  }

  const rows = parseCsv(csv);
  if (rows.length < 2) throw new Error(`CSV ${type} harus memiliki header dan minimal satu baris data`);

  const headerToField = new Map<string, Field>();
  const headers = new Set<Field>();
  for (const [index, rawHeader] of rows[0].entries()) {
    const header = canonicalHeader(rawHeader);
    if (!header) throw new Error(`Header kolom ${index + 1} di CSV ${type} kosong`);
    if (headerToField.has(header)) throw new Error(`Header "${rawHeader}" duplikat di CSV ${type}`);

    const field = (Object.keys(HEADER_ALIASES[type]) as Field[]).find((candidate) =>
      HEADER_ALIASES[type][candidate]?.includes(header)
    );
    if (field) {
      if (headers.has(field)) throw new Error(`Kolom "${rawHeader}" memiliki padanan header ganda`);
      headerToField.set(header, field);
      headers.add(field);
    }
  }

  for (const alternatives of REQUIRED_FIELDS[type]) {
    if (!alternatives.some((field) => headers.has(field))) {
      throw new Error(
        `CSV ${type} tidak memiliki kolom wajib: ${alternatives.join(" atau ")}`
      );
    }
  }

  const dataRows = rows.slice(1).map((cells, index): CsvRow => {
    if (cells.length !== rows[0].length) {
      return {
        rowNumber: index + 2,
        values: {},
        error: `Jumlah kolom ${cells.length} tidak sesuai dengan header (${rows[0].length} kolom)`,
      };
    }

    const values: Record<string, string> = {};
    for (const [columnIndex, rawHeader] of rows[0].entries()) {
      const field = headerToField.get(canonicalHeader(rawHeader));
      if (field) values[field] = cells[columnIndex];
    }
    return { rowNumber: index + 2, values };
  });

  return { rows: dataRows, headers };
}

function parseNumber(value: string | undefined, label: string): number {
  if (value === undefined || !/^-?\d+(?:\.\d+)?$/.test(value.trim())) {
    throw new Error(`${label} harus berupa angka yang valid`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} harus berupa angka yang valid`);
  return parsed;
}

function validateDecimalPlaces(value: number, label: string, maxDecimalPlaces: number): void {
  const text = String(value);
  const decimalIndex = text.indexOf(".");
  if (decimalIndex >= 0) {
    const decimalPlaces = text.length - decimalIndex - 1;
    if (decimalPlaces > maxDecimalPlaces) {
      throw new Error(`${label} maksimal memiliki ${maxDecimalPlaces} angka di belakang koma`);
    }
  }
}

function normalizeUnit(unit: string): { unit: string; multiplier: number } {
  const normalized = unit.trim().toLowerCase().replace(/\s/g, "");
  if (["kg", "kilogram", "kilograms"].includes(normalized)) return { unit: "g", multiplier: 1000 };
  if (["g", "gram", "grams"].includes(normalized)) return { unit: "g", multiplier: 1 };
  if (["l", "liter", "litre", "liters", "litres"].includes(normalized)) return { unit: "ml", multiplier: 1000 };
  if (["ml", "milliliter", "millilitre", "milliliters", "millilitres"].includes(normalized)) {
    return { unit: "ml", multiplier: 1 };
  }
  if (["pcs", "pc", "piece", "pieces", "buah"].includes(normalized)) return { unit: "pcs", multiplier: 1 };
  if (!unit.trim()) throw new Error("Satuan wajib diisi");
  return { unit: unit.trim(), multiplier: 1 };
}

function editDistanceAtMostOne(left: string, right: string): boolean {
  if (Math.abs(left.length - right.length) > 1) return false;
  let leftIndex = 0;
  let rightIndex = 0;
  let differences = 0;

  while (leftIndex < left.length && rightIndex < right.length) {
    if (left[leftIndex] === right[rightIndex]) {
      leftIndex++;
      rightIndex++;
      continue;
    }

    differences++;
    if (differences > 1) return false;
    if (left.length > right.length) leftIndex++;
    else if (right.length > left.length) rightIndex++;
    else {
      leftIndex++;
      rightIndex++;
    }
  }

  if (leftIndex < left.length || rightIndex < right.length) differences++;
  return differences <= 1;
}

function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findIngredientMatch<T extends { name: string }>(
  requestedName: string,
  ingredients: T[]
): { ingredient?: T; correctedName?: string; error?: string } {
  const exact = ingredients.filter(
    (ingredient) => normalizeName(ingredient.name) === normalizeName(requestedName)
  );
  if (exact.length === 1) return { ingredient: exact[0] };
  if (exact.length > 1) return { error: `Nama bahan "${requestedName}" cocok dengan beberapa data bahan` };

  const normalized = normalizeName(requestedName);
  if (normalized.length < 7) return { error: `Bahan "${requestedName}" tidak ditemukan di data bahan` };
  const closeMatches = ingredients.filter((ingredient) =>
    editDistanceAtMostOne(normalized, normalizeName(ingredient.name))
  );
  if (closeMatches.length === 1) {
    return { ingredient: closeMatches[0], correctedName: closeMatches[0].name };
  }
  if (closeMatches.length > 1) {
    return {
      error: `Nama bahan "${requestedName}" memiliki beberapa kemungkinan padanan: ${closeMatches
        .map((ingredient) => ingredient.name)
        .join(", ")}`,
    };
  }
  return { error: `Bahan "${requestedName}" tidak ditemukan di data bahan` };
}

function recipeQuantityInIngredientUnit(quantity: number, recipeUnit: string, ingredientUnit: string): number {
  const source = normalizeUnit(recipeUnit);
  const target = normalizeUnit(ingredientUnit);
  if (source.unit !== target.unit) {
    throw new Error(`Satuan resep "${recipeUnit}" tidak cocok dengan satuan bahan "${ingredientUnit}"`);
  }
  return (quantity * source.multiplier) / target.multiplier;
}

function menuCodeMappings(menuCsv: ParsedCsv): Map<string, string | null> {
  const mappings = new Map<string, string | null>();
  for (const row of menuCsv.rows) {
    const code = row.values.code?.trim();
    const name = row.values.name?.trim();
    if (!code || !name || row.error) continue;
    const existing = mappings.get(code);
    if (existing !== undefined && existing !== name) mappings.set(code, null);
    else mappings.set(code, name);
  }
  return mappings;
}

export async function POST(request: Request) {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const body = await request.json();
    const type = String(body.type ?? "");
    if (!["ingredients", "menus", "recipes", "all"].includes(type)) {
      return NextResponse.json({ message: "Jenis CSV tidak valid" }, { status: 400 });
    }

    const results: Record<ImportType, { succeeded: number[]; skipped: number[] }> = {
      ingredients: { succeeded: [], skipped: [] },
      menus: { succeeded: [], skipped: [] },
      recipes: { succeeded: [], skipped: [] },
    };
    const failed: RowFailure[] = [];
    const notes: RowNote[] = [];
    const parsed: Partial<Record<ImportType, ParsedCsv>> = {};

    if (type === "all") {
      parsed.ingredients = parseDataCsv(String(body.ingredientsCsv ?? ""), "ingredients");
      parsed.menus = parseDataCsv(String(body.menusCsv ?? ""), "menus");
      parsed.recipes = parseDataCsv(String(body.recipesCsv ?? ""), "recipes");
    } else {
      parsed[type as ImportType] = parseDataCsv(String(body.csv ?? ""), type as ImportType);
      if (type === "recipes" && typeof body.menuCsv === "string" && body.menuCsv.trim()) {
        parsed.menus = parseDataCsv(body.menuCsv, "menus");
      }
    }

    if (
      type === "recipes" &&
      parsed.recipes?.headers.has("menuCode") &&
      !parsed.recipes.headers.has("menuName") &&
      !parsed.menus
    ) {
      throw new Error("CSV resep berbasis kode menu memerlukan file menu.csv");
    }

    const typesToProcess: ImportType[] =
      type === "all" ? ["ingredients", "menus", "recipes"] : [type as ImportType];
    const menuCodes = parsed.menus ? menuCodeMappings(parsed.menus) : new Map<string, string | null>();
    let ingredientList = await prisma.ingredient.findMany({
      select: { id: true, name: true, unit: true },
    });
    const seenMenuCodes = new Set<string>();

    for (const currentType of typesToProcess) {
      const current = parsed[currentType];
      if (!current) continue;

      if (currentType === "recipes") {
        ingredientList = await prisma.ingredient.findMany({
          select: { id: true, name: true, unit: true },
        });
      }

      for (const csvRow of current.rows) {
        const rowNumber = csvRow.rowNumber;
        try {
          if (csvRow.error) throw new Error(csvRow.error);
          const data = csvRow.values;

          if (currentType === "ingredients") {
            const name = data.name?.trim() ?? "";
            const sourceUnit = data.unit?.trim() ?? "";
            const stockInput = parseNumber(data.stock, "Stok awal");
            const costInput = parseNumber(data.costPerUnit, "Harga per satuan");
            const normalizedUnit = normalizeUnit(sourceUnit);
            const stock = stockInput * normalizedUnit.multiplier;
            const costPerUnit = costInput / normalizedUnit.multiplier;

            if (!name) throw new Error("Nama bahan wajib diisi");
            if (name.length > 150) throw new Error("Nama bahan maksimal 150 karakter");
            if (stockInput < 0 || stock > 999999999.999) throw new Error("Stok awal di luar batas yang didukung");
            if (costInput < 0 || costPerUnit > 9999999999.99) throw new Error("Harga per satuan di luar batas yang didukung");
            validateDecimalPlaces(stock, "Stok awal", 3);
            validateDecimalPlaces(costPerUnit, "Harga per satuan", 2);

            const outcome = await prisma.$transaction(async (transaction) => {
              const existing = await transaction.ingredient.findFirst({ where: { name } });
              if (existing) return "skipped" as const;

              const ingredient = await transaction.ingredient.create({
                data: { name, unit: normalizedUnit.unit, stock, minimumStock: 0, costPerUnit },
              });
              if (stock > 0) {
                await transaction.stockMovement.create({
                  data: {
                    ingredientId: ingredient.id,
                    userId: BigInt(authorization.user.id),
                    type: "in",
                    quantity: stock,
                    note: "Stok awal dari import CSV",
                  },
                });
              }
              return "created" as const;
            });
            if (outcome === "skipped") results.ingredients.skipped.push(rowNumber);
            else results.ingredients.succeeded.push(rowNumber);
          }

          if (currentType === "menus") {
            const code = data.code?.trim() ?? "";
            const name = data.name?.trim() ?? "";
            const categoryName = data.category?.trim() ?? "";
            const price = parseNumber(data.price, "Harga jual");
            const isActiveValue = data.isActive?.trim().toLowerCase();
            if (isActiveValue && !["true", "false", "1", "0", "ya", "tidak"].includes(isActiveValue)) {
              throw new Error("Status aktif hanya boleh bernilai true/false, 1/0, atau ya/tidak");
            }
            const isActive = !["false", "0", "tidak"].includes(isActiveValue ?? "");

            if (!name) throw new Error("Nama menu wajib diisi");
            if (name.length > 150) throw new Error("Nama menu maksimal 150 karakter");
            if (!categoryName) throw new Error("Kategori menu wajib diisi");
            if (price <= 0 || price > 9999999999.99) throw new Error("Harga jual harus lebih dari 0 dan dalam batas yang didukung");
            validateDecimalPlaces(price, "Harga jual", 2);
            if (code && seenMenuCodes.has(code)) throw new Error(`Kode menu "${code}" duplikat di file`);
            if (code) seenMenuCodes.add(code);

            const outcome = await prisma.$transaction(async (transaction) => {
              const existingMenus = await transaction.menu.findMany({ where: { name } });
              if (existingMenus.length > 0) return "skipped" as const;

              const categories = await transaction.category.findMany({ where: { name: categoryName } });
              if (categories.length === 0) throw new Error(`Kategori "${categoryName}" belum terdaftar; buat kategori terlebih dahulu`);
              if (categories.length > 1) throw new Error(`Nama kategori "${categoryName}" terdaftar lebih dari sekali`);

              await transaction.menu.create({
                data: { name, categoryId: categories[0].id, price, isActive },
              });
              return "created" as const;
            });
            if (outcome === "skipped") results.menus.skipped.push(rowNumber);
            else results.menus.succeeded.push(rowNumber);
          }

          if (currentType === "recipes") {
            const code = data.menuCode?.trim() ?? "";
            const menuName = data.menuName?.trim() || (code ? menuCodes.get(code) ?? "" : "");
            const ingredientName = data.ingredientName?.trim() ?? "";
            const quantity = parseNumber(data.quantity, "Takaran");
            const recipeUnit = data.unit?.trim() ?? "";

            if (!menuName) {
              if (code && menuCodes.has(code) && menuCodes.get(code) === null) {
                throw new Error(`Kode menu "${code}" muncul lebih dari sekali dengan nama berbeda di menu.csv`);
              }
              throw new Error(
                code
                  ? `Kode menu "${code}" tidak ditemukan di menu.csv; unggah ketiga CSV bersama atau sertakan menu.csv`
                  : "Nama menu wajib diisi"
              );
            }
            if (!ingredientName) throw new Error("Nama bahan wajib diisi");
            if (quantity <= 0 || quantity > 999999999.999) throw new Error("Takaran harus lebih dari 0 dan dalam batas yang didukung");
            if (!recipeUnit) throw new Error("Satuan takaran wajib diisi");

            const match = findIngredientMatch(ingredientName, ingredientList);
            if (!match.ingredient) throw new Error(match.error ?? `Bahan "${ingredientName}" tidak ditemukan`);
            const ingredient = match.ingredient;
            const storedQuantity = recipeQuantityInIngredientUnit(quantity, recipeUnit, ingredient.unit);
            validateDecimalPlaces(storedQuantity, "Takaran", 3);

            await prisma.$transaction(async (transaction) => {
              const menus = await transaction.menu.findMany({
                where: { name: menuName, deletedAt: null },
              });
              if (menus.length === 0) throw new Error(`Menu "${menuName}" tidak ditemukan atau sudah dihapus`);
              if (menus.length > 1) throw new Error(`Nama menu "${menuName}" tidak unik; resep tidak dapat dipasangkan dengan aman`);

              await transaction.recipe.upsert({
                where: {
                  menuId_ingredientId: {
                    menuId: menus[0].id,
                    ingredientId: ingredient.id,
                  },
                },
                create: {
                  menuId: menus[0].id,
                  ingredientId: ingredient.id,
                  quantity: storedQuantity,
                },
                update: { quantity: storedQuantity },
              });
            });
            results.recipes.succeeded.push(rowNumber);
            if (match.correctedName) {
              notes.push({
                type: "recipes",
                row: rowNumber,
                message: `"${ingredientName}" dicocokkan dengan bahan terdaftar "${match.correctedName}"`,
              });
            }
          }
        } catch (error) {
          failed.push({
            type: currentType,
            row: rowNumber,
            message: error instanceof Error ? error.message : "Gagal memproses baris",
          });
        }
      }
    }

    const succeededCount = Object.values(results).reduce((total, result) => total + result.succeeded.length, 0);
    const skippedCount = Object.values(results).reduce((total, result) => total + result.skipped.length, 0);
    return NextResponse.json({
      message: `Import selesai: ${succeededCount} berhasil, ${skippedCount} dilewati, ${failed.length} gagal`,
      results,
      failed,
      notes,
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.startsWith("CSV ") ||
      error.message.startsWith("File CSV") ||
      error.message.startsWith("Header") ||
      error.message.startsWith("Kolom")
    )) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("IMPORT CSV ERROR:", error);
    return NextResponse.json({ message: "Gagal memproses CSV" }, { status: 500 });
  }
}
