-- =============================================================================
-- Notificações: central no app e push via PWA.
-- =============================================================================

create type public.notification_kind as enum ('sorteio', 'evento_7d', 'evento_1d');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  kind public.notification_kind not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  pushed_at timestamptz,
  push_attempts integer not null default 0,
  unique (participant_id, kind)
);

create index notifications_participant_created_idx
  on public.notifications (participant_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (
    exists (
      select 1
        from public.event_participants ep
       where ep.id = notifications.participant_id
         and ep.user_id = (select auth.uid())
         and ep.removed_at is null
    )
  );

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (
    exists (
      select 1
        from public.event_participants ep
       where ep.id = notifications.participant_id
         and ep.user_id = (select auth.uid())
         and ep.removed_at is null
    )
  )
  with check (
    exists (
      select 1
        from public.event_participants ep
       where ep.id = notifications.participant_id
         and ep.user_id = (select auth.uid())
         and ep.removed_at is null
    )
  );

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy push_subscriptions_insert_own on public.push_subscriptions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy push_subscriptions_update_own on public.push_subscriptions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- -----------------------------------------------------------------------------
-- Sorteio: cria uma notificação por participante ativo ao executar.
-- -----------------------------------------------------------------------------
create or replace function private.notify_draw_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (participant_id, event_id, kind)
  select ep.id, ep.event_id, 'sorteio'::public.notification_kind
    from public.event_participants ep
   where ep.event_id = new.event_id
     and ep.removed_at is null
  on conflict (participant_id, kind) do nothing;

  return new;
end;
$$;

create trigger draw_created_notify_participants
  after insert on public.draw_runs
  for each row execute function private.notify_draw_created();

-- -----------------------------------------------------------------------------
-- Desfazer o sorteio limpa a notificação de sorteio.
-- -----------------------------------------------------------------------------
create or replace function private.notify_draw_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications
   where event_id = old.event_id
     and kind = 'sorteio'::public.notification_kind;

  return old;
end;
$$;

create trigger draw_deleted_remove_notifications
  after delete on public.draw_runs
  for each row execute function private.notify_draw_deleted();

-- -----------------------------------------------------------------------------
-- Mudança de data/fuso invalida os lembretes antigos; o cron recria.
-- -----------------------------------------------------------------------------
create or replace function private.reset_event_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.starts_at is distinct from old.starts_at
     or new.timezone is distinct from old.timezone then
    delete from public.notifications
     where event_id = new.id
       and kind in ('evento_7d'::public.notification_kind, 'evento_1d'::public.notification_kind);
  end if;

  return new;
end;
$$;

create trigger event_schedule_reset_reminders
  after update of starts_at, timezone on public.events
  for each row execute function private.reset_event_reminders();

-- Backfill de sorteios já existentes.
insert into public.notifications (participant_id, event_id, kind)
select ep.id, ep.event_id, 'sorteio'::public.notification_kind
  from public.draw_runs dr
  join public.event_participants ep on ep.event_id = dr.event_id
 where ep.removed_at is null
on conflict (participant_id, kind) do nothing;

notify pgrst, 'reload schema';
