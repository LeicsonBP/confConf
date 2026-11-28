import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/design-system/button";
import { Stamp, TicketCard } from "@/design-system/ticket";
import { createClient } from "@/lib/supabase/server";
import { requireParticipant } from "@/modules/auth/server/participant-session";
import { formatEventDate } from "@/modules/events/domain/event";
import { notificationCopy } from "@/modules/notifications/domain/notifications";
import { markAllNotificationsRead } from "./actions";
import { PushNotificationsCard } from "./push-notifications";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notificações",
  robots: { index: false, follow: false },
};

export default async function NotificationsPage() {
  await requireParticipant();

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id,kind,created_at,read_at,event_id,events(name,starts_at)")
    .order("created_at", { ascending: false })
    .limit(50);

  const unread = (notifications ?? []).filter((item) => !item.read_at).length;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-stamp">Avisos</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl leading-none">Notificações</h1>
            <p className="mt-2 text-sm text-ink-soft">
              Avisos do sorteio e lembretes de proximidade do evento.
            </p>
          </div>
          <Stamp tone={unread > 0 ? "stamp" : "ink"}>
            {unread > 0 ? `${unread} não lida${unread === 1 ? "" : "s"}` : "Tudo lido"}
          </Stamp>
        </div>
      </div>

      <PushNotificationsCard />

      <TicketCard className="p-6 sm:p-8">
        {unread > 0 ? (
          <form action={markAllNotificationsRead} className="mb-5">
            <Button type="submit" variant="outline" className="w-full sm:w-auto">
              Marcar todas como lidas
            </Button>
          </form>
        ) : null}

        {!notifications?.length ? (
          <p className="text-sm text-ink-soft">Nenhuma notificação por enquanto.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {notifications.map((notification) => {
              const event = notification.events;
              if (!event) return null;
              const copy = notificationCopy(
                notification.kind,
                event.name,
                formatEventDate(event.starts_at),
              );

              return (
                <li
                  key={notification.id}
                  className={`border-2 p-4 ${
                    notification.read_at ? "border-ink-faint bg-paper" : "border-stamp bg-paper-2"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg leading-tight">{copy.title}</p>
                      <p className="mt-1 text-sm text-ink-soft">{copy.body}</p>
                    </div>
                    {!notification.read_at ? (
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-stamp">
                        Nova
                      </span>
                    ) : null}
                  </div>
                  <Link
                    href={`/app/eventos/${notification.event_id}`}
                    className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.15em] text-ink underline decoration-2 underline-offset-4"
                  >
                    Ver evento
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </TicketCard>
    </div>
  );
}
