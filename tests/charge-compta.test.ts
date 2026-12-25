import { it, expect } from "vitest";
import type { EcritureEd, LigneEd } from "@/lib/compta/editions";
import { balanceSixColonnes, grandLivre, editionJournaux } from "@/lib/compta/editions";
import { lettrageAutomatique } from "@/lib/compta/tiers";
import { empreinteEcritures } from "@/lib/compta/provisions-sociales";
import { soldesIntermediaires } from "@/lib/compta/analyse";
import { bilanSynthetique } from "@/lib/compta/situation";

// Garde-fou de performance : 50 000 écritures (150 000 lignes) sur un exercice.
it("charge 50 000 écritures", () => {
  const N = 50_000, comptes = ["601100", "605100", "622100", "701100", "706100", "445200", "443100"];
  const ecritures: EcritureEd[] = [], lignes: (LigneEd & { validee?: boolean; piece?: string })[] = [];
  for (let i = 0; i < N; i++) {
    const date = new Date(Date.UTC(2026, i % 12, 1 + (i % 28)));
    const id = `e${i}`, m = 1000 + (i % 977) * 13;
    ecritures.push({ id, journal: i % 2 ? "AC" : "VE", numero: i + 1, date, piece: `P${i}`, libelle: `Opération ${i}`, origine: "SAISIE" });
    const vente = i % 2 === 0, tiers = `t${i % 400}`;
    lignes.push({ ecritureId: id, compte: vente ? "411100" : "401100", tiersId: tiers, libelle: "x", debit: vente ? m * 1.18 : 0, credit: vente ? 0 : m * 1.18, date, validee: true, lettrage: null, piece: `P${i}` });
    lignes.push({ ecritureId: id, compte: comptes[i % comptes.length].startsWith("7") === vente ? comptes[i % comptes.length] : vente ? "701100" : "601100", libelle: "x", debit: vente ? 0 : m, credit: vente ? m : 0, date });
    lignes.push({ ecritureId: id, compte: vente ? "443100" : "445200", libelle: "x", debit: vente ? 0 : m * 0.18, credit: vente ? m * 0.18 : 0, date });
  }
  const t = (nom: string, f: () => unknown) => { const d = performance.now(); f(); const ms = Math.round(performance.now() - d); console.log(`${nom.padEnd(32)} ${ms} ms`); expect(ms, nom).toBeLessThan(5000); };
  t("balance six colonnes", () => balanceSixColonnes(ecritures, lignes));
  t("grand livre", () => grandLivre(ecritures, lignes));
  t("journaux", () => editionJournaux(ecritures, lignes));
  const agr = Object.values(lignes.reduce((a, l) => { (a[l.compte] ??= { compte: l.compte, debit: 0, credit: 0 }); a[l.compte].debit += l.debit; a[l.compte].credit += l.credit; return a; }, {} as Record<string, { compte: string; debit: number; credit: number }>));
  t("soldes intermédiaires + bilan", () => { soldesIntermediaires(agr); bilanSynthetique(agr); });
  t("empreinte d'archivage", () => empreinteEcritures(ecritures.map((e) => ({ ...e, lignes: [] }))));
  t("lettrage automatique (tiers)", () => lettrageAutomatique(lignes.filter((l) => l.tiersId).map((l) => ({ id: `${l.ecritureId}-t`, compte: l.compte, tiersId: l.tiersId!, debit: l.debit, credit: l.credit, date: l.date, ecritureId: l.ecritureId, validee: true, lettrage: null, piece: l.piece ?? null }))));
}, 120_000);
