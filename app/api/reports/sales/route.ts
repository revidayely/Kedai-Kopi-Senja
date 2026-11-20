import { connection, NextResponse } from "next/server";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { getSalesReport, parseSalesDateRange } from "@/app/lib/sales-report";
import { createSalesPdf, createSalesSpreadsheet } from "@/app/lib/sales-report-export";

export async function GET(request: Request) {
  await connection();

  try {
    const authorization = await authorizeApiRequest(["manager"]);
    if ("response" in authorization) return authorization.response;

    const url = new URL(request.url);
    const range = parseSalesDateRange(url.searchParams.get("from"), url.searchParams.get("to"));
    const format = url.searchParams.get("format");

    if (!range) {
      return NextResponse.json(
        { message: "Rentang tanggal laporan tidak valid" },
        { status: 400 }
      );
    }

    if (format !== "pdf" && format !== "xlsx") {
      return NextResponse.json(
        { message: "Format laporan tidak didukung. Pilih pdf atau xlsx." },
        { status: 400 }
      );
    }

    const report = await getSalesReport(range);
    const filename = `laporan-penjualan-${range.startDate}-${range.endDate}`;

    if (format === "xlsx") {
      const buffer = await createSalesSpreadsheet(report, range);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = await createSalesPdf(report, range);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET SALES REPORT ERROR:", error);
    return NextResponse.json(
      { message: "Gagal membuat laporan penjualan" },
      { status: 500 }
    );
  }
}
