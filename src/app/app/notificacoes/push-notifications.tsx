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

export function PushNotificationsCard() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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

  async function enable() {
    setBusy(true);
    setMessage(null);
    const next = await enablePush();
    setState(next);
    setBusy(false);

    if (next === "subscribed") {
      setMessage("Notificações ativadas neste dispositivo.");
    } else if (next === "error") {
      setMessage("Não foi possível ativar as notificações.");
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    const next = await disablePush();
    setState(next);
    setBusy(false);

    if (next === "prompt") {
      setMessage("Notificações desativadas neste dispositivo.");
    } else if (next === "error") {
      setMessage("Não foi possível desativar as notificações.");
    }
  }

  return (
    <div className="border-2 border-ink bg-paper p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">
        Notificações no celular
      </p>
      <p className="mt-2 text-sm text-ink-soft">
        Receba um aviso quando o sorteio acontecer e lembretes uma semana e um dia antes do evento.
      </p>

      {state === "loading" ? <p className="mt-4 text-sm text-ink-faint">Verificando...</p> : null}

      {state === "prompt" ? (
        <div className="mt-4">
          <Button type="button" onClick={enable} disabled={busy}>
            {busy ? "Ativando..." : "Ativar notificações no celular"}
          </Button>
        </div>
      ) : null}

      {state === "subscribed" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-bottle">
            Notificações ativas neste dispositivo.
          </p>
          <Button type="button" variant="outline" onClick={disable} disabled={busy}>
            {busy ? "Desativando..." : "Desativar"}
          </Button>
        </div>
      ) : null}

      {state === "denied" ? (
        <p className="mt-4 text-sm text-stamp">
          A permissão está bloqueada no navegador. Libere as notificações nas configurações do site.
        </p>
      ) : null}

      {state === "ios-install" ? (
        <p className="mt-4 text-sm text-ink-soft">
          No iPhone, adicione o app à Tela de Início e abra por ele para ativar as notificações.
        </p>
      ) : null}

      {state === "unsupported" ? (
        <p className="mt-4 text-sm text-ink-soft">
          Este navegador não oferece notificações push. A central de notificações continua
          funcionando por aqui.
        </p>
      ) : null}

      {state === "unconfigured" ? (
        <p className="mt-4 text-sm text-ink-soft">
          As notificações push ainda não estão configuradas neste ambiente. A central continua
          funcionando por aqui.
        </p>
      ) : null}

      {state === "error" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-stamp">Não foi possível verificar as notificações.</p>
          <Button type="button" variant="outline" onClick={enable} disabled={busy}>
            Tentar novamente
          </Button>
        </div>
      ) : null}

      {message ? (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {message}
        </p>
      ) : null}
    </div>
  );
}
