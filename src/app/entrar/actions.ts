"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PinPolicy } from "@/modules/auth/domain/pin";
import { verifyCaptcha } from "@/modules/auth/server/captcha";
import { getParticipantSession } from "@/modules/auth/server/participant-session";
import { normalizePersonName } from "@/modules/participants/domain/name";
import type { ParticipantLoginState } from "./types";

const USERNAME_PATTERN = /^[a-z0-9-]{4,44}$/;
const INVALID = "Usuário ou senha inválidos.";
const INVALID_IDENTITY = "Não foi possível entrar com esses dados.";

const loginSchema = z.object({
  mode: z.enum(["username", "identity"]).default("username"),
  username: z.string().trim().max(44).default(""),
  fullName: z.string().trim().max(120).default(""),
  birthDate: z.string().trim().max(10).default(""),
  password: z.string().min(1).max(200),
  captchaAnswer: z.string().trim().min(1).max(8),
  captchaToken: z.string().min(10).max(2000),
});

export async function signInParticipant(
  _previous: ParticipantLoginState,
  formData: FormData,
): Promise<ParticipantLoginState> {
  const parsed = loginSchema.safeParse({
    mode: formData.get("mode") === "identity" ? "identity" : "username",
    username: formData.get("username") ?? "",
    fullName: formData.get("fullName") ?? "",
    birthDate: formData.get("birthDate") ?? "",
    password: formData.get("password"),
    captchaAnswer: formData.get("captchaAnswer"),
    captchaToken: formData.get("captchaToken"),
  });

  if (!parsed.success) {
    revalidatePath("/entrar");
    return { error: "Preencha os dados de acesso e a conta do captcha." };
  }

  if (!verifyCaptcha(parsed.data.captchaToken, parsed.data.captchaAnswer)) {
    revalidatePath("/entrar");
    return { error: "Resposta do captcha incorreta. Recarregue a página e tente de novo." };
  }

  let normalizedPin: string;
  try {
    normalizedPin = PinPolicy.normalize(parsed.data.password);
  } catch {
    revalidatePath("/entrar");
    return { error: INVALID };
  }

  const supabase = await createClient();

  if (parsed.data.mode === "username") {
    const username = parsed.data.username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      revalidatePath("/entrar");
      return { error: INVALID };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: `${username}@participantes.confconf.invalid`,
      password: normalizedPin,
    });

    if (error) {
      revalidatePath("/entrar");
      return { error: INVALID };
    }

    const session = await getParticipantSession();
    if (!session) {
      await supabase.auth.signOut();
      revalidatePath("/entrar");
      return { error: INVALID };
    }

    redirect("/app");
  }

  const fullName = parsed.data.fullName.trim();
  const birthDate = parsed.data.birthDate;

  if (fullName.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    revalidatePath("/entrar");
    return { error: "Informe nome completo, data de nascimento e senha." };
  }

  const birth = new Date(`${birthDate}T00:00:00.000Z`);
  if (
    Number.isNaN(birth.getTime()) ||
    birth < new Date("1900-01-01T00:00:00.000Z") ||
    birth > new Date()
  ) {
    revalidatePath("/entrar");
    return { error: INVALID_IDENTITY };
  }

  let candidates: { username: string }[] = [];
  try {
    const admin = createAdminClient();
    const { data: profiles, error } = await admin
      .from("profiles")
      .select("username,full_name,birth_date")
      .eq("birth_date", birthDate)
      .limit(100);

    if (error) {
      revalidatePath("/entrar");
      return { error: INVALID_IDENTITY };
    }

    const normalizedName = normalizePersonName(fullName);
    candidates = (profiles ?? []).filter(
      (profile) => normalizePersonName(profile.full_name) === normalizedName,
    );
  } catch {
    revalidatePath("/entrar");
    return { error: INVALID_IDENTITY };
  }

  for (const candidate of candidates) {
    const { error } = await supabase.auth.signInWithPassword({
      email: `${candidate.username}@participantes.confconf.invalid`,
      password: normalizedPin,
    });

    if (!error) {
      const session = await getParticipantSession();
      if (session) {
        redirect("/app");
      }
      await supabase.auth.signOut();
    }
  }

  revalidatePath("/entrar");
  return { error: INVALID_IDENTITY };
}
