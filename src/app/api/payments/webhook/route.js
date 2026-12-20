import { NextResponse } from 'next/server';
import { processPaymentWebhook } from '@/services/paymentService';

/**
 * Provider-signed server-side payment webhook.
 * Validates HMAC-SHA256 signature in `x-payment-signature` header,
 * verifies amount/currency/voucher, and reconciles idempotently.
 */
export async function POST(request) {
  try {
    const signature = request.headers.get('x-payment-signature');
    const payload = await request.json();

    const result = await processPaymentWebhook(payload, signature);
    if (!result.ok) {
      return NextResponse.json({ success: false, message: result.message }, { status: result.statusCode || 400 });
    }

    return NextResponse.json({
      success: true,
      idempotent: Boolean(result.idempotent),
      message: result.message,
      data: {
        transactionRef: result.transaction?.transactionRef,
        status: result.transaction?.status,
        receiptNumber: result.reconciliation?.receipt?.receiptNumber || null,
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message || 'Webhook processing error' }, { status: 500 });
  }
}
