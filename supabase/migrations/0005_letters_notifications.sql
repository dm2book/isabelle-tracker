-- 0005: Secret letters 2.0 and duplicate-free notifications. Safe to run more than once.
--
-- Only ADDS columns, checks and indexes. No existing row is changed or removed: every new column is
-- empty (null) or has a default that matches today's letters, so the current app keeps working before
-- and after this migration. Row Level Security and grants are unchanged: Isabelle can still only read
-- her own delivered letters and notifications; opening, favourites and "keep in scrapbook" go through
-- the server, which checks that she is the recipient.

-- ---------- Letters ----------
alter table public.scheduled_messages
  add column if not exists origin text not null default 'personal',  -- who wrote it (see check below)
  add column if not exists category text,                            -- ewan, family, friendship, mimi, ...
  add column if not exists template_id text,                         -- stable ID from the message library
  add column if not exists trigger_key text,                         -- e.g. 'first_room', 'level:5', 'quiet:2026-12-03'
  add column if not exists i18n jsonb,                               -- {"fr":{"title","body"},"en":{"title","body"}}
  add column if not exists signed_as text,                           -- 'ewan', 'mimi' or 'world'
  add column if not exists envelope text,                            -- envelope style
  add column if not exists favorite_at timestamptz,                  -- Isabelle marked it as a favourite
  add column if not exists saved_at timestamptz;                     -- Isabelle kept it in her scrapbook

alter table public.scheduled_messages drop constraint if exists scheduled_messages_origin_check;
alter table public.scheduled_messages add constraint scheduled_messages_origin_check
  check (origin in ('personal', 'approved_template', 'mimi_automatic', 'app_automatic'));

alter table public.scheduled_messages drop constraint if exists scheduled_messages_category_check;
alter table public.scheduled_messages add constraint scheduled_messages_category_check
  check (category is null or category in (
    'ewan', 'family', 'friendship', 'mimi', 'dreams', 'confidence', 'comfort',
    'memories', 'creativity', 'celebration', 'seasonal'));

alter table public.scheduled_messages drop constraint if exists scheduled_messages_template_check;
alter table public.scheduled_messages add constraint scheduled_messages_template_check
  check (template_id is null or template_id ~ '^[a-z0-9_.-]{1,64}$');

alter table public.scheduled_messages drop constraint if exists scheduled_messages_trigger_check;
alter table public.scheduled_messages add constraint scheduled_messages_trigger_check
  check (trigger_key is null or char_length(trigger_key) between 1 and 80);

alter table public.scheduled_messages drop constraint if exists scheduled_messages_i18n_check;
alter table public.scheduled_messages add constraint scheduled_messages_i18n_check
  check (i18n is null or (jsonb_typeof(i18n) = 'object' and pg_column_size(i18n) < 20000));

alter table public.scheduled_messages drop constraint if exists scheduled_messages_signed_check;
alter table public.scheduled_messages add constraint scheduled_messages_signed_check
  check (signed_as is null or signed_as in ('ewan', 'mimi', 'world'));

-- A letter signed by Ewan is always really his: written by him, or a template he approved.
-- Automatic letters can never be signed with his name.
alter table public.scheduled_messages drop constraint if exists scheduled_messages_ewan_check;
alter table public.scheduled_messages add constraint scheduled_messages_ewan_check
  check (signed_as is distinct from 'ewan' or origin in ('personal', 'approved_template'));

alter table public.scheduled_messages drop constraint if exists scheduled_messages_envelope_check;
alter table public.scheduled_messages add constraint scheduled_messages_envelope_check
  check (envelope is null or envelope in ('rose', 'lavender', 'mint', 'sky', 'gold', 'winter'));

-- The same trigger can never deliver two letters (two tabs, retries, double events).
-- Letters without a trigger (written by Ewan) are not affected: NULLs never clash.
create unique index if not exists messages_trigger_once
  on public.scheduled_messages (recipient_id, trigger_key);

-- ---------- Notifications ----------
alter table public.notifications
  add column if not exists category text,
  add column if not exists dedupe_key text;

alter table public.notifications drop constraint if exists notifications_category_check;
alter table public.notifications add constraint notifications_category_check
  check (category is null or category in (
    'letters', 'ewan', 'mimi', 'motivation', 'family', 'friendship', 'memories',
    'gifts', 'discoveries', 'achievements', 'events', 'reminders'));

alter table public.notifications drop constraint if exists notifications_dedupe_check;
alter table public.notifications add constraint notifications_dedupe_check
  check (dedupe_key is null or char_length(dedupe_key) between 1 and 120);

-- The same event can never create two notifications (e.g. 'letter:<id>').
create unique index if not exists notifications_dedupe
  on public.notifications (user_id, dedupe_key);
