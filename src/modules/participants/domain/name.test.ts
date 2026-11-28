import { describe, expect, it } from "vitest";
import { normalizePersonName } from "./name";

describe("normalizePersonName", () => {
  it("ignora caixa, acentos, pontuação e espaços extras", () => {
    expect(normalizePersonName("  Vanderlei  Cristiano Palhano ")).toBe(
      "vanderlei cristiano palhano",
    );
    expect(normalizePersonName("Adriana Pimel")).toBe("adriana pimel");
    expect(normalizePersonName("José  D'Ávila-Neto")).toBe("jose davilaneto");
  });
});
