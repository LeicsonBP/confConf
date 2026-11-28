import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  localDateString,
  notificationCopy,
  reminderKindForEvent,
} from "./notifications";

describe("notificações", () => {
  it("monta os textos de cada tipo", () => {
    expect(notificationCopy("sorteio", "Festa", "20/12")).toEqual({
      title: "Sorteio realizado",
      body: "Veja quem você tirou em Festa.",
    });
    expect(notificationCopy("evento_7d", "Festa", "20/12").title).toBe("Falta 1 semana");
    expect(notificationCopy("evento_1d", "Festa", "20/12").body).toContain("amanhã");
  });

  it("calcula datas locais e soma dias", () => {
    expect(localDateString(new Date("2026-12-20T02:00:00.000Z"), "America/Sao_Paulo")).toBe(
      "2026-12-19",
    );
    expect(addDaysToDateString("2026-12-19", 7)).toBe("2026-12-26");
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("identifica lembretes exatamente a 7 e 1 dia", () => {
    const now = new Date("2026-12-19T15:00:00.000Z");
    expect(reminderKindForEvent("2026-12-26T23:00:00.000Z", "America/Sao_Paulo", now)).toBe(
      "evento_7d",
    );
    expect(reminderKindForEvent("2026-12-20T23:00:00.000Z", "America/Sao_Paulo", now)).toBe(
      "evento_1d",
    );
    expect(reminderKindForEvent("2026-12-22T23:00:00.000Z", "America/Sao_Paulo", now)).toBeNull();
  });
});
