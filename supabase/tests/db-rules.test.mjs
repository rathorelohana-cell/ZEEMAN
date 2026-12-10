import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
const ex = s => db.exec(s);
await ex(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true),'')::uuid $$;
grant usage on schema auth to authenticated, service_role; grant execute on function auth.uid() to authenticated, service_role;
create publication supabase_realtime;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
await ex(fs.readFileSync(process.argv[2], 'utf8'));
const U = { cust: '00000000-0000-0000-0000-00000000000a', rest: '00000000-0000-0000-0000-00000000000b', rider: '00000000-0000-0000-0000-00000000000c', rider2: '00000000-0000-0000-0000-00000000000d', evil: '00000000-0000-0000-0000-00000000000e' };
await ex(`insert into auth.users values ('${U.cust}','{"role":"customer","full_name":"C"}'),('${U.rest}','{"role":"restaurant"}'),('${U.rider}','{"role":"rider"}'),('${U.rider2}','{"role":"rider"}'),('${U.evil}','{"role":"admin"}')`); console.log('admin signup ->', (await db.query(`select role from profiles where id='${U.evil}'`)).rows);
await as(U.rider, `select rider_accept_order(1)`, 'unverified rider (should FAIL)'); await ex("update profiles set is_verified=true where role='rider'");
async function as(uid, sql, label) {
  try {
    await ex(`reset role; select set_config('request.uid','${uid}',false); set role authenticated;`);
    const r = await db.query(sql);
    console.log('OK  ', label, JSON.stringify(r.rows).slice(0, 160));
    return r.rows;
  } catch (e) { console.log('FAIL', label, '->', e.message); } finally { await ex('reset role'); }
}
const rid = (await as(U.rest, `insert into restaurants(owner_id,name,cuisine) values ('${U.rest}','Test Dhaba','North Indian') returning id`, 'restaurant creates'))[0].id;
await as(U.cust, `insert into restaurants(owner_id,name) values ('${U.cust}','Fake')`, 'customer creates restaurant (should FAIL)');
await as(U.rest, `update restaurants set is_approved=true`, 'owner self-approves (should FAIL)');
await as(U.cust, `select * from restaurants`, 'customer sees unapproved (should be empty)');
const items = await as(U.rest, `insert into menu_items(restaurant_id,name,price,is_veg) values ('${rid}','Paneer',280,true),('${rid}','Naan',60,true) returning id,name`, 'owner adds menu');
await ex(`update restaurants set is_approved=true`);
await as(U.cust, `select place_order('${rid}', '[{"id":"${items[0].id}","qty":2}]', 'cod', 'C','addr','99')`, 'order while closed (should FAIL)');
await as(U.rest, `update restaurants set is_open=true`, 'owner opens');
await as(U.cust, `update profiles set role='restaurant'`, 'customer changes role (should FAIL)');
const o1 = (await as(U.cust, `select * from place_order('${rid}', '[{"id":"${items[0].id}","qty":2},{"id":"${items[1].id}","qty":1}]', 'cod', 'C','addr','99')`, 'customer COD order'))[0];
console.log('     totals', o1.subtotal, o1.delivery_fee, o1.tax, o1.total, o1.status);
const o2 = (await as(U.cust, `select * from place_order('${rid}', '[{"id":"${items[1].id}","qty":1}]', 'online', 'C','addr','99')`, 'customer online order'))[0];
await as(U.rest, `select id,status from orders`, 'restaurant sees only placed (not awaiting payment)');
await as(U.cust, `update orders set status='delivered'`, 'customer edits order directly (should FAIL)');
await as(U.cust, `select mark_order_paid('x','y')`, 'customer marks paid (should FAIL)');
await as(U.rider, `select id from orders`, 'rider sees nothing yet');
await as(U.rest, `select status from restaurant_update_order(${o1.id},'ready')`, 'skip to ready (should FAIL)');
await as(U.rest, `select status from restaurant_update_order(${o1.id},'accepted')`, 'accept');
await as(U.rest, `select status from restaurant_update_order(${o1.id},'ready')`, 'ready');
await as(U.rider, `select id from orders`, 'rider sees ready job');
await as(U.rider, `select status from rider_accept_order(${o1.id})`, 'rider1 accepts');
await as(U.rider2, `select status from rider_accept_order(${o1.id})`, 'rider2 accepts same (should FAIL)');
await as(U.rider2, `select id from orders`, 'rider2 sees nothing');
await as(U.rider, `select status,payment_status from rider_mark_delivered(${o1.id})`, 'delivered, COD paid');
await ex(`update orders set razorpay_order_id='order_X' where id=${o2.id}`);
await ex(`set role service_role`); console.log('svc', (await db.query(`select status,payment_status from mark_order_paid('order_X','pay_1')`)).rows); await ex('reset role');
await as(U.rest, `select id,status from orders order by id`, 'restaurant now sees paid online order');
await as(U.cust, `select status from customer_cancel_order(${o1.id})`, 'cancel delivered (should FAIL)');
await as(U.cust, `select status,payment_status from customer_cancel_order(${o2.id})`, 'cancel paid placed -> refund_due');
