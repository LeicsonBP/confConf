import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { formatEventDate } from "@/modules/events/domain/event";
import { notificationCopy, type NotificationKind } from "@/modules/notifications/domain/notifications";
import { sendPushToUser } from "./push";

interface DispatchOptions {
  eventId?: string;
  kind?: NotificationKind;
  limit?: number;
}

/**
 * Envia pushes pendentes. Falhas ficam para o próximo cron (até 3 tentativas).
 * Se o participante não tem assinatura, a notificação é considerada entregue
 * apenas na central para não enviar um aviso antigo quando ele ativar o push.
 */
export async function dispatchPendingNotifications(
  options: DispatchOptions = {},
): Promise<{ sent: number; failed: number; skipped: number }> {
  const admin = createAdminClient();

  let query = admin
    .from("notifications")
    .select("id,participant_id,event_id,kind,push_attempts")
    .is("pushed_at", null)
    .lt("push_attempts", 3)
    .order("created_at", { ascending: true })
    .limit(options.limit ?? 50);

  if (options.eventId) query = query.eq("event_id", options.eventId);
  if (options.kind) query = query.eq("kind", options.kind);

  const { data: notifications, error } = await query;
  if (error || !notifications?.length) {
    return { sent: 0, failed: 0, skipped: 0 };
  }

  const participantIds = [...new Set(notifications.map((item) => item.participant_id))];
  const eventIds = [...new Set(notifications.map((item) => item.event_id))];

  const [{ data: participants }, { data: events }] = await Promise.all([
    admin.from("event_participants").select("id,user_id").in("id", participantIds),
    admin.from("events").select("id,name,starts_at,timezone").in("id", eventIds),
  ]);

  const userByParticipant = new Map((participants ?? []).map((item) => [item.id, item.user_id]));
  const eventById = new Map((events ?? []).map((item) => [item.id, item]));

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const notification of notifications) {
    const userId = userByParticipant.get(notification.participant_id);
    const event = eventById.get(notification.event_id);

    if (!userId || !event) {
      skipped += 1;
      continue;
    }

    const copy = notificationCopy(
      notification.kind,
      event.name,
      formatEventDate(event.starts_at),
    );

    const result = await sendPushToUser(userId, {
      ...copy,
      url: `/app/eventos/${event.id}`,
      tag: `${notification.kind}-${event.id}`,
    });

    if (!result.configured) {
      skipped += 1;
      continue;
    }

    if (result.failed === 0) {
      await admin
        .from("notifications")
        .update({ pushed_at: new Date().toISOString() })
        .eq("id", notification.id);
      sent += result.sent;
    } else {
      await admin
        .from("notifications")
        .update({ push_attempts: notification.push_attempts + 1 })
        .eq("id", notification.id);
      failed += result.failed;
    }
  }

  return { sent, failed, skipped };
}
