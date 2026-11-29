import type { Metadata } from "next";
import Link from "next/link";
import { HeaderNav } from "@/design-system/header-nav";
import { IconBell, IconUser } from "@/design-system/icons";
import { Stamp } from "@/design-system/ticket";
import { createClient } from "@/lib/supabase/server";
import { requireParticipant } from "@/modules/auth/server/participant-session";
import { PushAutoPrompt } from "@/modules/notifications/client/push-auto-prompt";
import { signOutParticipant } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Minha área",
  robots: { index: false, follow: false },
};

export default async function ParticipantLayout({ children }: { children: React.ReactNode }) {
  const session = await requireParticipant();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  const unreadCount = count ?? 0;

  return (
    <div className="flex flex-1 flex-col">
      <PushAutoPrompt context="area" />
      <header className="border-b-2 border-ink bg-paper-2">
        <div className="mx-auto max-w-3xl px-6 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/app" className="font-display text-2xl leading-none">
                confConf
              </Link>
              <div className="hidden sm:block">
                <Stamp tone="stamp">
                  <span className="inline-flex items-center gap-1.5">
                    <IconUser size={12} />
                    Área do participante
                  </span>
                </Stamp>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/app/notificacoes"
                aria-label={
                  unreadCount > 0
                    ? `Notificações, ${unreadCount} não lidas`
                    : "Notificações"
                }
                className="relative inline-flex h-11 w-11 items-center justify-center border-2 border-ink bg-transparent text-ink transition-colors hover:bg-paper-3 sm:h-10 sm:w-10"
              >
                <IconBell size={20} />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1.5 -top-1.5 min-w-5 border-2 border-paper-2 bg-stamp px-1 text-center font-mono text-[9px] leading-4 text-paper">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <HeaderNav
                profileHref="/app/perfil"
                homeHref="/app"
                signOut={signOutParticipant}
              />
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="mt-3 border-t-2 border-dashed border-ink-faint" />

        <div className="mx-auto max-w-3xl px-6 pb-4 pt-4 sm:pt-3">
          <div className="sm:hidden">
            <Stamp tone="stamp">
              <span className="inline-flex items-center gap-1.5">
                <IconUser size={12} />
                Área do participante
              </span>
            </Stamp>
          </div>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft sm:mt-0">
            {session.fullName} · {session.username}
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-4 sm:py-10">{children}</main>
    </div>
  );
}
