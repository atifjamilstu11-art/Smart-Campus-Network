import { jsPDF } from 'jspdf';

export type PdfCellTone = 'default' | 'emerald' | 'amber' | 'red' | 'blue';

interface PdfTableColumn {
  header: string;
  width: number;
  align?: 'left' | 'right';
}

interface PdfTableRow {
  cells: string[];
  tone?: PdfCellTone[];
}

interface PdfSummaryCard {
  label: string;
  value: string;
  sub: string;
}

function truncatePdfText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 1))}…`;
}

/**
 * Shared A4 PDF layout helper for CampusNet Analytics and History reports.
 * Handles banners, metadata strips, section headings, auto-paginated tables, and page-number footers.
 */
export class CampusPdfBuilder {
  readonly doc: jsPDF;
  readonly pageWidth: number;
  readonly pageHeight: number;
  readonly marginX = 14;
  readonly contentWidth: number;
  readonly bottomLimit: number;
  y = 0;

  private readonly runningTitle: string;
  private readonly periodLabel: string;

  constructor(options: {
    kicker: string;
    title: string;
    subtitle: string;
    runningTitle: string;
    periodLabel: string;
    metaLabels: [string, string, string];
    metaValues: [string, string, string];
  }) {
    this.doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    this.pageWidth = this.doc.internal.pageSize.getWidth();
    this.pageHeight = this.doc.internal.pageSize.getHeight();
    this.contentWidth = this.pageWidth - this.marginX * 2;
    this.bottomLimit = this.pageHeight - 20;
    this.runningTitle = options.runningTitle;
    this.periodLabel = options.periodLabel;

    // Header Banner on Page 1
    this.doc.setFillColor(15, 42, 74); // #0F2A4A
    this.doc.rect(0, 0, this.pageWidth, 34, 'F');
    this.doc.setFillColor(15, 118, 110); // #0F766E
    this.doc.rect(0, 34, this.pageWidth, 1.8, 'F');

    this.doc.setTextColor(94, 234, 212); // #5EEAD4
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.text(options.kicker, this.marginX, 11);

    this.doc.setTextColor(249, 250, 251);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(16);
    this.doc.text(truncatePdfText(options.title, 58), this.marginX, 20);

    this.doc.setTextColor(209, 213, 219);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    this.doc.text(truncatePdfText(options.subtitle, 85), this.marginX, 27.5);

    // Metadata strip below banner
    this.y = 42;
    this.doc.setFillColor(244, 244, 245);
    this.doc.setDrawColor(228, 228, 231);
    this.doc.roundedRect(this.marginX, this.y, this.contentWidth, 15, 2, 2, 'FD');

    const offsets = [4, 64, 128];
    this.doc.setFontSize(7.5);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setTextColor(113, 113, 122);
    options.metaLabels.forEach((label, idx) => {
      this.doc.text(label, this.marginX + offsets[idx], this.y + 5.2);
    });

    this.doc.setFontSize(8.8);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor(24, 24, 27);
    options.metaValues.forEach((val, idx) => {
      this.doc.text(truncatePdfText(val, 30), this.marginX + offsets[idx], this.y + 11);
    });

    this.y += 22;
  }

  private drawContinuationHeader() {
    this.doc.setFillColor(5, 150, 105);
    this.doc.rect(0, 0, this.pageWidth, 1.5, 'F');
    this.doc.setFontSize(8);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setTextColor(113, 113, 122);
    this.doc.text(truncatePdfText(this.runningTitle, 70), this.marginX, 10);
    this.doc.setFont('helvetica', 'normal');
    this.doc.text(this.periodLabel, this.pageWidth - this.marginX, 10, { align: 'right' });
    this.doc.setDrawColor(228, 228, 231);
    this.doc.line(this.marginX, 12.5, this.pageWidth - this.marginX, 12.5);
    this.y = 19;
  }

  ensureSpace(neededMm: number) {
    if (this.y + neededMm > this.bottomLimit) {
      this.doc.addPage();
      this.drawContinuationHeader();
    }
  }

  drawSectionHeading(title: string, rightText?: string, titleSize = 11.5) {
    this.ensureSpace(16);
    this.doc.setFillColor(5, 150, 105);
    this.doc.rect(this.marginX, this.y, 2.5, 5.5, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(titleSize);
    this.doc.setTextColor(17, 24, 39);
    this.doc.text(title, this.marginX + 5, this.y + 4.4);
    if (rightText) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8);
      this.doc.setTextColor(113, 113, 122);
      this.doc.text(rightText, this.pageWidth - this.marginX, this.y + 4.2, { align: 'right' });
    }
    this.doc.setDrawColor(228, 228, 231);
    this.doc.line(this.marginX, this.y + 7.5, this.pageWidth - this.marginX, this.y + 7.5);
    this.y += 11.5;
  }

  drawSummaryCards(cards: PdfSummaryCard[], heightMm = 20, marginBottomMm = 25) {
    this.ensureSpace(heightMm + 6);
    const boxGap = 3.5;
    const boxW = (this.contentWidth - boxGap * (cards.length - 1)) / cards.length;

    cards.forEach((card, idx) => {
      const bx = this.marginX + idx * (boxW + boxGap);
      this.doc.setFillColor(249, 250, 251);
      this.doc.setDrawColor(228, 228, 231);
      this.doc.roundedRect(bx, this.y, boxW, heightMm, 1.8, 1.8, 'FD');

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(6.8);
      this.doc.setTextColor(113, 113, 122);
      this.doc.text(card.label, bx + 3, this.y + 5);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(13);
      this.doc.setTextColor(17, 24, 39);
      this.doc.text(card.value, bx + 3, this.y + (heightMm >= 20 ? 12.2 : 11.8));

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(6.8);
      this.doc.setTextColor(82, 82, 91);
      this.doc.text(
        truncatePdfText(card.sub, 28),
        bx + 3,
        this.y + (heightMm >= 20 ? 17.5 : 16.8)
      );
    });

    this.y += marginBottomMm;
  }

  drawTable(columns: PdfTableColumn[], rows: PdfTableRow[], emptyMessage: string) {
    if (rows.length === 0) {
      this.ensureSpace(12);
      this.doc.setFillColor(250, 250, 250);
      this.doc.setDrawColor(228, 228, 231);
      this.doc.roundedRect(this.marginX, this.y, this.contentWidth, 10, 1.5, 1.5, 'FD');
      this.doc.setFont('helvetica', 'italic');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(113, 113, 122);
      this.doc.text(emptyMessage, this.marginX + 4, this.y + 6.3);
      this.y += 14;
      return;
    }

    const drawHeaderRow = () => {
      this.ensureSpace(14);
      this.doc.setFillColor(24, 24, 27);
      this.doc.rect(this.marginX, this.y, this.contentWidth, 7.2, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.6);
      this.doc.setTextColor(244, 244, 245);
      let cx = this.marginX;
      for (const col of columns) {
        const tx = col.align === 'right' ? cx + col.width - 2 : cx + 2;
        this.doc.text(col.header, tx, this.y + 4.8, { align: col.align ?? 'left' });
        cx += col.width;
      }
      this.y += 7.2;
    };

    drawHeaderRow();

    rows.forEach((row, idx) => {
      if (this.y + 6.8 > this.bottomLimit) {
        this.doc.addPage();
        this.drawContinuationHeader();
        drawHeaderRow();
      }

      if (idx % 2 === 1) {
        this.doc.setFillColor(249, 250, 251);
        this.doc.rect(this.marginX, this.y, this.contentWidth, 6.4, 'F');
      }

      this.doc.setDrawColor(235, 235, 238);
      this.doc.line(this.marginX, this.y + 6.4, this.marginX + this.contentWidth, this.y + 6.4);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.8);

      let cx = this.marginX;
      columns.forEach((col, cIdx) => {
        const tone = row.tone?.[cIdx] ?? 'default';
        if (tone === 'emerald') this.doc.setTextColor(4, 120, 87);
        else if (tone === 'amber') this.doc.setTextColor(15, 118, 110);
        else if (tone === 'red') this.doc.setTextColor(185, 28, 28);
        else if (tone === 'blue') this.doc.setTextColor(29, 78, 216);
        else this.doc.setTextColor(39, 39, 42);

        const maxChars = Math.max(6, Math.floor(col.width / 1.75));
        const val = truncatePdfText(row.cells[cIdx] ?? '—', maxChars);
        const tx = col.align === 'right' ? cx + col.width - 2 : cx + 2;
        this.doc.text(val, tx, this.y + 4.4, { align: col.align ?? 'left' });
        cx += col.width;
      });
      this.y += 6.4;
    });

    this.y += 6;
  }

  stampFootersAndSave(footerLeftText: string, fileName: string): string {
    const totalPages = this.doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      this.doc.setPage(p);
      this.doc.setDrawColor(228, 228, 231);
      this.doc.line(
        this.marginX,
        this.pageHeight - 14,
        this.pageWidth - this.marginX,
        this.pageHeight - 14
      );
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.8);
      this.doc.setTextColor(113, 113, 122);
      this.doc.text(footerLeftText, this.marginX, this.pageHeight - 9);
      this.doc.text(`Page ${p} of ${totalPages}`, this.pageWidth - this.marginX, this.pageHeight - 9, {
        align: 'right',
      });
    }
    this.doc.save(fileName);
    return fileName;
  }
}
