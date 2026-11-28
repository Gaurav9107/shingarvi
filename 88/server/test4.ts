import { config } from 'dotenv';
config({ path: 'server/.env' });
import { generateInvoicePDF } from './src/services/invoiceService';
import { sendInvoiceEmail } from './src/services/emailService';

async function run() {
  try {
    const invoiceData = {
      orderId: '123',
      orderDate: new Date(),
      customerName: 'Test',
      customerEmail: 'test@example.com',
      customerPhone: '999',
      shippingAddress: { address: 'A', city: 'C', state: 'S', pincode: '123' },
      items: [{ productName: 'P', quantity: 1, price: 100 }],
      subtotal: 100,
      tax: 0,
      shippingCost: 0,
      total: 100,
      paymentMethod: 'cod'
    };
    console.log('Generating PDF...');
    const pdfBuffer = await generateInvoicePDF(invoiceData);
    console.log('PDF Generated. Sending email...');
    await sendInvoiceEmail('test@example.com', 'Test User', '123', pdfBuffer);
    console.log('SUCCESS');
  } catch(e: any) {
    console.log('ERROR:', e.message, e.stack);
  }
}
run();
