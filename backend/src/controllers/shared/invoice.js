import PDFDocument from 'pdfkit';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getR2 } from '../../config/r2.js';
import { ApiError } from '../../utils/ApiError.js';
import { gstBreakup } from '../../utils/tax.js';

const money = (p) => ((p || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
// Indian numbering: crore, lakh, thousand, hundred
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[10_000_000, 'Crore'], [100_000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  return '';
}
export function amountInWords(paise) {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return `Rupees ${words(rupees) || 'Zero'}${rest ? ` and ${words(rest)} Paise` : ''} Only`;
}

const GREEN = '#14532d';
const INK = '#1c1917';
const GREY = '#78716c';
const LINE = '#e7e5e4';
const LEFT = 36;
const WIDTH = 523;
const BOTTOM = 790;

// [heading, width, align]
const COLS = [
  ['#', 20, 'left'], ['Item', 138, 'left'], ['HSN', 38, 'left'], ['Qty', 28, 'right'], ['Rate', 48, 'right'],
  ['Disc', 40, 'right'], ['Taxable', 60, 'right'], ['GST%', 32, 'right'], ['GST', 48, 'right'], ['Amount', 71, 'right'],
];

// How the bill is (to be) paid
function paymentInfo(order) {
  if (order.paymentMethod === 'credit') {
    const days = order.buyer?.creditDays ?? 0;
    const due = order.deliveredAt ? day(new Date(new Date(order.deliveredAt).getTime() + days * 86_400_000)) : null;
    return { badge: 'ON CREDIT', color: '#b91c1c', lines: [`This bill is on credit (udhaar). Amount Rs ${money(order.total)} is not yet received with this invoice.`, due ? `Please pay by ${due} (${days} days from delivery).` : `Please pay within ${days} days of delivery.`] };
  }
  const via = { online: 'Online (Razorpay)', wallet: 'Shimla Wallet', cod: 'Cash / UPI on delivery' }[order.paymentMethod] || 'Online';
  const paid = order.paymentMethod !== 'cod' || ['delivered', 'completed'].includes(order.status) || order.paymentStatus === 'paid';
  return { badge: paid ? 'PAID' : 'PAYMENT DUE', color: paid ? '#15803d' : '#b45309', lines: [`Payment mode: ${via}`] };
}

export function buildInvoice(order, business) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: LEFT, bufferPages: true });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
    const { interState, lines, totals } = gstBreakup(order, business.state);
    const title = !business.gstin ? 'INVOICE' : totals.tax ? 'TAX INVOICE' : 'BILL OF SUPPLY';
    const pay = paymentInfo(order);
    const text = (value, x, y, { size = 9, bold = false, color = INK, ...options } = {}) => doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color).text(String(value), x, y, options);
    const rule = (y, color = LINE) => doc.moveTo(LEFT, y).lineTo(LEFT + WIDTH, y).lineWidth(0.7).strokeColor(color).stroke();

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill(GREEN);
    text(business.name, LEFT, 28, { size: 20, bold: true, color: '#ffffff', width: 320 });
    text([business.address, business.state].filter(Boolean).join(', '), LEFT, doc.y + 2, { color: '#dcfce7', width: 320 });
    if (business.gstin) text(`GSTIN: ${business.gstin}`, LEFT, doc.y + 1, { color: '#dcfce7' });
    text(title, 359, 30, { size: 17, bold: true, color: '#ffffff', width: 200, align: 'right' });
    text(order.invoiceNumber, 359, 54, { color: '#dcfce7', width: 200, align: 'right' });

    // Bill to (left) and invoice details (right)
    const a = order.addressSnapshot || {};
    const shipTo = [a.line1, a.landmark, a.state, a.pincode].filter(Boolean).join(', ');
    const party = (label, name, rest, y) => {
      text(label, LEFT, y, { size: 8, bold: true, color: GREY });
      text(name || '-', LEFT, doc.y + 2, { size: 10, bold: true, width: 280 });
      for (const row of rest.filter(Boolean)) text(row, LEFT, doc.y + 1, { width: 280 });
      return doc.y;
    };
    const b = order.buyer;
    let leftY = party('BILL TO', b ? b.name : a.name, b ? [b.address?.replace(/\s*\n\s*/g, ', '), b.mobile && `Mobile: ${b.mobile}`, b.gstin && `GSTIN: ${b.gstin}`] : [shipTo, a.mobile && `Mobile: ${a.mobile}`], 114);
    if (b) leftY = party('SHIP TO', a.name, [shipTo, a.mobile && `Mobile: ${a.mobile}`], leftY + 8);

    let rightY = 114;
    for (const [label, value] of [
      ['Invoice no.', order.invoiceNumber], ['Invoice date', day(order.deliveredAt || order.createdAt)], ['Order no.', order.number],
      order.poNumber && ['Your PO no.', order.poNumber],
      ['Place of supply', `${a.state || business.state || '-'} (${interState ? 'inter' : 'intra'}-state)`],
    ].filter(Boolean)) {
      text(label, 330, rightY, { size: 8, color: GREY, width: 70 });
      text(value, 402, rightY, { size: 8, bold: true, width: 157, align: 'right' });
      rightY = doc.y + 5;
    }
    doc.roundedRect(459, rightY + 2, 100, 22, 4).lineWidth(1.5).strokeColor(pay.color).stroke();
    text(pay.badge, 459, rightY + 9, { bold: true, color: pay.color, width: 100, align: 'center' });

    // Items
    let y = Math.max(leftY, rightY + 28) + 14;
    const row = (values, { header = false, shade = false } = {}) => {
      doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      const height = Math.max(...values.map((v, i) => doc.heightOfString(String(v), { width: COLS[i][1] - 6 }))) + 10;
      if (y + height > BOTTOM) {
        doc.addPage();
        y = LEFT;
        row(COLS.map((c) => c[0]), { header: true });
      }
      if (header || shade) doc.rect(LEFT, y, WIDTH, height).fill(header ? GREEN : '#f5f5f4');
      let x = LEFT;
      values.forEach((v, i) => {
        text(v, x + 3, y + 5, { size: 8, bold: header, color: header ? '#ffffff' : INK, width: COLS[i][1] - 6, align: COLS[i][2] });
        x += COLS[i][1];
      });
      y += height;
      rule(y);
    };
    row(COLS.map((c) => c[0]), { header: true });
    lines.forEach((l, i) => row([i + 1, l.name, l.hsn || '-', l.quantity, money(l.rate), money(l.discount), money(l.taxable), `${l.percent}%`, money(l.tax), money(l.amount)], { shade: i % 2 === 1 }));

    // Words and payment note (left), totals (right)
    const summary = [
      ['Taxable value', totals.taxable],
      ...(interState ? [['IGST', totals.igst]] : [['CGST', totals.cgst], ['SGST', totals.sgst]]),
      ...(totals.discount ? [['Discount given', totals.discount]] : []),
    ];
    if (y + 190 > BOTTOM) { doc.addPage(); y = LEFT; }
    y += 14;
    let sy = y;
    for (const [label, value] of summary) {
      text(label, 350, sy, { color: GREY, width: 110 });
      text(money(value), 460, sy, { width: 96, align: 'right' });
      sy += 16;
    }
    doc.rect(344, sy + 2, 215, 26).fill(GREEN);
    text('TOTAL (Rs)', 350, sy + 10, { bold: true, color: '#ffffff' });
    text(money(order.total), 440, sy + 9, { size: 12, bold: true, color: '#ffffff', width: 113, align: 'right' });
    sy += 36;

    text('AMOUNT IN WORDS', LEFT, y, { size: 8, bold: true, color: GREY });
    text(amountInWords(order.total), LEFT, doc.y + 2, { bold: true, width: 285 });
    text('PAYMENT', LEFT, doc.y + 10, { size: 8, bold: true, color: GREY });
    for (const line of pay.lines) text(line, LEFT, doc.y + 2, { color: order.paymentMethod === 'credit' ? pay.color : INK, bold: order.paymentMethod === 'credit', width: 285 });

    y = Math.max(doc.y, sy) + 30;
    text(`For ${business.name}`, 359, y, { bold: true, width: 200, align: 'right' });
    text('Authorised Signatory', 359, y + 40, { size: 8, color: GREY, width: 200, align: 'right' });
    text('Prices include GST. Reverse charge: No. This is a computer generated invoice.', LEFT, y + 40, { size: 8, color: GREY, width: 310 });

    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // writing in the margin must not add a page
      text(`Page ${i + 1} of ${count}`, LEFT, 815, { size: 7, color: GREY, width: WIDTH, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}

export async function invoiceUrl(order) {
  if (!order.invoiceKey) throw new ApiError(404, 'Invoice not ready');
  const { client, cfg } = await getR2();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: cfg.privateBucket, Key: order.invoiceKey }), { expiresIn: Number(cfg.signedUrlExpires || 300) });
}
