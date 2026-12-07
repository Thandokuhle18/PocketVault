begin;

select no_plan();

-- These fixtures are owned by the test's postgres connection. Requests below
-- switch to authenticated and set request.jwt.claim.sub to exercise RLS.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
) values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'owner-a@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Owner A","is_18_or_older":true}'),
  ('20000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'owner-b@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Owner B","is_18_or_older":true}'),
  ('30000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'staff-a@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Staff A","is_18_or_older":true}'),
  ('40000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'nobody@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"No Business","is_18_or_older":true}');

insert into public.businesses (id, name, type, stage, owner_id) values
  ('a0000000-0000-0000-0000-000000000001', 'Business A', 'Bakery or catering', 'Operating', '10000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002', 'Business B', 'Bakery or catering', 'Operating', '20000000-0000-0000-0000-000000000002');

insert into public.invites (id, business_id, email) values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'staff-a@example.test'),
  ('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'pending-a@example.test'),
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'pending-b@example.test');

insert into public.memberships (business_id, user_id, role) values
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Owner'),
  ('a0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 'Staff'),
  ('b0000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Owner');
insert into public.plan_lines (id, business_id, kind, name, amount) values
  ('a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Monthly expense', 'Rent A', 100),
  ('b2000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Monthly expense', 'Rent B', 100);
insert into public.transactions (id, business_id, created_by, description, amount, type, category, payment_method, status) values
  ('a3000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Income A', 100, 'Income', 'Product sales', 'Cash', 'Approved'),
  ('b3000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Income B', 100, 'Income', 'Product sales', 'Cash', 'Approved');
insert into public.bills (id, business_id, name, amount, due_date, category) values
  ('a4000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Bill A', 100, current_date, 'Rent'),
  ('b4000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Bill B', 100, current_date, 'Rent');
insert into public.flags (id, business_id, transaction_id, rule) values
  ('a5000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'Large cash'),
  ('b5000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'b3000000-0000-0000-0000-000000000002', 'Large cash');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

-- Every RLS table has a cross-business SELECT test.
select is((select count(*)::int from public.profiles where id = '20000000-0000-0000-0000-000000000002'), 0, 'profiles: Business A cannot SELECT Business B profile');
select is((select count(*)::int from public.businesses where id = 'b0000000-0000-0000-0000-000000000002'), 0, 'businesses: A cannot SELECT B');
select is((select count(*)::int from public.memberships where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'memberships: A cannot SELECT B');
select is((select count(*)::int from public.invites where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'invites: A cannot SELECT B');
select is((select count(*)::int from public.plan_lines where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'plan_lines: A cannot SELECT B');
select is((select count(*)::int from public.transactions where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'transactions: A cannot SELECT B');
select is((select count(*)::int from public.transaction_audits where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'transaction_audits: A cannot SELECT B');
select is((select count(*)::int from public.bills where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'bills: A cannot SELECT B');
select is((select count(*)::int from public.flags where business_id = 'b0000000-0000-0000-0000-000000000002'), 0, 'flags: A cannot SELECT B');

-- UPDATE and DELETE must affect zero rows. RLS normally hides these rows rather
-- than raising an error, so assert the RETURNING row count.
with changed as (update public.profiles set full_name = 'Compromised' where id = '20000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'profiles: A cannot UPDATE B');
with changed as (update public.businesses set name = 'Compromised' where id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'businesses: A cannot UPDATE B');
with changed as (update public.memberships set role = 'Staff' where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'memberships: A cannot UPDATE B');
with changed as (update public.invites set status = 'Revoked' where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'invites: A cannot UPDATE B');
with changed as (update public.plan_lines set amount = 999 where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'plan_lines: A cannot UPDATE B');
with changed as (update public.transactions set amount = 999 where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'transactions: A cannot UPDATE B');
select throws_ok($q$update public.transaction_audits set reason = reason where business_id = 'b0000000-0000-0000-0000-000000000002'$q$, null, null, 'transaction_audits: A cannot UPDATE B');
with changed as (update public.bills set amount = 999 where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from changed), 0, 'bills: A cannot UPDATE B');
select throws_ok($q$update public.flags set status = 'Reviewed' where business_id = 'b0000000-0000-0000-0000-000000000002'$q$, null, null, 'flags: authenticated users cannot UPDATE B flags');

with gone as (delete from public.profiles where id = '20000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'profiles: A cannot DELETE B');
with gone as (delete from public.businesses where id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'businesses: A cannot DELETE B');
with gone as (delete from public.memberships where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'memberships: A cannot DELETE B');
with gone as (delete from public.invites where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'invites: A cannot DELETE B');
with gone as (delete from public.plan_lines where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'plan_lines: A cannot DELETE B');
with gone as (delete from public.transactions where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'transactions: A cannot DELETE B');
select throws_ok($q$delete from public.transaction_audits where business_id = 'b0000000-0000-0000-0000-000000000002'$q$, null, null, 'transaction_audits: A cannot DELETE B');
with gone as (delete from public.bills where business_id = 'b0000000-0000-0000-0000-000000000002' returning 1) select is((select count(*)::int from gone), 0, 'bills: A cannot DELETE B');
select throws_ok($q$delete from public.flags where business_id = 'b0000000-0000-0000-0000-000000000002'$q$, null, null, 'flags: authenticated users cannot DELETE B flags');

-- Inserts targeting B must be rejected. Rows with no client INSERT policy
-- are covered too, so every table's policy surface has an executable test.
select throws_ok($q$insert into public.profiles(id,email,full_name,is_18_or_older) values ('90000000-0000-0000-0000-000000000009','intruder@example.test','Intruder',true)$q$, null, null, 'profiles: A cannot INSERT a profile into B');
select throws_ok($q$insert into public.businesses(id,name,type,stage,owner_id) values ('90000000-0000-0000-0000-000000000009','Intruder Business','Other','Idea','10000000-0000-0000-0000-000000000001')$q$, null, null, 'businesses: A cannot INSERT as B owner');
select throws_ok($q$insert into public.memberships(business_id,user_id,role) values ('b0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Staff')$q$, null, null, 'memberships: A cannot INSERT membership in B');
select throws_ok($q$insert into public.invites(business_id,email) values ('b0000000-0000-0000-0000-000000000002','intruder@example.test')$q$, null, null, 'invites: A cannot INSERT into B');
select throws_ok($q$insert into public.plan_lines(business_id,kind,name,amount) values ('b0000000-0000-0000-0000-000000000002','Monthly expense','Intruder',1)$q$, null, null, 'plan_lines: A cannot INSERT into B');
select throws_ok($q$insert into public.transactions(business_id,created_by,description,amount,type,category,payment_method) values ('b0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Intruder',1,'Income','Product sales','Cash')$q$, null, null, 'transactions: A cannot INSERT into B');
select throws_ok($q$insert into public.transaction_audits(business_id,transaction_id,action) values ('b0000000-0000-0000-0000-000000000002','b3000000-0000-0000-0000-000000000002','Edited')$q$, null, null, 'transaction_audits: A cannot INSERT into B');
select throws_ok($q$insert into public.bills(business_id,name,amount,due_date,category) values ('b0000000-0000-0000-0000-000000000002','Intruder',1,current_date,'Rent')$q$, null, null, 'bills: A cannot INSERT into B');
select throws_ok($q$insert into public.flags(business_id,transaction_id,rule) values ('b0000000-0000-0000-0000-000000000002','b3000000-0000-0000-0000-000000000002','Large cash')$q$, null, null, 'flags: A cannot INSERT into B');

-- A signed-in user with no Membership sees zero rows in every RLS table.
select set_config('request.jwt.claim.sub', '40000000-0000-0000-0000-000000000004', true);
select is((select count(*)::int from public.profiles), 1, 'no-business user sees only their own profile');
select is((select count(*)::int from public.businesses), 0, 'no-business user sees no businesses');
select is((select count(*)::int from public.memberships), 0, 'no-business user sees no memberships');
select is((select count(*)::int from public.invites), 0, 'no-business user sees no invites');
select is((select count(*)::int from public.plan_lines), 0, 'no-business user sees no plan lines');
select is((select count(*)::int from public.transactions), 0, 'no-business user sees no transactions');
select is((select count(*)::int from public.transaction_audits), 0, 'no-business user sees no audits');
select is((select count(*)::int from public.bills), 0, 'no-business user sees no bills');
select is((select count(*)::int from public.flags), 0, 'no-business user sees no flags');

-- Staff cannot approve their own pending expense; Owner can approve it.
select set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000003', true);
insert into public.transactions (id,business_id,created_by,description,amount,type,category,payment_method,status) values
 ('a3000000-0000-0000-0000-000000000010','a0000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000003','Staff expense',2500,'Expense','Stock','EFT','Pending');
with changed as (update public.transactions set status = 'Approved' where id = 'a3000000-0000-0000-0000-000000000010' returning 1) select is((select count(*)::int from changed), 0, 'staff cannot approve their own transaction');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
update public.transactions set status = 'Approved' where id = 'a3000000-0000-0000-0000-000000000010';
select is((select status::text from public.transactions where id = 'a3000000-0000-0000-0000-000000000010'), 'Approved', 'Owner can approve a pending Staff transaction');
select is((select count(*)::int from public.transaction_audits where transaction_id = 'a3000000-0000-0000-0000-000000000010' and action = 'Approved'), 1, 'approval writes one audit row');
update public.transactions set amount = 2600 where id = 'a3000000-0000-0000-0000-000000000010';
select is((select count(*)::int from public.transaction_audits where transaction_id = 'a3000000-0000-0000-0000-000000000010' and action = 'Edited'), 1, 'editing a transaction writes an audit row');
select throws_ok($q$update public.transaction_audits set reason = 'tampered' where transaction_id = 'a3000000-0000-0000-0000-000000000010'$q$, null, null, 'normal user cannot edit audit rows');
select throws_ok($q$delete from public.transaction_audits where transaction_id = 'a3000000-0000-0000-0000-000000000010'$q$, null, null, 'normal user cannot delete audit rows');

-- The review RPC is the only client path for the narrowly scoped flag update.
select lives_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', '  Checked and explained  ')$q$, 'Owner A can review an Open flag in Business A');
select is((select status::text from public.flags where id = 'a5000000-0000-0000-0000-000000000001'), 'Reviewed', 'review RPC changes flag status');
select is((select review_note from public.flags where id = 'a5000000-0000-0000-0000-000000000001'), 'Checked and explained', 'review RPC trims and saves note');
select is((select reviewed_by from public.flags where id = 'a5000000-0000-0000-0000-000000000001'), '10000000-0000-0000-0000-000000000001'::uuid, 'review RPC records reviewer');
select throws_ok($q$select public.review_flag('b5000000-0000-0000-0000-000000000002', 'Not my business')$q$, '42501', null, 'Owner A cannot review Business B flag');
set local role postgres;
select is((select status::text from public.flags where id = 'b5000000-0000-0000-0000-000000000002'), 'Open', 'Business B flag remains unchanged after denied review');
select is((select review_note from public.flags where id = 'b5000000-0000-0000-0000-000000000002'), null, 'Business B review note remains unchanged');
set local role authenticated;
select set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000003', true);
select throws_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', 'Staff cannot review')$q$, '42501', null, 'Staff cannot review a flag');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select throws_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', '  ')$q$, '22023', null, 'review note shorter than three trimmed characters is rejected');
select throws_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', repeat('x', 201))$q$, '22023', null, 'review note longer than 200 characters is rejected');
select throws_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', 'Already reviewed again')$q$, '55000', null, 'already Reviewed flag cannot be reviewed again');
select ok(not has_function_privilege('anon', 'public.review_flag(uuid,text)', 'EXECUTE'), 'anon has no EXECUTE grant for review RPC');
select ok(has_function_privilege('authenticated', 'public.review_flag(uuid,text)', 'EXECUTE'), 'authenticated has EXECUTE grant for review RPC');
set local role anon;
select throws_ok($q$select public.review_flag('a5000000-0000-0000-0000-000000000001', 'Anonymous call')$q$, '42501', null, 'anon cannot execute review RPC');
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

select * from finish();
rollback;
