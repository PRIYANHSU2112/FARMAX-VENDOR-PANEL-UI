/** Order made by the backend for Razorpay Checkout (amount in paise). */
export interface RazorpayOrder {
  keyId: string;
  orderId: string;
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
}

/** What Checkout hands back; the backend verifies the signature (never trusted here). */
export interface RazorpayResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export class PaymentCancelled extends Error {
  constructor() {
    super('Payment cancelled');
  }
}

interface Checkout {
  open: () => void;
  on: (event: 'payment.failed', fn: (r: { error?: { description?: string } }) => void) => void;
}

const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading: Promise<void> | null = null;

/** Razorpay Checkout is loaded only when someone pays (CRD §17). */
function load(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const s = Object.assign(document.createElement('script'), { src: SRC, async: true });
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error('Could not load Razorpay. Check the connection and try again.'));
    };
    document.head.append(s);
  });
  return loading;
}

/** Opens Checkout for a backend order; resolves with the payment to verify, rejects on failure or close. */
export async function payWithRazorpay(order: RazorpayOrder): Promise<RazorpayResult> {
  await load();
  const Razorpay = (window as unknown as { Razorpay?: new (options: object) => Checkout }).Razorpay;
  if (Razorpay === undefined) throw new Error('Razorpay is not available');
  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      handler: (r: RazorpayResult) => resolve(r),
      modal: { ondismiss: () => reject(new PaymentCancelled()) },
    });
    checkout.on('payment.failed', (r) => reject(new Error(r.error?.description ?? 'Payment failed')));
    checkout.open();
  });
}
