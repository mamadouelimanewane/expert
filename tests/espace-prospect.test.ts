import { describe, expect, it, vi, beforeEach } from "vitest";

const fausse = vi.hoisted(() => ({
  cabinet: { findUnique: vi.fn(), update: vi.fn() },
  client: { count: vi.fn() },
  demandeEssai: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  user: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prismaSystem: fausse, prisma: {}, default: {} }));
vi.mock("@/lib/securite/jetons-compte", () => ({ creerJeton: vi.fn(), envoyerLien: vi.fn(), lienDefinition: vi.fn() }));

import { installerDemoOffre } from "@/lib/demo/installer";
import { ouvrirEspaceProspect } from "@/lib/saas/cabinet-essai";

const pres = { email: "p@example.com", firstName: "P", lastName: "Q" };
beforeEach(() => vi.clearAllMocks());

describe("espace de démonstration d'un prospect", () => {
  it("refuse de remplir un cabinet de démonstration partagé", async () => {
    fausse.cabinet.findUnique.mockResolvedValue({ id: "c1", slug: "demo-pro" });
    await expect(installerDemoOffre("GOLD", pres, { cabinetId: "c1" })).rejects.toThrow(/Garde-fou/);
  });
  it("refuse de remplir un cabinet qui a déjà des dossiers", async () => {
    fausse.cabinet.findUnique.mockResolvedValue({ id: "c1", slug: "cabinet-dupont" });
    fausse.client.count.mockResolvedValue(3);
    await expect(installerDemoOffre("GOLD", pres, { cabinetId: "c1" })).rejects.toThrow(/déjà des dossiers/);
  });
  it("ne crée rien pour une demande déjà convertie ou non confirmée", async () => {
    fausse.demandeEssai.findUnique.mockResolvedValue({ id: "d", statut: "CONVERTIE", emailConfirmeLe: new Date() });
    expect(await ouvrirEspaceProspect("d")).toBeNull();
    fausse.demandeEssai.findUnique.mockResolvedValue({ id: "d", statut: null, emailConfirmeLe: null });
    expect(await ouvrirEspaceProspect("d")).toBeNull();
    expect(fausse.demandeEssai.updateMany).not.toHaveBeenCalled();
  });
  it("deux clics sur le lien ne créent qu'un cabinet", async () => {
    fausse.demandeEssai.findUnique.mockResolvedValue({ id: "d", statut: null, emailConfirmeLe: new Date(), name: "A B", email: "a@b.sn", cabinet: "X" });
    fausse.demandeEssai.updateMany.mockResolvedValue({ count: 0 });
    expect(await ouvrirEspaceProspect("d")).toBeNull();
    expect(fausse.user.findUnique).not.toHaveBeenCalled();
  });
});
