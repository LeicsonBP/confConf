"use client";

import { useEffect, useState } from "react";
import { Button } from "@/design-system/button";
import {
  disablePush,
  enablePush,
  PUSH_CHANGED_EVENT,
  readPushState,
  type PushState,
} from "@/modules/notifications/client/push-client";

export function PushNotificationsButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function update() {
      const next = await readPushState();
      if (active) setState(next);
    }

    void update();
    window.addEventListener(PUSH_CHANGED_EVENT, update);

    return () => {
      active = false;
      window.removeEventListener(PUSH_CHANGED_EVENT, update);
    };
  }, []);

  async function handleClick() {
    setBusy(true);
    const next = state === "subscribed" ? await disablePush() : await enablePush();
    setState(next);
    setBusy(false);
  }

  if (state === "loading") return null;

  const unavailable =
    state === "unsupported" || state === "unconfigured" || state === "ios-install";
  const blocked = state === "denied";

  let label = "Ativar notificações";
  if (busy) label = "Aguarde...";
  else if (state === "subscribed") label = "Notificações ativas";
  else if (state === "denied") label = "Notificações bloqueadas";
  else if (state === "error") label = "Tentar novamente";
  else if (unavailable) label = "Ativar notificações";

  const title = unavailable
    ? "Notificações indisponíveis neste ambiente. Abra a central de notificações para saber mais."
    : blocked
      ? "Libere as notificações nas configurações do navegador."
      : state === "subscribed"
        ? "Clique para desativar as notificações neste dispositivo."
        : undefined;

  return (
    <Button
      type="button"
      variant={state === "subscribed" ? "outline" : "primary"}
      onClick={handleClick}
      disabled={busy || unavailable || blocked}
      title={title}
      className={className}
    >
      {label}
    </Button>
  );
}
