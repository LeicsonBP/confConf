import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  reminderKindForEvent,
  type NotificationKind,
} from "@/modules/notifications/domain/notifications";

/**
 * Cria os lembretes de 7 dias e 1 dia antes, por data local do evento.
 * Idempotente: a unique (participant_id, kind) impede duplicatas.
 */
export async function createDueReminders(
  now: Date = new Date(),
): Promise<{ created: number; kind: NotificationKind | null }> {
  const admin = createAdminClient();
  const { data: events, error } = await admin
    .from("events")
    .select("id,name,starts_at,timezone");

  if (error || !events?.length) return { created: 0, kind: null };

  let created = 0;
  let lastKind: NotificationKind | null = null;

  for (const event of events) {
    const kind = reminderKindForEvent(event.starts_at, event.timezone, now);
    if (!kind) continue;

    const { data: participants } = await admin
      .from("event_participants")
      .select("id")
      .eq("event_id", event.id)
      .is("removed_at", null);

    if (!participants?.length) continue;

    const rows = participants.map((participant) => ({
      participant_id: participant.id,
      event_id: event.id,
      kind,
    }));

    const { data: inserted, error: insertError } = await admin
      .from("notifications")
      .upsert(rows, { onConflict: "participant_id,kind", ignoreDuplicates: true })
      .select("id");

    if (!insertError) {
      created += inserted?.length ?? 0;
      lastKind = kind;
    }
  }

  return { created, kind: lastKind };
}
