import PDFDocument from 'pdfkit';
import { PLATFORM_CONFIG } from '../config/platform.ts';
import { Client, Payment, Therapist } from '../types.ts';

export function buildGstInvoicePdf(params: {
  payment: Payment;
  therapist: Therapist;
  client: Client;
}): Promise<Buffer> {
  const { payment, therapist, client } = params;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const teal = '#0F766E';
    const slate900 = '#0F172A';
    const slate600 = '#475569';
    const border = '#CBD5E1';

    // Top Header Bar
    doc.rect(48, 48, 499, 64).fill('#F8FAFC').stroke(border);
    doc
      .fillColor(teal)
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('UNFAZED TAX INVOICE', 64, 64);

    doc
      .fillColor(slate600)
      .fontSize(9.5)
      .font('Helvetica')
      .text(`Invoice No: ${payment.invoiceNumber}`, 360, 64, { align: 'right', width: 170 })
      .text(
        `Date: ${new Date(payment.capturedAt || payment.createdAt).toLocaleDateString('en-IN')}`,
        360,
        79,
        { align: 'right', width: 170 }
      )
      .text(`SAC Code: ${PLATFORM_CONFIG.sacCode}`, 360, 94, { align: 'right', width: 170 });

    // Provider & Recipient columns
    const topY = 136;
    doc.fillColor(slate600).fontSize(9).font('Helvetica-Bold').text('PRACTITIONER / SUPPLIER', 48, topY);
    doc
      .fillColor(slate900)
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(therapist.name, 48, topY + 16)
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(slate600)
      .text(therapist.practiceName, 48, topY + 32)
      .text(therapist.city, 48, topY + 46)
      .text(`GSTIN: ${therapist.gstin || 'Unregistered / Exempt'}`, 48, topY + 60)
      .text(`Email: ${therapist.email}`, 48, topY + 74);

    doc.fillColor(slate600).fontSize(9).font('Helvetica-Bold').text('BILLED TO CLIENT', 310, topY);
    doc
      .fillColor(slate900)
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(client.name, 310, topY + 16)
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(slate600)
      .text(client.email, 310, topY + 32)
      .text(client.phone || 'Phone not provided', 310, topY + 46)
      .text(`Timezone: ${client.timezone}`, 310, topY + 60);

    // Line items table
    const tableTop = 250;
    doc.rect(48, tableTop, 499, 26).fill(teal);
    doc
      .fillColor('#FFFFFF')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text('Description', 60, tableTop + 8)
      .text('SAC', 315, tableTop + 8)
      .text('Taxable (INR)', 365, tableTop + 8, { width: 80, align: 'right' })
      .text('Total (INR)', 455, tableTop + 8, { width: 80, align: 'right' });

    const taxableValue = Number((payment.grossAmountInr - payment.gstAmountInr).toFixed(2));
    const cgst = Number((payment.gstAmountInr / 2).toFixed(2));
    const sgst = Number((payment.gstAmountInr - cgst).toFixed(2));

    const rowY = tableTop + 36;
    doc
      .fillColor(slate900)
      .fontSize(10)
      .font('Helvetica')
      .text(payment.description, 60, rowY, { width: 245 })
      .text(PLATFORM_CONFIG.sacCode, 315, rowY)
      .text(`Rs. ${taxableValue.toLocaleString('en-IN')}`, 365, rowY, { width: 80, align: 'right' })
      .text(`Rs. ${payment.grossAmountInr.toLocaleString('en-IN')}`, 455, rowY, {
        width: 80,
        align: 'right',
      });

    doc.moveTo(48, rowY + 30).lineTo(547, rowY + 30).stroke(border);

    // Tax & Summary breakdown
    const summaryY = rowY + 48;
    const summaryRows = [
      ['Taxable Value', `Rs. ${taxableValue.toLocaleString('en-IN')}`],
      [`CGST (${PLATFORM_CONFIG.gstRatePercent / 2}%)`, `Rs. ${cgst.toLocaleString('en-IN')}`],
      [`SGST (${PLATFORM_CONFIG.gstRatePercent / 2}%)`, `Rs. ${sgst.toLocaleString('en-IN')}`],
    ];

    summaryRows.forEach(([label, val], idx) => {
      const y = summaryY + idx * 20;
      doc
        .fillColor(slate600)
        .fontSize(9.5)
        .font('Helvetica')
        .text(label, 310, y, { width: 135, align: 'right' })
        .fillColor(slate900)
        .text(val, 455, y, { width: 80, align: 'right' });
    });

    const totalBoxY = summaryY + 68;
    doc.rect(310, totalBoxY, 237, 34).fill('#F0FDFA').stroke(teal);
    doc
      .fillColor(teal)
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('TOTAL PAID', 322, totalBoxY + 11)
      .text(`Rs. ${payment.grossAmountInr.toLocaleString('en-IN')}`, 445, totalBoxY + 11, {
        width: 90,
        align: 'right',
      });

    // Payment Ledger details
    const footerInfoY = totalBoxY + 60;
    doc
      .fillColor(slate600)
      .fontSize(9)
      .font('Helvetica')
      .text(`Payment Gateway Reference: ${payment.gatewayTransactionId || payment.orderId}`, 48, footerInfoY)
      .text(`Payment Method: ${payment.method} · Status: ${payment.status.toUpperCase()}`, 48, footerInfoY + 15)
      .text(
        'This is a computer-generated GST tax invoice issued via Unfazed Practice Management.',
        48,
        footerInfoY + 42
      );

    doc.end();
  });
}
