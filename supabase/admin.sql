-- Run these in Supabase > SQL Editor. They are for you, the ZEEMAN operator.

-- Restaurants waiting for approval
select id, name, cuisine, address, phone, created_at from restaurants where not is_approved order by created_at;
-- Approve one (paste its id)
update restaurants set is_approved = true where id = 'PASTE-RESTAURANT-ID';

-- Riders waiting for verification (check their ID and driving licence first)
select p.id, p.full_name, p.phone, u.email, p.created_at from profiles p join auth.users u on u.id = p.id
where p.role = 'rider' and not p.is_verified order by p.created_at;
update profiles set is_verified = true where id = 'PASTE-RIDER-ID';

-- Refunds to issue in the Razorpay dashboard, then mark them done here
select id, total, razorpay_payment_id, status, created_at from orders where payment_status = 'refund_due';
update orders set payment_status = 'refunded' where id = 0; -- order number

-- Change fees without an app update
update settings set delivery_fee = 39, free_delivery_over = 499, tax_percent = 5, rider_payout = 45;
