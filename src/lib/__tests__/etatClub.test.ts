import { beforeAll, describe, expect, it } from "vitest";

// localStorage minimal (environnement node, sans navigateur).
beforeAll(() => {
  const m = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage;
});
import { CLE_CLUB_VU, clubVuLe } from "@/lib/etatClub";

describe("dernière visite du Club", () => {
  it("première fois : maintenant (pas de vieilles notifications), puis la date enregistrée", () => {
    localStorage.removeItem(CLE_CLUB_VU);
    const avant = Date.now();
    const vu = clubVuLe();
    expect(Date.parse(vu)).toBeGreaterThanOrEqual(avant - 1000);
    localStorage.setItem(CLE_CLUB_VU, "2026-01-01T00:00:00.000Z");
    expect(clubVuLe()).toBe("2026-01-01T00:00:00.000Z");
  });
});
