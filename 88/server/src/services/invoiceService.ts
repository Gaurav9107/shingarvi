import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

interface InvoiceItem {
  productName: string;
  quantity: number;
  price: number;
}

interface InvoiceData {
  orderId: string;
  orderDate: Date;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    address: string;
    city: string;
    state: string;
    pincode: string;
  };
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  shippingCost: number;
  total: number;
  paymentMethod: string;
}

const COLORS = {
  burgundy: '#70243A',
  dark: '#1E1B1A',
  body: '#4B423E',
  muted: '#776C65',
  gold: '#D6AE65',
  cream: '#F8F5EF',
  border: '#E8E1D8',
  white: '#FFFFFF',
};

const PAGE_MARGIN = 44;
const FOOTER_LINE_Y = 786;

const formatMoney = (amount: number): string =>
  Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDateStr = (dateInput: Date | string): string => {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const findBrandAsset = (filename: string): string | null => {
  const candidatePaths = [
    path.join(process.cwd(), 'public/images/brand', filename),
    path.join(__dirname, '../../public/images/brand', filename),
    path.join(__dirname, '../public/images/brand', filename),
    path.join(process.cwd(), '../AdaahJewels-Frontend/public/images/brand', filename),
    path.join(__dirname, '../../../AdaahJewels-Frontend/public/images/brand', filename),
    path.join(__dirname, '../../AdaahJewels-Frontend/public/images/brand', filename),
  ];

  return candidatePaths.find((candidate) => fs.existsSync(candidate)) || null;
};

export const generateInvoicePDF = (data: InvoiceData): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      const chunks: Buffer[] = [];
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - PAGE_MARGIN * 2;
      const rightEdge = pageWidth - PAGE_MARGIN;
      const logoPath = findBrandAsset('shingarvi-lockup-light.png');
      const markPath = findBrandAsset('shingarvi-mark.png');
      const dateFormatted = formatDateStr(data.orderDate);
      let pageNumber = 0;

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const drawPageHeader = (continued: boolean) => {
        doc.rect(0, 0, pageWidth, 104).fill(COLORS.dark);

        if (logoPath) {
          doc.image(logoPath, (pageWidth - 170) / 2, 17, { width: 170, height: 29 });
        } else if (markPath) {
          doc.image(markPath, (pageWidth - 34) / 2, 8, { width: 34, height: 34 });
          doc.font('Helvetica-Bold').fontSize(13).fillColor(COLORS.white)
            .text('S H I N G A R V I', 0, 47, { width: pageWidth, align: 'center' });
        } else {
          doc.font('Helvetica-Bold').fontSize(21).fillColor(COLORS.white)
            .text('S H I N G A R V I', 0, 20, { width: pageWidth, align: 'center' });
        }

        doc.font('Helvetica').fontSize(7.5).fillColor(COLORS.gold)
          .text('FINE JEWELLERY  ·  TIMELESS BY DESIGN', 0, 57, {
            width: pageWidth,
            align: 'center',
            characterSpacing: 1.4,
          });
        doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.white)
          .text(continued ? 'TAX INVOICE  ·  CONTINUED' : 'TAX INVOICE', 0, 76, {
            width: pageWidth,
            align: 'center',
            characterSpacing: 2,
          });
        doc.rect(0, 104, pageWidth, 2.5).fill(COLORS.gold);
        pageNumber += 1;
      };

      const drawFooter = () => {
        doc.moveTo(PAGE_MARGIN, FOOTER_LINE_Y)
          .lineTo(rightEdge, FOOTER_LINE_Y)
          .lineWidth(0.8)
          .stroke(COLORS.gold);
        doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORS.dark)
          .text('Thank you for choosing SHINGARVI', PAGE_MARGIN, FOOTER_LINE_Y + 10, {
            width: contentWidth,
            align: 'center',
          });
        doc.font('Helvetica').fontSize(7).fillColor(COLORS.muted)
          .text('FINE JEWELLERY  ·  TIMELESS BY DESIGN', PAGE_MARGIN, FOOTER_LINE_Y + 27, {
            width: contentWidth,
            align: 'center',
            characterSpacing: 1,
          });
        doc.font('Helvetica').fontSize(6.5).fillColor(COLORS.muted)
          .text(`SHINGARVI  ·  ${pageNumber}`, PAGE_MARGIN, FOOTER_LINE_Y + 39, {
            width: contentWidth,
            align: 'center',
          });
      };

      const measureText = (text: string, width: number, font: string, size: number) => {
        doc.font(font).fontSize(size);
        return doc.heightOfString(text, { width, lineGap: 2 });
      };

      const drawTableHeader = (top: number) => {
        const columns = {
          product: { x: PAGE_MARGIN + 10, width: 235 },
          quantity: { x: 292, width: 38 },
          unitPrice: { x: 338, width: 92 },
          amount: { x: 436, width: 105 },
        };

        doc.rect(PAGE_MARGIN, top, contentWidth, 27).fill(COLORS.cream);
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.dark);
        doc.text('PRODUCT / DESCRIPTION', columns.product.x, top + 9, { width: columns.product.width });
        doc.text('QTY', columns.quantity.x, top + 9, { width: columns.quantity.width, align: 'center' });
        doc.text('UNIT PRICE', columns.unitPrice.x, top + 9, { width: columns.unitPrice.width, align: 'right' });
        doc.text('AMOUNT', columns.amount.x, top + 9, { width: columns.amount.width, align: 'right' });
        doc.moveTo(PAGE_MARGIN, top + 27).lineTo(rightEdge, top + 27).lineWidth(1).stroke(COLORS.gold);
        return { columns, nextY: top + 36 };
      };

      const startNewTablePage = () => {
        drawFooter();
        doc.addPage({ size: 'A4', margin: 0 });
        drawPageHeader(true);
        return drawTableHeader(130);
      };

      const drawLabelValue = (label: string, value: string, x: number, y: number, width: number) => {
        const labelWidth = 78;
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted)
          .text(label.toUpperCase(), x, y, { width: labelWidth });
        const valueHeight = measureText(value, width - labelWidth, 'Helvetica', 8.5);
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.dark)
          .text(value, x + labelWidth, y, { width: width - labelWidth, lineGap: 2 });
        return Math.max(13, valueHeight) + 5;
      };

      drawPageHeader(false);

      const leftX = PAGE_MARGIN;
      const leftWidth = 245;
      const rightX = 322;
      const rightWidth = rightEdge - rightX;
      const detailsTop = 129;

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted)
        .text('BILLED TO', leftX, detailsTop, { characterSpacing: 1 });
      let customerY = detailsTop + 15;
      const customerName = data.customerName || 'Valued Customer';
      const nameHeight = measureText(customerName, leftWidth, 'Helvetica-Bold', 11);
      doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.dark)
        .text(customerName, leftX, customerY, { width: leftWidth });
      customerY += nameHeight + 4;

      if (data.customerEmail) {
        const emailHeight = measureText(data.customerEmail, leftWidth, 'Helvetica', 8.5);
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.body)
          .text(data.customerEmail, leftX, customerY, { width: leftWidth });
        customerY += emailHeight + 3;
      }
      if (data.customerPhone) {
        const phoneText = `Phone: ${data.customerPhone}`;
        const phoneHeight = measureText(phoneText, leftWidth, 'Helvetica', 8.5);
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.body)
          .text(phoneText, leftX, customerY, { width: leftWidth });
        customerY += phoneHeight + 6;
      }

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted)
        .text('SHIP TO', leftX, customerY, { characterSpacing: 1 });
      customerY += 13;
      const addressParts = [
        data.shippingAddress?.address,
        [data.shippingAddress?.city, data.shippingAddress?.state].filter(Boolean).join(', '),
        data.shippingAddress?.pincode ? `PIN: ${data.shippingAddress.pincode}` : '',
      ].filter(Boolean);
      const addressText = addressParts.join('\n') || 'Address not provided';
      const addressHeight = measureText(addressText, leftWidth, 'Helvetica', 8.5);
      doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.body)
        .text(addressText, leftX, customerY, { width: leftWidth, lineGap: 2 });
      customerY += addressHeight;

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted)
        .text('INVOICE DETAILS', rightX, detailsTop, { characterSpacing: 1 });
      let metaY = detailsTop + 17;
      metaY += drawLabelValue('Invoice no.', `SG-${String(data.orderId).padStart(4, '0')}`, rightX, metaY, rightWidth);
      metaY += drawLabelValue('Order ID', `#${data.orderId}`, rightX, metaY, rightWidth);
      metaY += drawLabelValue('Date', dateFormatted, rightX, metaY, rightWidth);
      metaY += drawLabelValue('Payment', data.paymentMethod || 'Online Payment', rightX, metaY, rightWidth);

      const firstTableTop = Math.max(customerY, metaY) + 19;
      let tableState = drawTableHeader(firstTableTop);
      let y = tableState.nextY;
      const bottomLimit = FOOTER_LINE_Y - 27;
      const items = data.items || [];

      items.forEach((item) => {
        const name = item.productName || 'Jewellery Item';
        const quantity = Number(item.quantity || 1);
        const price = Number(item.price || 0);
        const amount = quantity * price;
        const nameHeight = measureText(name, tableState.columns.product.width, 'Helvetica', 9);
        const rowHeight = Math.max(30, nameHeight + 13);

        if (y + rowHeight > bottomLimit) {
          tableState = startNewTablePage();
          y = tableState.nextY;
        }

        doc.font('Helvetica').fontSize(9).fillColor(COLORS.dark)
          .text(name, tableState.columns.product.x, y + 3, {
            width: tableState.columns.product.width,
            lineGap: 2,
          });
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.body)
          .text(String(quantity), tableState.columns.quantity.x, y + 3, {
            width: tableState.columns.quantity.width,
            align: 'center',
          });
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.body)
          .text(`INR ${formatMoney(price)}`, tableState.columns.unitPrice.x, y + 3, {
            width: tableState.columns.unitPrice.width,
            align: 'right',
          });
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLORS.dark)
          .text(`INR ${formatMoney(amount)}`, tableState.columns.amount.x, y + 3, {
            width: tableState.columns.amount.width,
            align: 'right',
          });

        y += rowHeight;
        doc.moveTo(PAGE_MARGIN, y).lineTo(rightEdge, y).lineWidth(0.5).stroke(COLORS.border);
      });

      const summaryRows = [
        { label: 'SUBTOTAL', value: `INR ${formatMoney(data.subtotal)}` },
        { label: 'GST', value: `INR ${formatMoney(data.tax)}` },
        { label: 'SHIPPING', value: `INR ${formatMoney(data.shippingCost)}` },
      ];
      const summaryHeight = summaryRows.length * 18 + 43;
      if (y + summaryHeight > bottomLimit) {
        drawFooter();
        doc.addPage({ size: 'A4', margin: 0 });
        drawPageHeader(true);
        doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.muted)
          .text('ORDER SUMMARY', PAGE_MARGIN, 132, { characterSpacing: 1 });
        y = 152;
      } else {
        y += 14;
      }

      const summaryX = 337;
      const summaryWidth = rightEdge - summaryX;
      summaryRows.forEach(({ label, value }) => {
        doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.muted)
          .text(label, summaryX, y, { width: 100 });
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.dark)
          .text(value, summaryX + 100, y, { width: summaryWidth - 100, align: 'right' });
        y += 18;
      });

      doc.moveTo(summaryX, y + 1).lineTo(rightEdge, y + 1).lineWidth(1).stroke(COLORS.gold);
      y += 10;
      const calculatedTotal = Number(data.subtotal || 0)
        + Number(data.tax || 0)
        + Number(data.shippingCost || 0);
      const displayTotal = Number(data.total) > 0 ? Number(data.total) : calculatedTotal;
      doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORS.dark)
        .text('TOTAL', summaryX, y, { width: 100 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.burgundy)
        .text(`INR ${formatMoney(displayTotal)}`, summaryX + 100, y - 1, {
          width: summaryWidth - 100,
          align: 'right',
        });

      drawFooter();
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
