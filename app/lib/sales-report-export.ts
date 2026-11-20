import { Buffer } from "node:buffer";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

export type SalesReportExportRange = {
  startDate: string;
  endDate: string;
};

export type SalesReportExport = {
  orders: Array<{
    id: string;
    tableNumber: string;
    status: string;
    paymentMethod: string;
    subtotal: number;
    serviceCharge: number;
    taxAmount: number;
    total: number;
    createdAt: Date;
    cashierName: string;
  }>;
  menuSales: Array<{
    menuId: string;
    menuName: string;
    quantity: number;
    revenue: number;
    hpp: number;
    grossProfit: number;
    marginPercent: number;
  }>;
  lowStockIngredients: Array<{
    id: string;
    name: string;
    unit: string;
    stock: number;
    minimumStock: number;
  }>;
  summary: {
    orderCount: number;
    completedCount: number;
    cancelledCount: number;
    subtotal: number;
    serviceCharge: number;
    taxAmount: number;
    revenue: number;
    grossProfit: number;
  };
};

const paymentLabels: Record<string, string> = {
  cash: "Tunai",
  qris: "QRIS",
  card: "Kartu",
};

const statusLabels: Record<string, string> = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const currencyFormat = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function createSalesSpreadsheet(
  report: SalesReportExport,
  range: SalesReportExportRange
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Kedai Kopi Senja";
  workbook.subject = "Laporan penjualan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Transaksi", {
    views: [{ state: "frozen", ySplit: 10 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  sheet.columns = [
    { key: "order", width: 18 },
    { key: "date", width: 22 },
    { key: "cashier", width: 28 },
    { key: "table", width: 12 },
    { key: "payment", width: 18 },
    { key: "status", width: 18 },
    { key: "subtotal", width: 18 },
    { key: "service", width: 18 },
    { key: "tax", width: 18 },
    { key: "total", width: 22 },
  ];

  sheet.mergeCells("A1:J1");
  sheet.getCell("A1").value = "LAPORAN PENJUALAN - KEDAI KOPI SENJA";
  sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FF17365D" } };
  sheet.getCell("A2").value = "Periode";
  sheet.getCell("B2").value = `${range.startDate} sampai ${range.endDate}`;
  [
    ["Subtotal", report.summary.subtotal],
    ["Service 5%", report.summary.serviceCharge],
    ["Pajak 10%", report.summary.taxAmount],
    ["Omzet total", report.summary.revenue],
    ["Jumlah transaksi", report.summary.orderCount],
    ["Laba kotor berdasarkan HPP snapshot", report.summary.grossProfit],
  ].forEach(([label, value], index) => {
    const row = index + 3;
    sheet.getCell(`A${row}`).value = label as string;
    sheet.getCell(`B${row}`).value = value as number;
    if (typeof value === "number" && index < 4 || index === 5) {
      sheet.getCell(`B${row}`).numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';
    }
  });

  const headerRow = sheet.getRow(10);
  headerRow.values = [
    "Nomor Pesanan",
    "Tanggal",
    "Kasir",
    "Meja",
    "Pembayaran",
    "Status",
    "Subtotal",
    "Service 5%",
    "Pajak 10%",
    "Total",
  ];
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF17365D" },
  };
  headerRow.alignment = { vertical: "middle" };

  for (const order of report.orders) {
    sheet.addRow({
      order: `CS-${order.id.padStart(6, "0")}`,
      date: dateTimeFormat.format(order.createdAt),
      cashier: order.cashierName,
      table: order.tableNumber,
      payment: paymentLabels[order.paymentMethod] ?? order.paymentMethod,
      status: statusLabels[order.status] ?? order.status,
      subtotal: order.subtotal,
      service: order.serviceCharge,
      tax: order.taxAmount,
      total: order.total,
    });
  }

  for (const column of ["subtotal", "service", "tax", "total"]) {
    sheet.getColumn(column).numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';
  }
  sheet.autoFilter = {
    from: "A10",
    to: `J${Math.max(sheet.rowCount, 10)}`,
  };

  const menuSheet = workbook.addWorksheet("Penjualan per Menu", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  menuSheet.columns = [
    { header: "Menu", key: "menu", width: 30 },
    { header: "Terjual", key: "quantity", width: 14 },
    { header: "Penjualan", key: "revenue", width: 20 },
    { header: "HPP snapshot", key: "hpp", width: 20 },
    { header: "Laba kotor", key: "grossProfit", width: 20 },
    { header: "Margin %", key: "margin", width: 14 },
  ];
  for (const item of report.menuSales) {
    menuSheet.addRow({
      menu: item.menuName,
      quantity: item.quantity,
      revenue: item.revenue,
      hpp: item.hpp,
      grossProfit: item.grossProfit,
      margin: item.marginPercent,
    });
  }
  for (const column of ["revenue", "hpp", "grossProfit"]) {
    menuSheet.getColumn(column).numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';
  }
  menuSheet.getColumn("margin").numFmt = '0.00"%"';
  menuSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  menuSheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF17365D" },
  };
  menuSheet.autoFilter = {
    from: "A1",
    to: `F${Math.max(menuSheet.rowCount, 1)}`,
  };

  const stockSheet = workbook.addWorksheet("Stok Menipis", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  stockSheet.columns = [
    { header: "Bahan", key: "name", width: 32 },
    { header: "Stok saat ini", key: "stock", width: 20 },
    { header: "Stok minimum", key: "minimumStock", width: 20 },
    { header: "Satuan", key: "unit", width: 14 },
  ];
  for (const ingredient of report.lowStockIngredients) {
    stockSheet.addRow({
      name: ingredient.name,
      stock: ingredient.stock,
      minimumStock: ingredient.minimumStock,
      unit: ingredient.unit,
    });
  }
  stockSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  stockSheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF17365D" },
  };
  stockSheet.autoFilter = {
    from: "A1",
    to: `D${Math.max(stockSheet.rowCount, 1)}`,
  };

  return workbook.xlsx.writeBuffer();
}

export function createSalesPdf(
  report: SalesReportExport,
  range: SalesReportExportRange
) {
  return new Promise<Buffer>((resolve, reject) => {
    const pdf = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 36,
      bufferPages: true,
      info: { Title: "Laporan Penjualan Kedai Kopi Senja" },
    });
    const chunks: Buffer[] = [];

    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);

    pdf.font("Helvetica-Bold").fontSize(17).fillColor("#17365D")
      .text("Laporan Penjualan - Kedai Kopi Senja");
    pdf.moveDown(0.35);
    pdf.font("Helvetica").fontSize(9).fillColor("#334155")
      .text(`Periode: ${range.startDate} sampai ${range.endDate}`);
    pdf.text(`Omzet (tidak termasuk pesanan dibatalkan): ${currencyFormat.format(report.summary.revenue)}`);
    pdf.text(`Transaksi: ${report.summary.orderCount}  |  Selesai: ${report.summary.completedCount}  |  Dibatalkan: ${report.summary.cancelledCount}`);
    pdf.moveDown(1);

    const left = pdf.page.margins.left;
    const contentWidth = pdf.page.width - left - pdf.page.margins.right;
    const rowHeight = 24;
    let y = pdf.y;

    function drawTable(
      title: string,
      columns: Array<{ title: string; weight: number }>,
      rows: string[][]
    ) {
      if (y + rowHeight * 2 > pdf.page.height - pdf.page.margins.bottom) {
        pdf.addPage();
        y = pdf.page.margins.top;
      }
      pdf.font("Helvetica-Bold").fontSize(11).fillColor("#17365D")
        .text(title, left, y);
      y += 20;
      const totalWeight = columns.reduce((sum, column) => sum + column.weight, 0);
      const widths = columns.map((column) => contentWidth * column.weight / totalWeight);

      function drawHeader() {
      pdf.rect(left, y, contentWidth, rowHeight).fill("#EAF0F6");
      pdf.font("Helvetica-Bold").fontSize(8).fillColor("#17365D");
      let x = left;
      columns.forEach((column, index) => {
        pdf.text(column.title, x + 4, y + 7, {
          width: widths[index] - 8,
          height: 12,
          lineBreak: false,
          ellipsis: true,
        });
        x += widths[index];
      });
      y += rowHeight;
      }

      drawHeader();
      rows.forEach((values, rowIndex) => {
        if (y + rowHeight > pdf.page.height - pdf.page.margins.bottom) {
          pdf.addPage();
          y = pdf.page.margins.top;
          pdf.font("Helvetica-Bold").fontSize(11).fillColor("#17365D")
            .text(title, left, y);
          y += 20;
          drawHeader();
        }

        if (rowIndex % 2 === 1) {
          pdf.rect(left, y, contentWidth, rowHeight).fill("#F8FAFC");
        }
        pdf.font("Helvetica").fontSize(8).fillColor("#334155");
        let x = left;
        values.forEach((value, columnIndex) => {
          pdf.text(value, x + 4, y + 7, {
            width: widths[columnIndex] - 8,
            height: 12,
            lineBreak: false,
            ellipsis: true,
          });
          x += widths[columnIndex];
        });
        pdf.strokeColor("#E2E8F0").lineWidth(0.4)
          .moveTo(left, y + rowHeight)
          .lineTo(left + contentWidth, y + rowHeight)
          .stroke();
        y += rowHeight;
      });
      y += 16;
    }

    drawTable("Penjualan per menu", [
      { title: "Menu", weight: 1.5 },
      { title: "Terjual", weight: 0.55 },
      { title: "Penjualan", weight: 1 },
      { title: "HPP", weight: 1 },
      { title: "Laba kotor", weight: 1 },
      { title: "Margin", weight: 0.6 },
    ], report.menuSales.map((item) => [
      item.menuName,
      String(item.quantity),
      currencyFormat.format(item.revenue),
      currencyFormat.format(item.hpp),
      currencyFormat.format(item.grossProfit),
      `${item.marginPercent.toLocaleString("id-ID")}%`,
    ]));

    drawTable("Bahan baku menipis", [
      { title: "Bahan", weight: 1.5 },
      { title: "Stok saat ini", weight: 1 },
      { title: "Stok minimum", weight: 1 },
      { title: "Satuan", weight: 0.6 },
    ], report.lowStockIngredients.map((item) => [
      item.name,
      item.stock.toLocaleString("id-ID"),
      item.minimumStock.toLocaleString("id-ID"),
      item.unit,
    ]));

    drawTable("Rincian transaksi", [
      { title: "Nomor Pesanan", weight: 1.2 },
      { title: "Tanggal", weight: 1.2 },
      { title: "Kasir", weight: 1.1 },
      { title: "Pembayaran", weight: 0.8 },
      { title: "Subtotal", weight: 1 },
      { title: "Service", weight: 0.8 },
      { title: "Pajak", weight: 0.8 },
      { title: "Total", weight: 1 },
      { title: "Status", weight: 0.8 },
    ], report.orders.map((order) => [
      `CS-${order.id.padStart(6, "0")}`,
      dateTimeFormat.format(order.createdAt),
      order.cashierName,
      paymentLabels[order.paymentMethod] ?? order.paymentMethod,
      currencyFormat.format(order.subtotal),
      currencyFormat.format(order.serviceCharge),
      currencyFormat.format(order.taxAmount),
      currencyFormat.format(order.total),
      statusLabels[order.status] ?? order.status,
    ]));

    const pageRange = pdf.bufferedPageRange();
    for (let index = 0; index < pageRange.count; index += 1) {
      pdf.switchToPage(pageRange.start + index);
      pdf.font("Helvetica").fontSize(8).fillColor("#64748B")
        .text(`Halaman ${index + 1} dari ${pageRange.count}`, 0, pdf.page.height - 24, {
          align: "center",
        });
    }

    pdf.end();
  });
}
