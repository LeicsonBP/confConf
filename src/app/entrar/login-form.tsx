"use client";

import { useActionState, useState } from "react";
import { Button } from "@/design-system/button";
import { Field, inputClassName } from "@/design-system/field";
import { signInParticipant } from "./actions";
import type { ParticipantLoginState } from "./types";

const initialState: ParticipantLoginState = {};

export function ParticipantLoginForm({
  question,
  token,
  initialUsername = "",
  alreadyRegistered = false,
}: {
  question: string;
  token: string;
  initialUsername?: string;
  alreadyRegistered?: boolean;
}) {
  const [state, formAction, pending] = useActionState(signInParticipant, initialState);
  const [mode, setMode] = useState<"username" | "identity">("username");

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="mode" value={mode} />

      {alreadyRegistered ? (
        <p role="status" className="border-2 border-bottle px-4 py-3 text-sm text-bottle">
          Você já está cadastrado neste evento como <strong>{initialUsername}</strong>. Use a senha
          que você definiu para entrar.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Forma de acesso">
        <Button
          type="button"
          variant={mode === "username" ? "primary" : "outline"}
          aria-pressed={mode === "username"}
          onClick={() => setMode("username")}
          className="w-full px-2 text-[9px] tracking-[0.1em]"
        >
          Usuário e senha
        </Button>
        <Button
          type="button"
          variant={mode === "identity" ? "primary" : "outline"}
          aria-pressed={mode === "identity"}
          onClick={() => setMode("identity")}
          className="w-full px-2 text-[9px] tracking-[0.1em]"
        >
          Nome e data de nascimento
        </Button>
      </div>

      <div className="grid gap-5">
        {mode === "username" ? (
          <Field label="Usuário" htmlFor="username" required>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              defaultValue={initialUsername}
              required
              className={inputClassName}
            />
          </Field>
        ) : (
          <>
            <Field
              label="Nome completo"
              htmlFor="fullName"
              hint="Exatamente como você se cadastrou."
              required
            >
              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                className={inputClassName}
              />
            </Field>

            <Field label="Data de nascimento" htmlFor="birthDate" required>
              <input
                id="birthDate"
                name="birthDate"
                type="date"
                min="1900-01-01"
                max={new Date().toISOString().slice(0, 10)}
                required
                className={inputClassName}
              />
            </Field>
          </>
        )}

        <Field
          label="Senha"
          htmlFor="password"
          hint="A senha numérica que você definiu no cadastro."
          required
        >
          <input
            id="password"
            name="password"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            required
            className={inputClassName}
          />
        </Field>

        <Field
          label={question}
          htmlFor="captchaAnswer"
          hint="Prova rápida de que não é um robô."
          required
        >
          <input
            id="captchaAnswer"
            name="captchaAnswer"
            type="text"
            inputMode="numeric"
            pattern="-?[0-9]*"
            autoComplete="off"
            required
            className={`${inputClassName} max-w-[9rem]`}
          />
        </Field>
      </div>

      <input type="hidden" name="captchaToken" value={token} />

      {state.error ? (
        <p role="alert" className="border-2 border-stamp px-4 py-3 text-sm text-stamp">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </Button>
    </form>
  );
}
