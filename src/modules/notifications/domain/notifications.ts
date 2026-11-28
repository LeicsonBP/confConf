export type NotificationKind = "sorteio" | "evento_7d" | "evento_1d";

export interface NotificationCopy {
  title: string;
  body: string;
}

export function notificationCopy(
  kind: NotificationKind,
  eventName: string,
  eventDate: string,
): NotificationCopy {
  if (kind === "sorteio") {
    return {
      title: "Sorteio realizado",
      body: `Veja quem você tirou em ${eventName}.`,
    };
  }

  if (kind === "evento_7d") {
    return {
      title: "Falta 1 semana",
      body: `${eventName} acontece em ${eventDate}.`,
    };
  }

  return {
    title: "É amanhã",
    body: `${eventName} acontece amanhã (${eventDate}).`,
  };
}

function safeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
    return timeZone;
  } catch {
    return "America/Sao_Paulo";
  }
}

/** Data no formato YYYY-MM-DD no fuso informado. */
export function localDateString(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function addDaysToDateString(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Retorna o lembrete devido hoje para o evento, considerando a data local.
 * Exatamente 7 ou 1 dia antes; qualquer outro dia retorna null.
 */
export function reminderKindForEvent(
  startsAt: string,
  timeZone: string,
  now: Date = new Date(),
): "evento_7d" | "evento_1d" | null {
  const today = localDateString(now, timeZone);
  const eventDate = localDateString(new Date(startsAt), timeZone);

  if (eventDate === addDaysToDateString(today, 7)) return "evento_7d";
  if (eventDate === addDaysToDateString(today, 1)) return "evento_1d";
  return null;
}
