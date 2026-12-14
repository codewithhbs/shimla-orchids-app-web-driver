import PDFDocument from 'pdfkit';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getR2 } from '../../config/r2.js';
import { ApiError } from '../../utils/ApiError.js';
import { gstBreakup } from '../../utils/tax.js';

const money = (p) => ((p || 0) / 100).toFixed(2);

// [heading, x, width, align]
const COLS = [
  ['Item', 30, 150, 'left'], ['HSN', 182, 48, 'left'], ['Qty', 232, 25, 'right'], ['Rate', 260, 50, 'right'],
  ['Disc', 312, 42, 'right'], ['Taxable', 356, 55, 'right'], ['GST%', 413, 30, 'right'], ['GST', 445, 48, 'right'], ['Amount', 497, 68, 'right'],
];

export function buildInvoice(order, business) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 30 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
    const { interState, lines, totals } = gstBreakup(order, business.state);
    const title = !business.gstin ? 'Invoice' : totals.tax ? 'Tax Invoice' : 'Bill of Supply';

    doc.fontSize(18).text(business.name);
    doc.fontSize(9).text([business.address, business.state].filter(Boolean).join(', '));
    if (business.gstin) doc.text(`GSTIN: ${business.gstin}`);
    doc.moveDown().fontSize(14).text(title);
    doc.fontSize(9).text(`Invoice: ${order.invoiceNumber}`).text(`Order: ${order.number}${order.poNumber ? `  |  Your PO: ${order.poNumber}` : ''}`)
      .text(`Date: ${new Date(order.deliveredAt || order.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    const a = order.addressSnapshot || {};
    doc.moveDown().text(`Bill to: ${[a.name, a.mobile, a.line1, a.state, a.pincode].filter(Boolean).join(', ')}`);
    if (order.buyer) doc.text(`Buyer: ${[order.buyer.name, order.buyer.address].filter(Boolean).join(', ')}${order.buyer.gstin ? `  |  GSTIN: ${order.buyer.gstin}` : ''}`);
    if (order.paymentMethod === 'credit') doc.text(`Payment: on credit, due in ${order.buyer?.creditDays ?? 0} days from delivery`);
    doc.text(`Place of supply: ${a.state || business.state || '-'} (${interState ? 'inter-state' : 'intra-state'})`);
    doc.moveDown();

    doc.fontSize(8);
    let y = doc.y;
    const row = (values) => {
      const height = Math.max(...values.map((v, i) => doc.heightOfString(String(v), { width: COLS[i][2] })));
      if (y + height > 780) { doc.addPage(); y = 30; }
      values.forEach((v, i) => doc.text(String(v), COLS[i][1], y, { width: COLS[i][2], align: COLS[i][3] }));
      y += height + 5;
    };
    row(COLS.map((c) => c[0]));
    for (const l of lines) row([l.name, l.hsn || '-', l.quantity, money(l.rate), money(l.discount), money(l.taxable), l.percent, money(l.tax), money(l.amount)]);

    const summary = [
      ['Taxable value', totals.taxable],
      ...(interState ? [['IGST', totals.igst]] : [['CGST', totals.cgst], ['SGST', totals.sgst]]),
      ['Discount given', totals.discount], ['Total (Rs)', order.total],
    ];
    if (y + summary.length * 14 > 780) { doc.addPage(); y = 30; }
    y += 8;
    for (const [label, value] of summary) {
      doc.text(label, 340, y, { width: 140, align: 'right' }).text(money(value), 485, y, { width: 80, align: 'right' });
      y += 14;
    }
    doc.text('All amounts in Rs. Prices include GST. Reverse charge: No', 30, y + 6, { width: 535 });
    doc.end();
  });
}

export async function invoiceUrl(order) {
  if (!order.invoiceKey) throw new ApiError(404, 'Invoice not ready');
  const { client, cfg } = await getR2();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: cfg.privateBucket, Key: order.invoiceKey }), { expiresIn: Number(cfg.signedUrlExpires || 300) });
}
