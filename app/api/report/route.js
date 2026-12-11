import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import ExcelJS from "exceljs";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { read } from "@/lib/db";
import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function loadLogoBuffer(filename) {
  try {
    return await fs.readFile(path.join(process.cwd(), "public", "images", "logo", filename));
  } catch {
    return null;
  }
}

function buildReportData(db, params, preparedBy = "admin") {
  const statusFilter = params.get("status") || "all";
  const typeFilter = params.get("type") || "all";
  const from = params.get("from") || "";
  const to = params.get("to") || "";

  const orders = [...db.orders].reverse().filter((o) => {
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    if (typeFilter !== "all" && o.type !== typeFilter) return false;
    const day = new Date(o.at).toISOString().slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });

  const nonCancelled = orders.filter((o) => o.status !== "cancelled");
  const completed = orders.filter((o) => o.status === "done");
  const grossSales = nonCancelled.reduce((s, o) => s + o.total, 0);
  const completedRevenue = completed.reduce((s, o) => s + o.total, 0);
  const avgOrder = completed.length ? Math.round(completedRevenue / completed.length) : 0;

  const menuById = new Map(db.menu.map((m) => [m.id, m]));
  const dishSales = new Map();
  const catSales = new Map();

  for (const o of nonCancelled) {
    for (const item of o.items || []) {
      const rev = item.price * item.qty;
      const prev = dishSales.get(item.id) || { id: item.id, name: item.name, qty: 0, rev: 0 };
      prev.qty += item.qty;
      prev.rev += rev;
      dishSales.set(item.id, prev);

      const cat = menuById.get(item.id)?.cat || "Other";
      catSales.set(cat, (catSales.get(cat) || 0) + rev);
    }
  }

  const topDishes = [...dishSales.values()].sort((a, b) => b.qty - a.qty);
  const categoryBreakdown = [...catSales.entries()]
    .map(([category, revenue]) => ({
      category,
      revenue,
      sharePct: grossSales ? Math.round((revenue / grossSales) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const custMap = new Map();
  for (const o of orders) {
    const key = (o.phone || o.name || "unknown").trim();
    const prev = custMap.get(key) || {
      name: o.name,
      phone: o.phone,
      orders: 0,
      spent: 0,
      lastAt: o.at,
      preferred: o.type,
    };
    prev.orders += 1;
    if (o.status !== "cancelled") prev.spent += o.total;
    if (new Date(o.at) > new Date(prev.lastAt)) {
      prev.lastAt = o.at;
      prev.name = o.name;
      prev.preferred = o.type;
    }
    custMap.set(key, prev);
  }
  const customers = [...custMap.values()].sort((a, b) => b.spent - a.spent);

  const menuWithStats = db.menu.map((m) => {
    const st = dishSales.get(m.id);
    return {
      ...m,
      unitsSold: st?.qty || 0,
      revenue: st?.rev || 0,
    };
  });

  return {
    meta: {
      restaurant: "Gursha Ethiopian Restaurant",
      address: db.settings.address,
      hours: db.settings.hours,
      phone: db.settings.phone,
      preparedBy,
      generatedAt: new Date().toISOString(),
      filters: { status: statusFilter, type: typeFilter, from: from || "All", to: to || "All" },
    },
    summary: {
      totalOrders: orders.length,
      activeOrders: orders.filter((o) => ["new", "cooking", "ready"].includes(o.status)).length,
      completedOrders: completed.length,
      cancelledOrders: orders.filter((o) => o.status === "cancelled").length,
      pickupOrders: orders.filter((o) => o.type !== "delivery").length,
      deliveryOrders: orders.filter((o) => o.type === "delivery").length,
      grossSales,
      completedRevenue,
      averageOrderValue: avgOrder,
      menuTotal: db.menu.length,
      menuAvailable: db.menu.filter((m) => m.available).length,
      customerCount: customers.length,
    },
    topDishes,
    categoryBreakdown,
    orders,
    menu: menuWithStats,
    customers,
  };
}

const THIN_BORDER = {
  top: { style: "thin", color: { argb: "FFDDD8CA" } },
  left: { style: "thin", color: { argb: "FFDDD8CA" } },
  bottom: { style: "thin", color: { argb: "FFDDD8CA" } },
  right: { style: "thin", color: { argb: "FFDDD8CA" } },
};

function styleRangeBorder(row, fromCol, toCol, fillArgb = null) {
  for (let c = fromCol; c <= toCol; c++) {
    const cell = row.getCell(c);
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: "middle", wrapText: true };
    if (fillArgb) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillArgb } };
    }
  }
}

function addExcelLetterhead(ws, wb, logoId, colCount, sheetTitle, report) {
  const lastColLetter = ws.getColumn(colCount).letter;

  // Rows 1..3: Deep Emerald Company Banner + Logo
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 20;
  ws.getRow(4).height = 22;

  for (let r = 1; r <= 3; r++) {
    for (let c = 1; c <= colCount; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E2F25" } };
      if (r === 3) {
        cell.border = { bottom: { style: "thick", color: { argb: "FFF0B429" } } };
      }
    }
  }

  const startTextCol = colCount >= 3 ? "B" : "A";
  ws.mergeCells(`${startTextCol}1:${lastColLetter}1`);
  const c1 = ws.getCell(`${startTextCol}1`);
  c1.value = "GURSHA ETHIOPIAN RESTAURANT";
  c1.font = { bold: true, size: 15, color: { argb: "FFF0B429" } };
  c1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  ws.mergeCells(`${startTextCol}2:${lastColLetter}2`);
  const c2 = ws.getCell(`${startTextCol}2`);
  c2.value = sheetTitle;
  c2.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  c2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  ws.mergeCells(`${startTextCol}3:${lastColLetter}3`);
  const c3 = ws.getCell(`${startTextCol}3`);
  c3.value = `${report.meta.address} · ${report.meta.phone} · ${report.meta.hours}`;
  c3.font = { size: 9, color: { argb: "FFCFE0D7" } };
  c3.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  if (logoId !== null) {
    ws.addImage(logoId, {
      tl: { col: 0.15, row: 0.12 },
      ext: { width: 52, height: 58 },
    });
  }

  // Row 4: Report metadata bar
  ws.mergeCells(`A4:${lastColLetter}4`);
  const metaCell = ws.getCell("A4");
  metaCell.value = `Generated: ${new Date(report.meta.generatedAt).toLocaleString()}   |   Prepared By: ${report.meta.preparedBy}   |   Filter: ${report.meta.filters.status} / ${report.meta.filters.type}   |   Period: ${report.meta.filters.from} to ${report.meta.filters.to}`;
  metaCell.font = { size: 9.5, italic: true, color: { argb: "FF15201B" } };
  metaCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF6F4EE" } };
  metaCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  metaCell.border = THIN_BORDER;

  ws.addRow([]); // Row 5 spacer
  ws.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: colCount > 6 ? "landscape" : "portrait" };
}

async function buildExcel(report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Gursha Admin Console";
  wb.created = new Date();

  const heroLogoBuf = await loadLogoBuffer("logo-hero.png");
  const logoId = heroLogoBuf ? wb.addImage({ buffer: heroLogoBuf, extension: "png" }) : null;

  const headerStyle = {
    font: { bold: true, color: { argb: "FFFFFFFF" }, size: 10.5 },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E2F25" } },
    alignment: { vertical: "middle", horizontal: "left" },
  };
  const goldHeader = {
    font: { bold: true, color: { argb: "FF0E2F25" }, size: 10.5 },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0B429" } },
    alignment: { vertical: "middle", horizontal: "left" },
  };
  const CURRENCY_FMT = '#,##0" ETB"';

  // Sheet 1: Executive Summary
  const wsSum = wb.addWorksheet("Executive Summary");
  wsSum.columns = [{ width: 14 }, { width: 28 }, { width: 20 }, { width: 22 }, { width: 22 }];
  addExcelLetterhead(wsSum, wb, logoId, 5, "EXECUTIVE PERFORMANCE & OPERATIONS REPORT", report);

  const kpiHead = wsSum.addRow(["Code", "Key Performance Metric", "Value", "Breakdown", "Notes"]);
  kpiHead.eachCell((c) => Object.assign(c, headerStyle));
  kpiHead.height = 24;

  const kpiRows = [
    ["KPI-01", "Total Orders", report.summary.totalOrders, `${report.summary.pickupOrders} Pickup / ${report.summary.deliveryOrders} Delivery`, "Filtered scope"],
    ["KPI-02", "Active Kitchen Queue", report.summary.activeOrders, "New, Preparing & Ready", "Live tickets"],
    ["KPI-03", "Completed Orders", report.summary.completedOrders, `${report.summary.cancelledOrders} Cancelled`, "Fulfilled tickets"],
    ["KPI-04", "Gross Sales (Non-Cancelled)", report.summary.grossSales, "Menu + Delivery", "Excludes cancelled"],
    ["KPI-05", "Completed Revenue", report.summary.completedRevenue, `Avg ${report.summary.averageOrderValue} ETB`, "Settled orders"],
    ["KPI-06", "Menu & Customer Health", `${report.summary.menuAvailable} / ${report.summary.menuTotal} In Stock`, `${report.summary.customerCount} Customers`, "Active catalog"],
  ];
  kpiRows.forEach((r, idx) => {
    const row = wsSum.addRow(r);
    row.height = 21;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    if (typeof r[2] === "number" && r[0] >= "KPI-04") row.getCell(3).numFmt = CURRENCY_FMT;
  });

  wsSum.addRow([]);
  const catHead = wsSum.addRow(["#", "Category", "Revenue (ETB)", "Share (%)", "Performance"]);
  catHead.eachCell((c) => Object.assign(c, goldHeader));
  catHead.height = 23;
  report.categoryBreakdown.forEach((c, idx) => {
    const row = wsSum.addRow([idx + 1, c.category, c.revenue, `${c.sharePct}%`, c.sharePct >= 30 ? "Primary Driver" : "Contributing"]);
    row.height = 20;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(3).numFmt = CURRENCY_FMT;
  });

  wsSum.addRow([]);
  const topHead = wsSum.addRow(["Rank", "Top Selling Dish", "Units Sold", "Revenue (ETB)", "Share of Sales"]);
  topHead.eachCell((c) => Object.assign(c, headerStyle));
  topHead.height = 23;
  report.topDishes.forEach((d, idx) => {
    const share = report.summary.grossSales ? `${Math.round((d.rev / report.summary.grossSales) * 100)}%` : "0%";
    const row = wsSum.addRow([idx + 1, d.name, d.qty, d.rev, share]);
    row.height = 20;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(4).numFmt = CURRENCY_FMT;
  });

  wsSum.addRow([]);
  const sigRow = wsSum.addRow(["", `Prepared By: ${report.meta.preparedBy}`, "Signature: ________________", "Approved By: ________________", `Date: ${new Date().toLocaleDateString()}`]);
  sigRow.height = 24;
  sigRow.font = { bold: true, size: 9.5, color: { argb: "FF0E2F25" } };

  // Sheet 2: Orders
  const wsOrd = wb.addWorksheet("Orders");
  wsOrd.columns = [
    { width: 12 },
    { width: 20 },
    { width: 18 },
    { width: 15 },
    { width: 11 },
    { width: 22 },
    { width: 34 },
    { width: 14 },
    { width: 13 },
    { width: 15 },
    { width: 12 },
    { width: 22 },
  ];
  addExcelLetterhead(wsOrd, wb, logoId, 12, "DETAILED ORDERS LOG TEMPLATE", report);

  const oHead = wsOrd.addRow([
    "Order #",
    "Date & Time",
    "Customer",
    "Phone",
    "Type",
    "Address",
    "Items Ordered",
    "Subtotal",
    "Delivery Fee",
    "Total",
    "Status",
    "Notes",
  ]);
  oHead.eachCell((c) => Object.assign(c, headerStyle));
  oHead.height = 24;

  report.orders.forEach((o, idx) => {
    const itemsText = (o.items || []).map((i) => `${i.qty}x ${i.name}`).join(", ");
    const sub = o.subtotal ?? o.total - (o.deliveryFee || 0);
    const row = wsOrd.addRow([
      `#${o.no}`,
      new Date(o.at).toLocaleString(),
      o.name,
      o.phone,
      o.type,
      o.address || "-",
      itemsText,
      sub,
      o.deliveryFee || 0,
      o.total,
      o.status.toUpperCase(),
      [o.note, o.kitchenNote].filter(Boolean).join(" | "),
    ]);
    row.height = 22;
    styleRangeBorder(row, 1, 12, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(8).numFmt = CURRENCY_FMT;
    row.getCell(9).numFmt = CURRENCY_FMT;
    row.getCell(10).numFmt = CURRENCY_FMT;
  });

  const totRow = wsOrd.addRow(["TOTAL", `${report.orders.length} Orders`, "", "", "", "", "", "", "", report.summary.grossSales, "", "Non-cancelled gross"]);
  totRow.eachCell((c) => Object.assign(c, goldHeader));
  totRow.getCell(10).numFmt = CURRENCY_FMT;
  totRow.height = 24;

  // Sheet 3: Menu & Sales
  const wsMenu = wb.addWorksheet("Menu & Sales");
  wsMenu.columns = [{ width: 12 }, { width: 24 }, { width: 18 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 16 }];
  addExcelLetterhead(wsMenu, wb, logoId, 8, "MENU CATALOG & ITEM PERFORMANCE", report);

  const mHead = wsMenu.addRow(["ID", "Dish Name", "Category", "Price", "Available", "Chef Pick", "Units Sold", "Revenue"]);
  mHead.eachCell((c) => Object.assign(c, headerStyle));
  mHead.height = 24;

  report.menu.forEach((m, idx) => {
    const row = wsMenu.addRow([m.id, m.name, m.cat, m.price, m.available ? "Yes" : "Sold Out", m.featured ? "Yes" : "No", m.unitsSold, m.revenue]);
    row.height = 21;
    styleRangeBorder(row, 1, 8, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(4).numFmt = CURRENCY_FMT;
    row.getCell(8).numFmt = CURRENCY_FMT;
  });

  // Sheet 4: Customers
  const wsCust = wb.addWorksheet("Customers");
  wsCust.columns = [{ width: 14 }, { width: 22 }, { width: 16 }, { width: 12 }, { width: 18 }, { width: 22 }];
  addExcelLetterhead(wsCust, wb, logoId, 6, "CUSTOMER DIRECTORY & SPEND SUMMARY", report);

  const cHead = wsCust.addRow(["Rank", "Customer Name", "Phone", "Orders", "Total Spent", "Last Order"]);
  cHead.eachCell((c) => Object.assign(c, headerStyle));
  cHead.height = 24;

  report.customers.forEach((c, idx) => {
    const row = wsCust.addRow([idx + 1, c.name, c.phone, c.orders, c.spent, new Date(c.lastAt).toLocaleString()]);
    row.height = 21;
    styleRangeBorder(row, 1, 6, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(5).numFmt = CURRENCY_FMT;
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

function makeDocxTable(headers, rows, goldAccent = false) {
  const borders = {
    top: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
    left: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
    right: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
  };
  const headerFill = goldAccent ? "F0B429" : "0E2F25";
  const headerColor = goldAccent ? "0E2F25" : "FFFFFF";

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          shading: { type: ShadingType.CLEAR, color: "auto", fill: headerFill },
          borders,
          children: [
            new Paragraph({
              spacing: { before: 60, after: 60 },
              children: [new TextRun({ text: h, bold: true, color: headerColor, size: 19 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (r, idx) =>
      new TableRow({
        children: r.map(
          (val) =>
            new TableCell({
              shading: idx % 2 === 1 ? { type: ShadingType.CLEAR, color: "auto", fill: "F6F4EE" } : undefined,
              borders,
              children: [
                new Paragraph({
                  spacing: { before: 45, after: 45 },
                  children: [new TextRun({ text: String(val), size: 18, color: "15201B" })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

async function buildWord(report) {
  const tightLogoBuf = await loadLogoBuffer("logo-tight.png");
  const noBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  // Branded Company Letterhead Block (Logo left + Company info right)
  const letterheadTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: tightLogoBuf
              ? [
                  new Paragraph({
                    children: [
                      new ImageRun({
                        type: "png",
                        data: tightLogoBuf,
                        transformation: { width: 88, height: 96 },
                      }),
                    ],
                  }),
                ]
              : [new Paragraph({ children: [new TextRun({ text: "GURSHA", bold: true, size: 28, color: "0E2F25" })] })],
          }),
          new TableCell({
            width: { size: 78, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "GURSHA ETHIOPIAN RESTAURANT", bold: true, size: 32, color: "0E2F25" }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40, after: 60 },
                children: [
                  new TextRun({ text: "OFFICIAL OPERATIONS & SALES REPORT", bold: true, size: 20, color: "A62B1F" }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${report.meta.address} · ${report.meta.phone} · ${report.meta.hours}`,
                    size: 18,
                    color: "5D6A63",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: `Generated: ${new Date(report.meta.generatedAt).toLocaleString()}   |   Prepared By: ${report.meta.preparedBy}`,
                    size: 17,
                    color: "15201B",
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Filter Scope: Status=${report.meta.filters.status}, Type=${report.meta.filters.type}, Period=${report.meta.filters.from} to ${report.meta.filters.to}`,
                    size: 17,
                    color: "5D6A63",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Gold divider rule
  const dividerRule = new Paragraph({
    spacing: { before: 120, after: 220 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: "F0B429" } },
    children: [],
  });

  // Sign-off template footer table
  const signOffTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
            },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: "F6F4EE" },
            children: [
              new Paragraph({
                spacing: { before: 80, after: 60 },
                children: [new TextRun({ text: "Prepared By: ", bold: true, size: 18 }), new TextRun({ text: report.meta.preparedBy, size: 18 })],
              }),
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: "Signature: ________________________", size: 18, color: "5D6A63" })],
              }),
            ],
          }),
          new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "DDD8CA" },
            },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: "F6F4EE" },
            children: [
              new Paragraph({
                spacing: { before: 80, after: 60 },
                children: [new TextRun({ text: "Reviewed / Approved By: ", bold: true, size: 18 }), new TextRun({ text: "________________", size: 18 })],
              }),
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: `Date: ${new Date().toLocaleDateString()}`, size: 18, color: "5D6A63" })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Gursha Ethiopian Restaurant · Executive Management Report",
                    size: 16,
                    color: "5D6A63",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Gursha Ethiopian Restaurant · Confidential   |   Page ", size: 16, color: "5D6A63" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "5D6A63" }),
                  new TextRun({ text: " of ", size: 16, color: "5D6A63" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "5D6A63" }),
                ],
              }),
            ],
          }),
        },
        children: [
          letterheadTable,
          dividerRule,

          new Paragraph({ text: "1. Executive Summary", heading: HeadingLevel.HEADING_2, spacing: { before: 80, after: 120 } }),
          makeDocxTable(
            ["Key Metric", "Value", "Breakdown"],
            [
              ["Total Orders", report.summary.totalOrders, `${report.summary.pickupOrders} Pickup / ${report.summary.deliveryOrders} Delivery`],
              ["Active Queue", report.summary.activeOrders, "New, Preparing & Ready"],
              ["Completed Orders", report.summary.completedOrders, `${report.summary.cancelledOrders} Cancelled`],
              ["Gross Sales", `${report.summary.grossSales.toLocaleString()} ETB`, "All non-cancelled orders"],
              ["Completed Revenue", `${report.summary.completedRevenue.toLocaleString()} ETB`, `Avg ${report.summary.averageOrderValue} ETB / order`],
              ["Menu & Customers", `${report.summary.menuAvailable} / ${report.summary.menuTotal} Available`, `${report.summary.customerCount} unique customers`],
            ]
          ),

          new Paragraph({ text: "2. Category Revenue Share", heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } }),
          makeDocxTable(
            ["Category", "Revenue (ETB)", "Share (%)"],
            report.categoryBreakdown.length
              ? report.categoryBreakdown.map((c) => [c.category, `${c.revenue.toLocaleString()} ETB`, `${c.sharePct}%`])
              : [["No category sales", "-", "-"]],
            true
          ),

          new Paragraph({ text: "3. Menu Performance & Top Dishes", heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } }),
          makeDocxTable(
            ["Dish", "Category", "Price", "Units Sold", "Revenue", "Status"],
            report.menu.map((m) => [
              m.name,
              m.cat,
              `${m.price} ETB`,
              m.unitsSold,
              `${m.revenue.toLocaleString()} ETB`,
              m.available ? "Available" : "Sold Out",
            ])
          ),

          new Paragraph({ text: "4. Detailed Orders Log", heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } }),
          makeDocxTable(
            ["Order #", "Date", "Customer", "Type", "Items", "Total", "Status"],
            report.orders.length
              ? report.orders.map((o) => [
                  `#${o.no}`,
                  new Date(o.at).toLocaleDateString(),
                  `${o.name} (${o.phone})`,
                  o.type,
                  (o.items || []).map((i) => `${i.qty}x ${i.name}`).join(", "),
                  `${o.total.toLocaleString()} ETB`,
                  o.status,
                ])
              : [["-", "-", "No matching orders", "-", "-", "-", "-"]]
          ),

          new Paragraph({ text: "5. Authorization & Sign-Off", heading: HeadingLevel.HEADING_2, spacing: { before: 260, after: 120 } }),
          signOffTable,
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

function sqlStr(v) {
  return `'${String(v ?? "").replace(/'/g, "''")}'`;
}

function buildSql(report) {
  const lines = [
    "-- =============================================================================",
    "-- GURSHA ETHIOPIAN RESTAURANT — SQL REPORT & SCHEMA TEMPLATE",
    `-- Generated At : ${report.meta.generatedAt} | Prepared By: ${report.meta.preparedBy}`,
    `-- Filters      : status=${report.meta.filters.status}, type=${report.meta.filters.type}, from=${report.meta.filters.from}, to=${report.meta.filters.to}`,
    `-- Summary      : ${report.summary.totalOrders} orders | ${report.summary.grossSales} ETB gross sales`,
    "-- =============================================================================",
    "",
    "CREATE TABLE IF NOT EXISTS gursha_menu (",
    "  id VARCHAR(32) PRIMARY KEY,",
    "  name VARCHAR(255) NOT NULL,",
    "  category VARCHAR(120) NOT NULL,",
    "  price NUMERIC(10, 2) NOT NULL,",
    "  available BOOLEAN NOT NULL DEFAULT TRUE,",
    "  featured BOOLEAN NOT NULL DEFAULT FALSE,",
    "  description TEXT,",
    "  image_url VARCHAR(500)",
    ");",
    "",
    "CREATE TABLE IF NOT EXISTS gursha_orders (",
    "  id VARCHAR(32) PRIMARY KEY,",
    "  order_no INT NOT NULL,",
    "  customer_name VARCHAR(255) NOT NULL,",
    "  phone VARCHAR(64) NOT NULL,",
    "  fulfillment_type VARCHAR(32) NOT NULL,",
    "  address TEXT,",
    "  subtotal NUMERIC(10, 2) NOT NULL,",
    "  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,",
    "  total NUMERIC(10, 2) NOT NULL,",
    "  status VARCHAR(32) NOT NULL,",
    "  note TEXT,",
    "  created_at TIMESTAMP NOT NULL",
    ");",
    "",
    "CREATE TABLE IF NOT EXISTS gursha_order_items (",
    "  order_id VARCHAR(32) NOT NULL,",
    "  menu_id VARCHAR(32) NOT NULL,",
    "  dish_name VARCHAR(255) NOT NULL,",
    "  unit_price NUMERIC(10, 2) NOT NULL,",
    "  quantity INT NOT NULL,",
    "  line_total NUMERIC(10, 2) NOT NULL",
    ");",
    "",
    "-- Menu Data",
  ];

  for (const m of report.menu) {
    lines.push(
      `INSERT INTO gursha_menu (id, name, category, price, available, featured, description, image_url) VALUES (${sqlStr(m.id)}, ${sqlStr(m.name)}, ${sqlStr(m.cat)}, ${Number(m.price) || 0}, ${m.available ? "TRUE" : "FALSE"}, ${m.featured ? "TRUE" : "FALSE"}, ${sqlStr(m.desc)}, ${sqlStr(m.image)});`
    );
  }

  lines.push("", "-- Orders Data");
  for (const o of report.orders) {
    const sub = o.subtotal ?? o.total - (o.deliveryFee || 0);
    lines.push(
      `INSERT INTO gursha_orders (id, order_no, customer_name, phone, fulfillment_type, address, subtotal, delivery_fee, total, status, note, created_at) VALUES (${sqlStr(o.id)}, ${Number(o.no) || 0}, ${sqlStr(o.name)}, ${sqlStr(o.phone)}, ${sqlStr(o.type)}, ${sqlStr(o.address)}, ${Number(sub) || 0}, ${Number(o.deliveryFee) || 0}, ${Number(o.total) || 0}, ${sqlStr(o.status)}, ${sqlStr(o.note)}, ${sqlStr(o.at)});`
    );
    for (const i of o.items || []) {
      lines.push(
        `INSERT INTO gursha_order_items (order_id, menu_id, dish_name, unit_price, quantity, line_total) VALUES (${sqlStr(o.id)}, ${sqlStr(i.id)}, ${sqlStr(i.name)}, ${Number(i.price) || 0}, ${Number(i.qty) || 1}, ${(Number(i.price) || 0) * (Number(i.qty) || 1)});`
      );
    }
  }

  lines.push(
    "",
    "-- Ready-to-Run Analytical Report Queries",
    "-- SELECT status, COUNT(*) AS order_count, SUM(total) AS revenue FROM gursha_orders GROUP BY status;",
    "-- SELECT dish_name, SUM(quantity) AS units_sold, SUM(line_total) AS revenue FROM gursha_order_items GROUP BY dish_name ORDER BY units_sold DESC;"
  );

  return lines.join("\n");
}

function buildNodeJs(report) {
  return `/**
 * Gursha Ethiopian Restaurant — Node.js Report Template
 * Generated At: ${report.meta.generatedAt}
 * Run in Node.js: node gursha-report.js
 */

const report = ${JSON.stringify(report, null, 2)};

function printReport() {
  console.log("\\n=== GURSHA ETHIOPIAN RESTAURANT REPORT ===");
  console.log("Generated:", report.meta.generatedAt, "| Prepared By:", report.meta.preparedBy);
  console.log("Orders:", report.summary.totalOrders, "| Gross Sales:", report.summary.grossSales, "ETB");
  console.log("\\n--- Top Selling Dishes ---");
  console.table(report.topDishes);
  console.log("\\n--- Category Breakdown ---");
  console.table(report.categoryBreakdown);
  console.log("\\n--- Orders ---");
  console.table(
    report.orders.map((o) => ({
      no: o.no,
      customer: o.name,
      type: o.type,
      totalETB: o.total,
      status: o.status,
    }))
  );
}

if (typeof require !== "undefined" && require.main === module) {
  printReport();
}

module.exports = { ...report, printReport };
`;
}

// ── Ethiopian ERCA Tax Rules ─────────────────────────────────────────────────
// VAT is INCLUSIVE in price: VAT portion = gross × 15/115
// TOT (Turnover Tax) for non-VAT-registered: 2% on goods sales
// Business Income Tax (Schedule C) — progressive annual bands (ETB)
const ET_VAT_INCLUSIVE_RATE = 15 / 115; // extract VAT from VAT-inclusive price
const ET_TOT_RATE = 0.02;               // Turnover Tax (non-VAT registered)
const ET_PROFIT_BANDS = [
  { max: 7_200,   rate: 0.00, deduction: 0 },
  { max: 19_800,  rate: 0.10, deduction: 720 },
  { max: 38_400,  rate: 0.15, deduction: 1_710 },
  { max: 63_000,  rate: 0.20, deduction: 3_630 },
  { max: 93_600,  rate: 0.25, deduction: 6_780 },
  { max: 130_800, rate: 0.30, deduction: 11_460 },
  { max: Infinity, rate: 0.35, deduction: 18_000 },
];

function etProfitTax(annualProfit) {
  const band = ET_PROFIT_BANDS.find((b) => annualProfit <= b.max);
  return Math.max(0, Math.round((annualProfit * band.rate - band.deduction) * 100) / 100);
}

function r2(n) { return Math.round(n * 100) / 100; }

async function buildTaxExcel(report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Gursha Admin Console";
  wb.created = new Date();

  const heroLogoBuf = await loadLogoBuffer("logo-hero.png");
  const logoId = heroLogoBuf ? wb.addImage({ buffer: heroLogoBuf, extension: "png" }) : null;

  const FMT  = '#,##0.00" ETB"';
  const FMT0 = '#,##0" ETB"';
  const hdr = {
    font: { bold: true, color: { argb: "FFFFFFFF" }, size: 10.5 },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E2F25" } },
    alignment: { vertical: "middle", horizontal: "left" },
  };
  const gold = {
    font: { bold: true, color: { argb: "FF0E2F25" }, size: 10.5 },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0B429" } },
    alignment: { vertical: "middle", horizontal: "left" },
  };
  const red = { font: { bold: true, size: 11, color: { argb: "FFA62B1F" } } };

  const grossInclVAT = report.summary.grossSales;          // VAT-inclusive total
  const vatAmount    = r2(grossInclVAT * ET_VAT_INCLUSIVE_RATE); // 15/115
  const netExclVAT   = r2(grossInclVAT - vatAmount);       // taxable turnover
  const totAmount    = r2(netExclVAT * ET_TOT_RATE);       // TOT (if not VAT-reg)
  // Estimated annual profit = net revenue (simplified; no expense deduction here)
  const profitTax    = etProfitTax(netExclVAT);

  // ── Sheet 1: ERCA Tax Summary ─────────────────────────────────────────────
  const ws1 = wb.addWorksheet("ERCA Tax Summary");
  ws1.columns = [{ width: 40 }, { width: 18 }, { width: 22 }, { width: 22 }, { width: 30 }];
  addExcelLetterhead(ws1, wb, logoId, 5, "ERCA TAX DECLARATION REPORT — ኢ.ር.ጉ.ባ", report);

  // Authority info row
  ws1.mergeCells("A5:E5");
  const authCell = ws1.getCell("A5");
  authCell.value = "Ethiopian Revenue and Customs Authority (ERCA) — የኢትዮጵያ ገቢዎች እና ጉምሩክ ባለስልጣን | Proclamation No. 285/2002 (VAT) & 286/2002 (TOT)";
  authCell.font = { italic: true, size: 9, color: { argb: "FF5D6A63" } };
  authCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF6F4EE" } };
  authCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws1.getRow(5).height = 18;
  ws1.addRow([]); // spacer

  const h1 = ws1.addRow(["የታክስ አይነት (Tax Type)", "ተመን (Rate)", "መሰረት (Base ETB)", "መጠን (Amount ETB)", "ማስታወሻ (Note)"]);
  h1.eachCell((c) => Object.assign(c, hdr));
  h1.height = 26;

  const rows1 = [
    ["ጠቅላላ ሽያጭ — Gross Sales (VAT Inclusive)",  "—",        grossInclVAT, grossInclVAT, "ሁሉም ያልተሰረዙ ትዕዛዞች"],
    ["ተጨማሪ እሴት ታክስ — VAT (Output Tax)",         "15/115",   grossInclVAT, vatAmount,   "ዋጋ ውስጥ ተካቷል (Inclusive)"],
    ["ታክስ ሳይካተት ሽያጭ — Net Sales (Excl. VAT)",   "—",        grossInclVAT, netExclVAT,  "= Gross − VAT"],
    ["የሽያጭ ታክስ — Turnover Tax (TOT)",            "2%",       netExclVAT,   totAmount,   "ለ VAT ያልተመዘገቡ ብቻ"],
    ["የንግድ ገቢ ታክስ — Business Income Tax (Est.)", "Schedule C", netExclVAT, profitTax,   "ዓመታዊ ትርፍ ላይ ተሰልቷል"],
  ];

  rows1.forEach((r, idx) => {
    const row = ws1.addRow(r);
    row.height = 23;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(3).numFmt = FMT;
    row.getCell(4).numFmt = FMT;
    if (idx === 1 || idx === 4) Object.assign(row, red);
  });

  // VAT payable summary box
  ws1.addRow([]);
  const vatBox = ws1.addRow(["ለ ERCA የሚከፈል VAT — Net VAT Payable", "", "", vatAmount, "Output VAT (Input VAT ካለ ይቀነሳል)"]);
  vatBox.eachCell((c) => Object.assign(c, gold));
  vatBox.getCell(4).numFmt = FMT;
  vatBox.height = 26;

  // ── Schedule C bands reference ────────────────────────────────────────────
  ws1.addRow([]);
  const bh = ws1.addRow(["Schedule C — የንግድ ገቢ ታክስ ደረጃዎች (Annual Profit Bands)", "", "", "", ""]);
  bh.eachCell((c) => Object.assign(c, hdr));
  bh.height = 22;
  ws1.mergeCells(`A${bh.number}:E${bh.number}`);

  const bandHdr = ws1.addRow(["ዝቅተኛ (From ETB)", "ከፍተኛ (To ETB)", "ተመን (Rate)", "ቅናሽ (Deduction ETB)", "ማስታወሻ"]);
  bandHdr.eachCell((c) => Object.assign(c, gold));
  bandHdr.height = 22;

  const bandData = [
    ["0", "7,200", "0%", "0", "ነፃ"],
    ["7,201", "19,800", "10%", "720", ""],
    ["19,801", "38,400", "15%", "1,710", ""],
    ["38,401", "63,000", "20%", "3,630", ""],
    ["63,001", "93,600", "25%", "6,780", ""],
    ["93,601", "130,800", "30%", "11,460", ""],
    ["130,801", "ከዚያ በላይ", "35%", "18,000", "ከፍተኛ ደረጃ"],
  ];
  bandData.forEach((r, idx) => {
    const row = ws1.addRow(r);
    row.height = 20;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    // highlight the applicable band
    if (netExclVAT <= [7200,19800,38400,63000,93600,130800,Infinity][idx]) {
      if (idx === 0 || netExclVAT > [0,7200,19800,38400,63000,93600][idx]) {
        row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF3D7" } };
      }
    }
  });

  ws1.addRow([]);
  const sig = ws1.addRow(["", `ያዘጋጀው: ${report.meta.preparedBy}`, "ፊርማ: ________________", "ያረጋገጠው: ________________", `ቀን: ${new Date().toLocaleDateString("am-ET")}`]);
  sig.height = 24;
  sig.font = { bold: true, size: 9.5, color: { argb: "FF0E2F25" } };

  // ── Sheet 2: Per-Order VAT Breakdown ─────────────────────────────────────
  const ws2 = wb.addWorksheet("Per-Order VAT");
  ws2.columns = [
    { width: 10 }, { width: 20 }, { width: 18 }, { width: 13 },
    { width: 12 }, { width: 18 }, { width: 18 }, { width: 18 },
  ];
  addExcelLetterhead(ws2, wb, logoId, 8, "PER-ORDER VAT BREAKDOWN — ለእያንዳንዱ ትዕዛዝ VAT", report);

  const oh = ws2.addRow(["ትዕዛዝ #", "ቀን", "ደንበኛ", "አይነት", "ሁኔታ", "ጠቅላላ (Incl. VAT)", "VAT (15/115)", "ያለ VAT ሽያጭ"]);
  oh.eachCell((c) => Object.assign(c, hdr));
  oh.height = 26;

  let tGross = 0, tVat = 0, tNet = 0;
  report.orders
    .filter((o) => o.status !== "cancelled")
    .forEach((o, idx) => {
      const vat = r2(o.total * ET_VAT_INCLUSIVE_RATE);
      const net = r2(o.total - vat);
      tGross += o.total; tVat += vat; tNet += net;
      const row = ws2.addRow([
        `#${o.no}`,
        new Date(o.at).toLocaleDateString("am-ET"),
        o.name,
        o.type === "delivery" ? "ማድረስ" : "መውሰድ",
        o.status === "done" ? "ተጠናቋል" : o.status === "cancelled" ? "ተሰርዟል" : o.status,
        o.total, vat, net,
      ]);
      row.height = 21;
      styleRangeBorder(row, 1, 8, idx % 2 === 1 ? "FFF6F4EE" : null);
      [6, 7, 8].forEach((col) => (row.getCell(col).numFmt = FMT));
    });

  const tot2 = ws2.addRow(["ድምር", "", "", "", "", tGross, tVat, tNet]);
  tot2.eachCell((c) => Object.assign(c, gold));
  [6, 7, 8].forEach((col) => (tot2.getCell(col).numFmt = FMT));
  tot2.height = 26;

  // ── Sheet 3: TOT Declaration (for non-VAT-registered) ────────────────────
  const ws3 = wb.addWorksheet("TOT Declaration");
  ws3.columns = [{ width: 38 }, { width: 18 }, { width: 22 }, { width: 22 }, { width: 28 }];
  addExcelLetterhead(ws3, wb, logoId, 5, "TURNOVER TAX (TOT) — የሽያጭ ታክስ ማስታወቂያ", report);

  const th = ws3.addRow(["ዝርዝር", "ተመን", "መሰረት (ETB)", "ታክስ (ETB)", "ማስታወሻ"]);
  th.eachCell((c) => Object.assign(c, hdr));
  th.height = 26;

  const totRows = [
    ["ጠቅላላ ሽያጭ (VAT ሳይካተት)", "—",  netExclVAT, netExclVAT, "ከ VAT ሪፓርት Sheet 1"],
    ["የሽያጭ ታክስ — TOT (2% on goods)", "2%", netExclVAT, totAmount, "Proclamation 286/2002"],
    ["ወርሃዊ TOT ክፍያ (÷12)", "—", r2(netExclVAT/12), r2(totAmount/12), "ለወር ሪፓርት"],
  ];
  totRows.forEach((r, idx) => {
    const row = ws3.addRow(r);
    row.height = 22;
    styleRangeBorder(row, 1, 5, idx % 2 === 1 ? "FFF6F4EE" : null);
    row.getCell(3).numFmt = FMT;
    row.getCell(4).numFmt = FMT;
    if (idx === 1) Object.assign(row, red);
  });

  ws3.addRow([]);
  const note = ws3.addRow(["ማስታወሻ: TOT ለ VAT ያልተመዘገቡ ንግዶች ብቻ ነው። ዓመታዊ ሽያጭ ከ 500,000 ETB በላይ ከሆነ VAT ለ ERCA ይመዝገቡ።"]);
  ws3.mergeCells(`A${note.number}:E${note.number}`);
  note.font = { italic: true, size: 9, color: { argb: "FF5D6A63" } };
  note.height = 18;

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function GET(req) {
  const admin = await getAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const db = await read();
  const preparedBy = db.admin.displayName || admin.username || "Admin";
  const report = buildReportData(db, searchParams, preparedBy);
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "xlsx") {
    const buf = await buildExcel(report);
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="gursha-report-${stamp}.xlsx"`,
      },
    });
  }

  if (format === "docx") {
    const buf = await buildWord(report);
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="gursha-report-${stamp}.docx"`,
      },
    });
  }

  if (format === "sql") {
    return new NextResponse(buildSql(report), {
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="gursha-report-${stamp}.sql"`,
      },
    });
  }

  if (format === "js" || format === "njs") {
    return new NextResponse(buildNodeJs(report), {
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Content-Disposition": `attachment; filename="gursha-report-${stamp}.js"`,
      },
    });
  }

  if (format === "json") {
    return new NextResponse(JSON.stringify(report, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="gursha-report-${stamp}.json"`,
      },
    });
  }

  if (format === "tax") {
    const buf = await buildTaxExcel(report);
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="gursha-tax-report-${stamp}.xlsx"`,
      },
    });
  }

  return NextResponse.json({ error: "Unsupported format" }, { status: 400 });
}
