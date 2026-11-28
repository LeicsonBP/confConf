-- Notificações: estrutura mínima, RLS e triggers de sorteio.
begin;

select plan(10);

select has_table('public', 'notifications', 'notifications existe');
select has_table('public', 'push_subscriptions', 'push_subscriptions existe');
select has_enum('public', 'notification_kind', 'enum notification_kind existe');
select has_trigger('public', 'draw_runs', 'draw_created_notify_participants', 'trigger de sorteio existe');
select has_trigger(
  'public',
  'draw_runs',
  'draw_deleted_remove_notifications',
  'trigger de limpeza do sorteio existe'
);
select has_trigger(
  'public',
  'events',
  'event_schedule_reset_reminders',
  'trigger de mudança de data existe'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.notifications'::regclass),
  'RLS habilitada em notifications'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.push_subscriptions'::regclass),
  'RLS habilitada em push_subscriptions'
);
select has_index('public', 'notifications', 'notifications_participant_created_idx', 'índice da central existe');
select has_index('public', 'push_subscriptions', 'push_subscriptions_user_idx', 'índice de assinaturas existe');

select * from finish();

rollback;
