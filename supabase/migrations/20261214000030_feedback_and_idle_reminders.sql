-- Parent feedback and "the kids went quiet" reminders.
--
-- support_messages: a new 'feedback' kind with an optional 1-5 rating
--   ("How is First Payday working for your family?").
-- household_members.feedback_prompt_dismissed_at: when this parent tapped
--   "Not now" on the feedback card, so it stays away for a while.
-- household_members.idle_reminders_enabled: per-parent opt-out of the
--   1-week / 2-week reminders (members_update_self RLS limits them to their own row).
-- households.idle_reminder_stage / idle_reminder_anchor: written only by the
--   service role. The anchor is the "last activity" moment a reminder was sent
--   for; once the kids do a chore the anchor no longer matches and the
--   reminders re-arm.

alter table public.support_messages drop constraint if exists support_messages_kind_check;
alter table public.support_messages
  add constraint support_messages_kind_check check (kind in ('feedback','feature','bug','question','other'));
alter table public.support_messages
  add column if not exists rating smallint check (rating is null or rating between 1 and 5);

alter table public.household_members
  add column if not exists feedback_prompt_dismissed_at timestamptz,
  add column if not exists idle_reminders_enabled boolean not null default true;

grant select (feedback_prompt_dismissed_at, idle_reminders_enabled) on public.household_members to authenticated;
grant update (feedback_prompt_dismissed_at, idle_reminders_enabled) on public.household_members to authenticated;

alter table public.households
  add column if not exists idle_reminder_stage smallint not null default 0 check (idle_reminder_stage between 0 and 2),
  add column if not exists idle_reminder_anchor timestamptz;

alter table public.email_log drop constraint if exists email_log_kind_check;
alter table public.email_log
  add constraint email_log_kind_check check (kind in ('review_ready','weekly_report','idle_reminder'));
