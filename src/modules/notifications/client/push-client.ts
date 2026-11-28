export type PushState =
  | "loading"
  | "unsupported"
  | "unconfigured"
  | "ios-install"
  | "denied"
  | "prompt"
  | "subscribed"
  | "error";

export const PUSH_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
export const PUSH_CHANGED_EVENT = "confconf:push-changed";
const AUTO_PROMPT_KEY = "confconf:push-auto-requested";
function notifyPushChanged(): void {
  window.dispatchEvent(new Event(PUSH_CHANGED_EVENT));
}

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

export async function readPushState(): Promise<PushState> {
  if (!PUSH_PUBLIC_KEY) return "unconfigured";
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }
  if (isIos() && !isStandalone()) return "ios-install";

  try {
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) return "subscribed";
    if (Notification.permission === "denied") return "denied";
    return "prompt";
  } catch {
    return "error";
  }
}

export async function enablePush(): Promise<PushState> {
  if (!pendingEnable) {
    pendingEnable = doEnablePush().finally(() => {
      pendingEnable = null;
    });
  }
  return pendingEnable;
}

let pendingEnable: Promise<PushState> | null = null;

async function doEnablePush(): Promise<PushState> {
  const current = await readPushState();
  if (current !== "prompt") return current;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return permission === "denied" ? "denied" : "prompt";
    }

    const registration = await getRegistration();
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(PUSH_PUBLIC_KEY),
    });

    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (!response.ok) {
      await subscription.unsubscribe();
      return "error";
    }

    notifyPushChanged();
    return "subscribed";
  } catch {
    return "error";
  }
}

export async function disablePush(): Promise<PushState> {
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

    notifyPushChanged();
    return "prompt";
  } catch {
    return "error";
  }
}

/**
 * Solicita permissão automaticamente uma única vez por contexto.
 * Usa a ativação do usuário quando disponível; caso contrário, espera o
 * primeiro toque/tecla para o navegador permitir a solicitação.
 */
export async function autoEnablePush(context: "signup" | "area"): Promise<void> {
  if (!PUSH_PUBLIC_KEY || typeof window === "undefined") return;

  const key = `${AUTO_PROMPT_KEY}:${context}`;
  if (window.localStorage.getItem(key)) return;

  window.localStorage.setItem(key, "1");
  const state = await readPushState();
  if (state !== "prompt") return;

  const activation = navigator as Navigator & { userActivation?: { isActive: boolean } };
  if (activation.userActivation?.isActive) {
    await enablePush();
    return;
  }

  await new Promise<void>((resolve) => {
    const onInteraction = () => {
      window.removeEventListener("pointerdown", onInteraction);
      window.removeEventListener("keydown", onInteraction);
      resolve();
    };

    window.addEventListener("pointerdown", onInteraction);
    window.addEventListener("keydown", onInteraction);
  });

  await enablePush();
}
