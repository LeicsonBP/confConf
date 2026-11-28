"use client";

import { useEffect, useState } from "react";
import { Button } from "@/design-system/button";

type PushState =
  | "loading"
  | "unsupported"
  | "unconfigured"
  | "ios-install"
  | "denied"
  | "prompt"
  | "subscribed"
  | "error";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error("Service worker indisponível.")), 4000);
    }),
  ]);
}

export function PushNotificationsCard() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function check() {
      if (!PUBLIC_KEY) {
        if (active) setState("unconfigured");
        return;
      }

      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (active) setState("unsupported");
        return;
      }

      if (isIos() && !isStandalone()) {
        if (active) setState("ios-install");
        return;
      }

      try {
        const registration = await getRegistration();
        const subscription = await registration.pushManager.getSubscription();
        if (!active) return;

        if (subscription) {
          setState("subscribed");
        } else if (Notification.permission === "denied") {
          setState("denied");
        } else {
          setState("prompt");
        }
      } catch {
        if (active) setState("error");
      }
    }

    void check();
    return () => {
      active = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "prompt");
        return;
      }

      const registration = await getRegistration();
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY),
      });

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!response.ok) throw new Error("Falha ao salvar assinatura.");

      setState("subscribed");
      setMessage("Notificações ativadas neste dispositivo.");
    } catch {
      setState("error");
      setMessage("Não foi possível ativar as notificações.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);

    try {
      const registration = await getRegistration();
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
      }

      setState("prompt");
      setMessage("Notificações desativadas neste dispositivo.");
    } catch {
      setMessage("Não foi possível desativar as notificações.");
    } finally {
      setBusy(false);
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
        <p className="mt-4 text-sm text-stamp">
          Não foi possível ativar as notificações neste dispositivo.
        </p>
      ) : null}

      {message ? (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {message}
        </p>
      ) : null}
    </div>
  );
}
