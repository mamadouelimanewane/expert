import { describe, expect, it } from "vitest";
import { sectionsDuRole, SECTIONS_PAR_ROLE } from "@/lib/menu-role";
import { readFileSync } from "node:fs";

describe("Menu par rôle", () => {
  it("l'administrateur voit tout ; les autres rôles ont un sous-ensemble de sections existantes", () => {
    expect(sectionsDuRole("ADMIN")).toBeNull();
    expect(sectionsDuRole(undefined)).toBeNull();
    const headers = [...readFileSync("src/components/layout/Sidebar.tsx", "utf8").matchAll(/header: "([^"]+)"/g)].map((m) => m[1]);
    for (const [role, sections] of Object.entries(SECTIONS_PAR_ROLE)) for (const s of sections) expect(headers, `${role} : ${s}`).toContain(s);
    expect(sectionsDuRole("ASSISTANT")).not.toContain("PLATEFORME, SÉCURITÉ & MIGRATION");
  });
});
