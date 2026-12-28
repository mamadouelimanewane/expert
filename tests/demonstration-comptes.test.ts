import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("@/lib/prisma", () => ({ prismaSystem: {}, prisma: {}, default: {} }));
import { refusDemonstration } from "@/lib/api-auth";

describe("sessions de démonstration et comptes", () => {
  it("refuse une session non réelle, laisse passer une vraie", async () => {
    const r = refusDemonstration({ authReelle: false });
    expect(r?.status).toBe(403);
    expect(refusDemonstration(undefined)?.status).toBe(403);
    expect(refusDemonstration({ authReelle: true })).toBeNull();
  });
  it("les écritures sur les comptes et la sécurité du cabinet appliquent le refus", () => {
    for (const f of [
      "src/app/api/admin/users/[id]/route.ts",
      "src/app/api/admin/users/inviter/route.ts",
      "src/app/api/cabinet/equipe/route.ts",
      "src/app/api/cabinet/espace/route.ts",
      "src/app/api/securite/cabinet/route.ts",
    ]) expect(readFileSync(f, "utf8"), f).toContain("refusDemonstration(");
  });
  it("les écrans à données d'exemple sans bandeau sont désormais signalés", async () => {
    const { natureExemple } = await import("@/lib/pages-exemple");
    for (const p of ["/cabinet/partner", "/mobile-money/bulk-payout", "/audit/scanner-benford"]) expect(natureExemple(p)).toBe("DONNEES");
  });
});
