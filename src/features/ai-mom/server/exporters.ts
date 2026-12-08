import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { MomExportDocument } from "../lib/mom-schema";

/**
 * PDF StandardFonts (Helvetica) use WinAnsi encoding. Replace typography punctuation
 * and strip non-WinAnsi characters safely so PDF generation never throws.
 */
function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const safe = toWinAnsiSafe(text);
  if (!safe) return [""];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function exportMomToPdf(doc: MomExportDocument): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(toWinAnsiSafe(`Minutes of Meeting - ${doc.meetingTitle}`));
  pdf.setAuthor(toWinAnsiSafe(doc.orgName));

  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginX = 48;
  const contentWidth = pageWidth - marginX * 2;

  const brandNavy = rgb(10 / 255, 22 / 255, 40 / 255);
  const brandBlue = rgb(29 / 255, 78 / 255, 216 / 255);
  const mutedGray = rgb(91 / 255, 107 / 255, 128 / 255);
  const bodyInk = rgb(22 / 255, 32 / 255, 50 / 255);
  const ruleColor = rgb(219 / 255, 226 / 255, 236 / 255);

  let page = pdf.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - 48;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < 52) {
      page = pdf.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - 48;
    }
  };

  // Top brand header bar
  page.drawRectangle({
    x: 0,
    y: pageHeight - 10,
    width: pageWidth,
    height: 10,
    color: brandBlue,
  });

  page.drawText(
    toWinAnsiSafe(`DEMANDFLOW CONNECT  |  ${doc.orgName.toUpperCase()}`),
    {
      x: marginX,
      y: cursorY,
      size: 9,
      font: fontBold,
      color: brandBlue,
    },
  );
  cursorY -= 22;

  for (const line of wrapText(
    `Minutes of Meeting: ${doc.meetingTitle}`,
    fontBold,
    17,
    contentWidth,
  )) {
    page.drawText(line, {
      x: marginX,
      y: cursorY,
      size: 17,
      font: fontBold,
      color: brandNavy,
    });
    cursorY -= 22;
  }

  const metaItems = [
    `Date: ${doc.meetingDateLabel}`,
    `Host: ${doc.hostName}   |   Attendee: ${doc.contactName}${doc.contactCompany ? ` (${doc.contactCompany})` : ""}`,
    `${doc.campaignName ? `Campaign: ${doc.campaignName}   |   ` : ""}Template: ${doc.templateUsed}`,
  ];
  cursorY -= 4;
  for (const meta of metaItems) {
    for (const line of wrapText(meta, fontRegular, 9.5, contentWidth)) {
      page.drawText(line, {
        x: marginX,
        y: cursorY,
        size: 9.5,
        font: fontRegular,
        color: mutedGray,
      });
      cursorY -= 14;
    }
  }

  cursorY -= 6;
  page.drawLine({
    start: { x: marginX, y: cursorY },
    end: { x: pageWidth - marginX, y: cursorY },
    thickness: 1,
    color: ruleColor,
  });
  cursorY -= 20;

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    page.drawText(toWinAnsiSafe(title.toUpperCase()), {
      x: marginX,
      y: cursorY,
      size: 10,
      font: fontBold,
      color: brandBlue,
    });
    cursorY -= 16;
  };

  const drawParagraph = (text: string) => {
    const lines = wrapText(text, fontRegular, 10.5, contentWidth);
    ensureSpace(lines.length * 15 + 10);
    for (const line of lines) {
      page.drawText(line, {
        x: marginX,
        y: cursorY,
        size: 10.5,
        font: fontRegular,
        color: bodyInk,
      });
      cursorY -= 15;
    }
    cursorY -= 8;
  };

  const drawBullets = (items: string[], fallbackText: string) => {
    const list = items.length > 0 ? items : [fallbackText];
    for (const item of list) {
      const lines = wrapText(item, fontRegular, 10, contentWidth - 14);
      ensureSpace(lines.length * 14 + 6);
      lines.forEach((line, idx) => {
        page.drawText(idx === 0 ? `- ${line}` : `  ${line}`, {
          x: marginX + 4,
          y: cursorY,
          size: 10,
          font: fontRegular,
          color: bodyInk,
        });
        cursorY -= 14;
      });
      cursorY -= 3;
    }
    cursorY -= 8;
  };

  drawSectionHeading("Executive Summary");
  drawParagraph(doc.summary);

  drawSectionHeading("Key Discussion Points");
  drawBullets(doc.keyPoints, "No key points recorded.");

  drawSectionHeading("Decisions");
  drawBullets(doc.decisions, "No formal decisions recorded.");

  drawSectionHeading("Action Items");
  if (doc.actionItems.length === 0) {
    drawParagraph("No action items recorded.");
  } else {
    for (const item of doc.actionItems) {
      const status = item.completed ? "[DONE]" : "[OPEN]";
      const due = item.dueDate ? ` | Due: ${item.dueDate}` : "";
      const rowText = `${status} ${item.title} (Owner: ${item.ownerName}${due})`;
      const lines = wrapText(rowText, fontRegular, 10, contentWidth - 10);
      ensureSpace(lines.length * 14 + 6);
      for (const line of lines) {
        page.drawText(line, {
          x: marginX + 4,
          y: cursorY,
          size: 10,
          font: fontRegular,
          color: bodyInk,
        });
        cursorY -= 14;
      }
      cursorY -= 4;
    }
    cursorY -= 8;
  }

  drawSectionHeading("Objections & Risks");
  drawBullets(doc.objections, "No objections raised.");

  drawSectionHeading("Next Steps");
  drawBullets(doc.nextSteps, "No next steps recorded.");

  drawSectionHeading("Sales Signals");
  drawBullets(
    [
      `Budget: ${doc.salesSignals.budget}`,
      `Timeline: ${doc.salesSignals.timeline}`,
      `Decision Maker: ${doc.salesSignals.decisionMaker}`,
      `Sentiment: ${doc.salesSignals.sentiment}`,
    ],
    "No sales signals recorded.",
  );

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}

export async function exportMomToDocx(doc: MomExportDocument): Promise<Buffer> {
  const makeBullets = (items: string[], emptyLabel: string): Paragraph[] => {
    const list = items.length > 0 ? items : [emptyLabel];
    return list.map(
      (item) =>
        new Paragraph({
          text: item,
          bullet: { level: 0 },
          spacing: { after: 80 },
        }),
    );
  };

  const actionRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ["Status", "Action Item", "Owner", "Due Date"].map(
        (header) =>
          new TableCell({
            children: [
              new Paragraph({
                children: [new TextRun({ text: header, bold: true })],
              }),
            ],
          }),
      ),
    }),
    ...(doc.actionItems.length > 0
      ? doc.actionItems.map(
          (item) =>
            new TableRow({
              children: [
                new TableCell({
                  children: [
                    new Paragraph(item.completed ? "Completed" : "Open"),
                  ],
                }),
                new TableCell({
                  children: [new Paragraph(item.title)],
                }),
                new TableCell({
                  children: [new Paragraph(item.ownerName)],
                }),
                new TableCell({
                  children: [new Paragraph(item.dueDate || "TBD")],
                }),
              ],
            }),
        )
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 4,
                children: [new Paragraph("No action items recorded.")],
              }),
            ],
          }),
        ]),
  ];

  const document = new Document({
    creator: doc.orgName,
    title: `Minutes of Meeting — ${doc.meetingTitle}`,
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `DEMANDFLOW CONNECT — ${doc.orgName.toUpperCase()}`,
                bold: true,
                size: 18,
                color: "1D4ED8",
              }),
            ],
            spacing: { after: 120 },
          }),
          new Paragraph({
            text: `Minutes of Meeting: ${doc.meetingTitle}`,
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 160 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "Date: ", bold: true }),
              new TextRun(doc.meetingDateLabel),
              new TextRun({ text: "   |   Host: ", bold: true }),
              new TextRun(doc.hostName),
              new TextRun({ text: "   |   Attendee: ", bold: true }),
              new TextRun(
                `${doc.contactName}${doc.contactCompany ? ` (${doc.contactCompany})` : ""}`,
              ),
            ],
            spacing: { after: 80 },
          }),
          new Paragraph({
            children: [
              ...(doc.campaignName
                ? [
                    new TextRun({ text: "Campaign: ", bold: true }),
                    new TextRun(`${doc.campaignName}   |   `),
                  ]
                : []),
              new TextRun({ text: "Template: ", bold: true }),
              new TextRun(doc.templateUsed),
            ],
            spacing: { after: 220 },
          }),
          new Paragraph({
            text: "Executive Summary",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 120, after: 100 },
          }),
          new Paragraph({
            text: doc.summary,
            spacing: { after: 180 },
          }),
          new Paragraph({
            text: "Key Discussion Points",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 120, after: 100 },
          }),
          ...makeBullets(doc.keyPoints, "No key points recorded."),
          new Paragraph({
            text: "Decisions",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 100 },
          }),
          ...makeBullets(doc.decisions, "No formal decisions recorded."),
          new Paragraph({
            text: "Action Items",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 100 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              insideHorizontal: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "E2E8F0",
              },
              insideVertical: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "E2E8F0",
              },
            },
            rows: actionRows,
          }),
          new Paragraph({
            text: "Objections & Risks",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          }),
          ...makeBullets(doc.objections, "No objections raised."),
          new Paragraph({
            text: "Next Steps",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 100 },
          }),
          ...makeBullets(doc.nextSteps, "No next steps recorded."),
          new Paragraph({
            text: "Sales Signals",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 100 },
          }),
          ...makeBullets(
            [
              `Budget: ${doc.salesSignals.budget}`,
              `Timeline: ${doc.salesSignals.timeline}`,
              `Decision Maker: ${doc.salesSignals.decisionMaker}`,
              `Sentiment: ${doc.salesSignals.sentiment}`,
            ],
            "No sales signals recorded.",
          ),
        ],
      },
    ],
  });

  return Packer.toBuffer(document);
}
