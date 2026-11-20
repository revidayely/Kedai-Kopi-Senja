import "server-only";

import { prisma } from "@/app/lib/prisma";

const SUPPLIER_BASE_URL =
  "https://ukksmkn1katapang.next-it.co.id/kafe";
const SUPPLIER_HOST = "ukksmkn1katapang.next-it.co.id";
const MAX_SUPPLIER_ITEMS = 500;

type SupplierPriceItem = {
  code: string;
  name: string;
  unit: "g" | "ml" | "pcs";
  price: number;
};

export type SupplierPriceFeed = {
  updatedAt: Date;
  items: SupplierPriceItem[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSupplierDate(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const utcDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(utcDate.getTime()) || utcDate.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return new Date(`${value}T00:00:00.000+07:00`);
}

function normalizeUnit(value: string) {
  const unit = value.trim().toLowerCase();
  if (unit === "gram" || unit === "grams") return "g";
  if (unit === "milliliter" || unit === "millilitre") return "ml";
  if (unit === "piece" || unit === "pieces" || unit === "buah") return "pcs";
  return unit;
}

function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function parseSupplierPriceFeed(payload: unknown): SupplierPriceFeed | null {
  if (!isRecord(payload) || !Array.isArray(payload.data) || payload.data.length > MAX_SUPPLIER_ITEMS) {
    return null;
  }

  const updatedAt = parseSupplierDate(payload.diperbarui);
  if (!updatedAt) return null;

  const seenCodes = new Set<string>();
  const items: SupplierPriceItem[] = [];

  for (const rawItem of payload.data) {
    if (!isRecord(rawItem)) return null;

    const code = typeof rawItem.kode === "string" ? rawItem.kode.trim() : "";
    const name = typeof rawItem.nama === "string" ? rawItem.nama.trim() : "";
    const unit = typeof rawItem.satuan_dasar === "string"
      ? normalizeUnit(rawItem.satuan_dasar)
      : "";
    const price = rawItem.harga_per_satuan;

    if (
      !code ||
      code.length > 50 ||
      !name ||
      name.length > 150 ||
      seenCodes.has(code) ||
      (unit !== "g" && unit !== "ml" && unit !== "pcs") ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 9999999999.99
    ) {
      return null;
    }

    seenCodes.add(code);
    items.push({ code, name, unit, price });
  }

  return { updatedAt, items };
}

function getSupplierEndpoint() {
  const configuredBase = process.env.LAYANAN_URL?.trim() || SUPPLIER_BASE_URL;
  const base = new URL(configuredBase);

  if (
    base.protocol !== "https:" ||
    base.hostname !== SUPPLIER_HOST ||
    base.pathname.replace(/\/+$/, "") !== "/kafe" ||
    base.search ||
    base.hash
  ) {
    throw new Error("Konfigurasi alamat layanan supplier tidak valid");
  }

  return new URL(`${base.pathname.replace(/\/+$/, "")}/harga-bahan`, base.origin);
}

export async function fetchSupplierPriceFeed(): Promise<SupplierPriceFeed> {
  const apiKey = process.env.LAYANAN_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Kunci layanan supplier belum dikonfigurasi");
  }

  const response = await fetch(getSupplierEndpoint(), {
    method: "GET",
    headers: {
      Accept: "application/json",
      "X-API-Key": apiKey,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error("Layanan supplier tidak tersedia");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Respons layanan supplier tidak valid");
  }

  const feed = parseSupplierPriceFeed(payload);
  if (!feed || feed.items.length === 0) {
    throw new Error("Data harga dari layanan supplier tidak valid");
  }

  return feed;
}

export async function syncSupplierPrices(feed: SupplierPriceFeed) {
  const ingredients = await prisma.ingredient.findMany({
    select: {
      id: true,
      name: true,
      unit: true,
      supplierCode: true,
      costPerUnit: true,
      supplierPrices: {
        orderBy: { fetchedAt: "desc" },
        take: 1,
        select: { pricePerUnit: true, supplierUpdatedAt: true },
      },
    },
  });
  const supplierCodeOwners = new Map(
    ingredients
      .filter((ingredient) => ingredient.supplierCode)
      .map((ingredient) => [ingredient.supplierCode!, ingredient])
  );
  const matches: Array<{
    item: SupplierPriceItem;
    ingredient: (typeof ingredients)[number];
  }> = [];
  const unmatched: Array<{ code: string; name: string; reason: string }> = [];
  const claimedIngredientIds = new Set<string>();

  for (const item of feed.items) {
    let ingredient = supplierCodeOwners.get(item.code);

    if (!ingredient) {
      const candidates = ingredients.filter(
        (candidate) =>
          normalizeName(candidate.name) === normalizeName(item.name) &&
          normalizeUnit(candidate.unit) === item.unit
      );

      if (candidates.length === 1) {
        ingredient = candidates[0];
      } else {
        const nameExists = ingredients.some(
          (candidate) => normalizeName(candidate.name) === normalizeName(item.name)
        );
        unmatched.push({
          code: item.code,
          name: item.name,
          reason: candidates.length > 1
            ? "Nama bahan cocok dengan lebih dari satu bahan lokal"
            : nameExists
              ? "Satuan bahan tidak cocok dengan satuan dasar API"
              : "Bahan belum terdaftar di aplikasi",
        });
        continue;
      }
    }

    if (normalizeUnit(ingredient.unit) !== item.unit) {
      unmatched.push({
        code: item.code,
        name: item.name,
        reason: "Satuan bahan tidak cocok dengan satuan dasar API",
      });
      continue;
    }

    const ingredientId = ingredient.id.toString();
    if (claimedIngredientIds.has(ingredientId)) {
      unmatched.push({
        code: item.code,
        name: item.name,
        reason: "Lebih dari satu kode supplier cocok dengan bahan yang sama",
      });
      continue;
    }

    claimedIngredientIds.add(ingredientId);
    matches.push({ item, ingredient });
  }

  const changes = await prisma.$transaction(async (transaction) => {
    let updated = 0;
    let unchanged = 0;

    for (const { item, ingredient } of matches) {
      const price = Math.round((item.price + Number.EPSILON) * 100) / 100;
      const previous = ingredient.supplierPrices[0];
      const priceChanged = Number(ingredient.costPerUnit) !== price;
      const historyChanged =
        !previous ||
        Number(previous.pricePerUnit) !== price ||
        previous.supplierUpdatedAt?.getTime() !== feed.updatedAt.getTime();

      if (priceChanged || ingredient.supplierCode !== item.code) {
        await transaction.ingredient.update({
          where: { id: ingredient.id },
          data: { costPerUnit: price, supplierCode: item.code },
        });
      }

      if (historyChanged) {
        await transaction.supplierPrice.create({
          data: {
            ingredientId: ingredient.id,
            pricePerUnit: price,
            supplierUpdatedAt: feed.updatedAt,
          },
        });
      }

      if (priceChanged) updated += 1;
      else unchanged += 1;
    }

    return { updated, unchanged };
  });

  return {
    available: true as const,
    updatedAt: feed.updatedAt.toISOString(),
    matched: matches.length,
    ...changes,
    unmatched,
  };
}
