import { NextResponse } from "next/server";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { fetchSupplierPriceFeed, syncSupplierPrices } from "@/app/lib/supplier-sync";

export async function POST() {
  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    let feed;
    try {
      feed = await fetchSupplierPriceFeed();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const isConfigurationError = message.includes("belum dikonfigurasi") ||
        message.includes("Konfigurasi alamat");

      return NextResponse.json({
        available: false,
        message: isConfigurationError
          ? message
          : "Layanan supplier sedang tidak tersedia. Harga terakhir yang tersimpan tetap digunakan.",
      });
    }

    return NextResponse.json(await syncSupplierPrices(feed));
  } catch (error) {
    console.error("SUPPLIER PRICE SYNC ERROR:", error);
    return NextResponse.json(
      { message: "Gagal menyinkronkan harga supplier" },
      { status: 500 }
    );
  }
}
