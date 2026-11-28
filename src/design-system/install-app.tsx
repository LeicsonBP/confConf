"use client";

import { useEffect, useState } from "react";
import { Button } from "./button";
import { clearInstallPrompt, getInstallPrompt } from "./install-prompt";

export function InstallAppButton({ className = "" }: { className?: string }) {
  const [installed, setInstalled] = useState(false);
  const [hint, setHint] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onInstalled = () => {
      setInstalled(true);
      setHint(false);
      setMessage("App instalado!");
    };

    window.addEventListener("appinstalled", onInstalled);

    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  async function install() {
    setMessage(null);

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setInstalled(true);
      return;
    }

    const prompt = getInstallPrompt();
    if (!prompt) {
      setHint(true);
      return;
    }

    await prompt.prompt();
    const choice = await prompt.userChoice;
    clearInstallPrompt();

    if (choice.outcome === "accepted") {
      setMessage("Instalação iniciada.");
    } else {
      setMessage("Instalação cancelada.");
    }
  }

  if (installed) {
    return (
      <p role="status" className={`text-sm text-bottle ${className}`}>
        App já instalado neste dispositivo.
      </p>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Button
        type="button"
        variant="primary"
        onClick={install}
        className="min-h-12 w-full px-2 text-[9px] leading-tight tracking-normal sm:w-auto"
      >
        Instalar app
      </Button>
      {message ? (
        <p role="status" className="text-sm text-bottle">
          {message}
        </p>
      ) : null}
      {hint ? (
        <p className="max-w-md text-xs text-ink-faint">
          No Chrome, toque em <strong>⋮</strong> e escolha <strong>Instalar app</strong> ou{" "}
          <strong>Adicionar à tela inicial</strong>. No iPhone, use Compartilhar → Adicionar à Tela
          de Início.
        </p>
      ) : null}
    </div>
  );
}
