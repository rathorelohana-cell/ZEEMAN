export type Role = 'customer' | 'restaurant' | 'rider';
export type Status = 'awaiting_payment' | 'placed' | 'accepted' | 'ready' | 'picked' | 'delivered' | 'rejected' | 'cancelled';
export type PayMethod = 'online' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cod' | 'refund_due' | 'refunded';

export type Profile = { id: string; role: Role; full_name: string; phone: string; is_online: boolean; is_verified: boolean };
export type Restaurant = {
  id: string; owner_id: string; name: string; cuisine: string; address: string; phone: string;
  eta_minutes: number; cost_for_two: number; rating: number | null; is_open: boolean; is_approved: boolean; hue: number;
};
export type MenuItem = { id: string; restaurant_id: string; name: string; description: string; price: number; is_veg: boolean; is_available: boolean; sort_order: number };
export type OrderLine = { id: string; name: string; price: number; qty: number; is_veg: boolean };
export type Order = {
  id: number; customer_id: string; restaurant_id: string; rider_id: string | null; status: Status; items: OrderLine[];
  subtotal: number; delivery_fee: number; tax: number; total: number; rider_payout: number;
  pay_method: PayMethod; payment_status: PaymentStatus; razorpay_order_id: string | null;
  customer_name: string; address: string; phone: string; note: string; created_at: string;
  restaurants?: { name: string; address: string; phone: string } | null;
};
export type Settings = { delivery_fee: number; free_delivery_over: number; tax_percent: number; rider_payout: number };

export const FLOW: Status[] = ['placed', 'accepted', 'ready', 'picked', 'delivered'];
export const LABEL: Record<Status, string> = {
  awaiting_payment: 'Waiting for payment', placed: 'Order placed', accepted: 'Restaurant is preparing', ready: 'Ready for pickup',
  picked: 'Rider on the way', delivered: 'Delivered', rejected: 'Declined by restaurant', cancelled: 'Cancelled',
};
export const PAY_LABEL: Record<PaymentStatus, string> = {
  pending: 'Payment pending', paid: 'Paid', failed: 'Payment failed', cod: 'Cash on delivery', refund_due: 'Refund being processed', refunded: 'Refunded',
};
export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
export const timeOf = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const linesText = (o: Order) => o.items.map(l => `${l.qty} × ${l.name}`).join(', ');
