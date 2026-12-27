-- Store review demo account (App Store + Google Play).
--
-- Reviewers sign in as appreview@firstpayday.app and, as part of the review, test
-- "Delete account", which wipes the login and its home. This function puts both back.
-- Run it before every store submission (and after any rejection):
--
--   select public.reseed_review_account('<the password in both store consoles>');
--
-- It removes whatever is left of the demo login and its home, then recreates the login
-- with that password and a fresh "Apple Home": three kids, starter chores, approvals
-- waiting, one sent-back chore, history, a running promotion, family tax and a payout.
-- Only the service role (SQL editor, service key) may run it, and it can only ever touch
-- this one email address.

create or replace function public.reseed_review_account(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  c_email constant text := 'appreview@firstpayday.app';
  v_uid uuid;
  v_hid uuid;
  v_now timestamptz := now();
  v_row record;
  v_kid uuid;
  v_chore public.chores;
  v_sub uuid;
  v_at timestamptz;
begin
  if p_password is null or length(p_password) < 8 then
    raise exception 'password must be at least 8 characters' using errcode = '22023';
  end if;

  -- 1. Remove what is left of the demo login and the homes it owns.
  select u.id into v_uid from auth.users u where lower(u.email) = c_email;
  if v_uid is not null then
    delete from public.households h
     where h.id in (select m.household_id from public.household_members m
                     where m.user_id = v_uid and m.role = 'owner');
    delete from auth.users u where u.id = v_uid;
  end if;

  -- 2. Recreate the login, already confirmed, with the given password.
  v_uid := gen_random_uuid();
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', c_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)), v_now,
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('sub', v_uid::text, 'email', c_email, 'locale', 'en',
                       'email_verified', true, 'phone_verified', false),
    v_now, v_now, '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_uid, v_uid::text, 'email',
    jsonb_build_object('sub', v_uid::text, 'email', c_email, 'locale', 'en',
                       'email_verified', true, 'phone_verified', false),
    v_now, v_now, v_now
  );

  -- Act as the demo parent for the rest, so the app's own functions do the work.
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform set_config('request.jwt.claims',
                     jsonb_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);

  -- 3. The home. Complimentary plan, so it never goes read-only on a reviewer.
  v_hid := public.create_household('Apple Home', 'America/Toronto', 'CAD', 'en');
  update public.household_members set display_name = 'Demo Parent'
   where household_id = v_hid and user_id = v_uid;
  update public.subscriptions set plan = 'comp' where household_id = v_hid;
  update public.households set tax_enabled = true, tax_percent = 10 where id = v_hid;

  -- 4. Kids (one with a French board).
  insert into public.kids (household_id, name, color, sort_order, locale) values
    (v_hid, 'Emma', '#E08A1E', 0, null),
    (v_hid, 'Liam', '#16707F', 1, null),
    (v_hid, U&'Chlo\00E9', '#6A4C9C', 2, 'fr');

  -- 5. Starter chores, copied from the templates the same way the app does.
  insert into public.chores (
    household_id, template_key, title, description, emoji, price_cents, unit_label, max_quantity,
    repeat_kind, repeat_every_days, scope, category, subtasks, translations, sort_order
  )
  select v_hid, t.key, t.title, t.description, t.emoji, t.price_cents, t.unit_label, t.max_quantity,
         t.repeat_kind, t.repeat_every_days, t.scope, coalesce(t.category, 'other'),
         coalesce(t.subtasks, '[]'::jsonb),
         (select jsonb_object_agg(x.locale,
                   jsonb_build_object('title', x.title, 'description', x.description,
                                      'unit_label', x.unit_label, 'note_for_kids', null)
                   || case when jsonb_array_length(coalesce(x.subtasks, '[]'::jsonb)) > 0
                           then jsonb_build_object('subtasks', x.subtasks) else '{}'::jsonb end)
            from public.chore_templates x where x.key = t.key),
         k.ord - 1
    from unnest(array['make_bed','morning_routine','bin_boss','laundry','sous_chef',
                      'bathroom_deep','shoe_station','baseboards','kitchen_cabinets'])
         with ordinality as k(key, ord)
    join public.chore_templates t on t.key = k.key and t.locale = 'en';

  -- 6. A promotion that is running whenever this is re-run.
  insert into public.promotions (household_id, name, starts_at, ends_at, bonus_kind, bonus_value, created_by)
  values (v_hid, 'Weekend boost', v_now - interval '4 days', v_now + interval '60 days', 'percent', 20, v_uid);

  -- 7. What the kids did: history, one chore sent back, and approvals waiting.
  for v_row in
    select * from (values
      ('Emma',          'make_bed',      1, interval '9 days',   'approve',   null::text, 0),
      ('Liam',          'bin_boss',      1, interval '8 days',   'approve',   null, 0),
      ('Emma',          'laundry',       1, interval '7 days',   'approve',   'Folded and put away. Thank you!', 100),
      (U&'Chlo\00E9',   'shoe_station',  1, interval '6 days',   'approve',   null, 0),
      ('Liam',          'make_bed',      1, interval '6 days',   'approve',   null, 0),
      ('Emma',          'baseboards',    2, interval '5 days',   'approve',   null, 0),
      (U&'Chlo\00E9',   'sous_chef',     1, interval '3 days',   'approve',   'Great help with dinner.', 0),
      ('Emma',          'make_bed',      1, interval '2 days',   'approve',   null, 0),
      ('Liam',          'kitchen_cabinets', 1, interval '2 days', 'approve',  null, 0),
      ('Liam',          'bathroom_deep', 1, interval '1 day',    'send_back', 'The mirror still has streaks. One more wipe, please!', 0),
      ('Emma',          'sous_chef',     1, interval '5 hours',  'pending',   null, 0),
      ('Liam',          'shoe_station',  1, interval '3 hours',  'pending',   null, 0),
      (U&'Chlo\00E9',   'make_bed',      1, interval '1 hour',   'pending',   null, 0)
    ) as s(kid, chore, qty, ago, action, comment, bonus)
  loop
    select k.id into strict v_kid from public.kids k where k.household_id = v_hid and k.name = v_row.kid;
    select c.* into strict v_chore from public.chores c where c.household_id = v_hid and c.template_key = v_row.chore;
    v_at := v_now - v_row.ago;

    insert into public.submissions (
      household_id, chore_id, kid_id, quantity, unit_price_cents, amount_cents,
      chore_title_snapshot, status, submitted_at, created_at, idempotency_key
    ) values (
      v_hid, v_chore.id, v_kid, v_row.qty, v_chore.price_cents, v_row.qty * v_chore.price_cents,
      v_chore.title, 'pending', v_at, v_at, 'review-seed-' || gen_random_uuid()::text
    ) returning id into v_sub;
    insert into public.submission_events (submission_id, household_id, event, created_at)
    values (v_sub, v_hid, 'submitted', v_at);

    if v_row.action = 'approve' then
      perform public.approve_submission(v_sub, null, v_row.comment, v_row.bonus);
    elsif v_row.action = 'send_back' then
      perform public.send_back_submission(v_sub, v_row.comment);
    end if;
  end loop;

  -- 8. One payout, so the family tax shows up.
  select k.id into strict v_kid from public.kids k where k.household_id = v_hid and k.name = 'Emma';
  perform public.record_payout(v_kid, 300, 'cash', 'Weekend spending money');

  return jsonb_build_object(
    'email', c_email,
    'household_id', v_hid,
    'kids', (select count(*) from public.kids k where k.household_id = v_hid),
    'chores', (select count(*) from public.chores c where c.household_id = v_hid),
    'pending', (select count(*) from public.submissions s where s.household_id = v_hid and s.status = 'pending'),
    'sent_back', (select count(*) from public.submissions s where s.household_id = v_hid and s.status = 'sent_back'),
    'approved', (select count(*) from public.submissions s where s.household_id = v_hid and s.status = 'approved'),
    'ledger_entries', (select count(*) from public.ledger_entries l where l.household_id = v_hid)
  );
end
$function$;

revoke all on function public.reseed_review_account(text) from public, anon, authenticated;
grant execute on function public.reseed_review_account(text) to service_role;
