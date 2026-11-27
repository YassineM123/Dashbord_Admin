// Mapping of common Unicode characters (French accents, typography) to WinAnsi/Latin1
const UNICODE_TO_WINANSI = {
  '\u00C0': '\xC0', '\u00C1': '\xC1', '\u00C2': '\xC2', '\u00C4': '\xC4',
  '\u00C7': '\xC7', '\u00C8': '\xC8', '\u00C9': '\xC9', '\u00CA': '\xCA', '\u00CB': '\xCB',
  '\u00CE': '\xCE', '\u00CF': '\xCF', '\u00D4': '\xD4', '\u00D9': '\xD9', '\u00DB': '\xDB',
  '\u00DC': '\xDC',
  '\u00E0': '\xE0', '\u00E1': '\xE1', '\u00E2': '\xE2', '\u00E4': '\xE4',
  '\u00E7': '\xE7', '\u00E8': '\xE8', '\u00E9': '\xE9', '\u00EA': '\xEA', '\u00EB': '\xEB',
  '\u00EE': '\xEE', '\u00EF': '\xEF', '\u00F4': '\xF4', '\u00F9': '\xF9', '\u00FB': '\xFB',
  '\u00FC': '\xFC',
  '\u00B0': '\xB0', // Degree symbol (N°)
  '\u2019': "'", '\u2018': "'", '\u201C': '"', '\u201D': '"',
  '\u2013': '-', '\u2014': '-', '\u2026': '...',
};

function escapePdfText(value) {
  let str = String(value ?? '');
  for (const [k, v] of Object.entries(UNICODE_TO_WINANSI)) {
    str = str.replaceAll(k, v);
  }
  // Replace characters not representable in WinAnsi/Latin1 gracefully
  str = str.replace(/[^\x00-\xFF]/g, ' ');
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

function buildContentStream(lines) {
  const commands = ['BT', '/F1 11 Tf', '50 790 Td'];
  lines.forEach((line, index) => {
    if (index > 0) {
      commands.push('0 -18 Td');
    }
    commands.push(`(${escapePdfText(line).slice(0, 110)}) Tj`);
  });
  commands.push('ET');
  return commands.join('\n');
}

export function createPdfGenerationService() {
  function createPdf(filename, lines) {
    const content = buildContentStream(lines);
    const contentLength = Buffer.byteLength(content, 'latin1');
    const objects = [
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
      '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj',
      '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj',
      `6 0 obj << /Length ${contentLength} >> stream\n${content}\nendstream endobj`,
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (const object of objects) {
      offsets.push(Buffer.byteLength(pdf, 'latin1'));
      pdf += `${object}\n`;
    }
    const xrefOffset = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    });
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    return {
      filename,
      contentType: 'application/pdf',
      base64: Buffer.from(pdf, 'latin1').toString('base64'),
    };
  }

  function createInvoicePdf(invoice) {
    return createPdf(`${invoice.number}.pdf`, [
      `${invoice.business?.name || 'Store'} - Facture ${invoice.number}`,
      `Statut: ${invoice.status} | Paiement: ${invoice.paymentStatus}`,
      `Date: ${String(invoice.issueDate || invoice.createdAt || '').slice(0, 10)}`,
      `Client: ${invoice.customer?.name || invoice.customerName || ''}`,
      `Email: ${invoice.customer?.email || ''}`,
      `Adresse: ${invoice.customer?.address || ''} ${invoice.customer?.city || ''}`,
      '',
      'Articles commandés :',
      ...(invoice.lines || []).map(
        (line) =>
          `${line.name} | Réf: ${line.sku || '-'} | Qté: ${line.quantity} | Prix: ${line.unitPrice} | Total: ${line.total}`
      ),
      '',
      `Sous-total: ${invoice.subtotal} ${invoice.currency}`,
      `TVA: ${invoice.taxTotal} ${invoice.currency}`,
      `Remise: ${invoice.discountTotal} ${invoice.currency}`,
      `Livraison: ${invoice.deliveryFee} ${invoice.currency}`,
      `Total TTC: ${invoice.total} ${invoice.currency}`,
    ]);
  }

  function createDeliveryNotePdf(note) {
    return createPdf(`${note.number}.pdf`, [
      `${note.business?.name || 'Store'} - Bon de livraison ${note.number}`,
      `Commande: ${note.orderId} | Facture: ${note.invoiceId || '-'}`,
      `Date: ${String(note.createdAt || '').slice(0, 10)}`,
      `Destinataire: ${note.customer?.name || note.customerName || ''}`,
      `Téléphone: ${note.customer?.phone || ''}`,
      `Adresse de livraison: ${note.customer?.address || ''} ${note.customer?.city || ''}`,
      '',
      'Détails de livraison :',
      `Transporteur: ${note.delivery?.company || ''}`,
      `Livreur: ${note.delivery?.driverName || ''} | Tél: ${note.delivery?.driverPhone || ''}`,
      `N° Suivi: ${note.delivery?.trackingNumber || ''}`,
      `Statut: ${note.delivery?.status || note.deliveryStatus || ''}`,
      '',
      'Colis et produits :',
      ...(note.lines || note.lineItems || []).map(
        (line) => `${line.name} | Réf: ${line.sku || '-'} | Qté: ${line.quantity} | ${line.size || '-'} / ${line.color || '-'} / ${line.material || '-'}`
      ),
    ]);
  }

  return { createInvoicePdf, createDeliveryNotePdf };
}
