import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { entreeDepuisPiece, JOURNAL_GUIDE, lignesGuidees } from "@/lib/compta/saisie-guidee";
import { chargerParametres } from "@/lib/compta/serveur";
import { historiqueDepuisEcritures, suggererCompte } from "@/lib/compta/apprentissage";

// Pièces du dossier déjà lues (lecture automatique) et pas encore comptabilisées, avec l'écriture proposée.
type Facture = { supplier?: string; invoiceNumber?: string; date?: string; totalHT?: number; tva?: number; totalTTC?: number };
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const docs = await prisma.document.findMany({ where: { clientId, type: "FACTURE", status: "PROCESSED" }, select: { id: true, fileName: true, ocrData: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 200 });
  const deja = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, documentId: { in: docs.map((d) => d.id) } }, select: { documentId: true } })).map((e) => e.documentId));
  const [tiers, parametres] = await Promise.all([prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true, compteCollectif: true, type: true, delaiPaiementJours: true } }), chargerParametres(clientId)]);
  const ecrH = await prisma.ecritureComptable.findMany({ where: { clientId, statut: "VALIDEE" }, select: { id: true, libelle: true }, orderBy: { date: "desc" }, take: 2000 });
  const hist = historiqueDepuisEcritures(await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecrH.map((e) => e.id) } }, select: { ecritureId: true, compte: true, tiersId: true } }), ecrH);
  const pieces = docs.filter((d) => !deja.has(d.id)).flatMap((d) => {
    const o = (d.ocrData ?? {}) as { invoiceData?: Facture; sens?: string | null };
    if (!o.invoiceData || !(o.invoiceData.totalTTC || o.invoiceData.totalHT)) return [];
    const sens = o.sens === "vente" ? "vente" : "achat";
    const { entree, date, piece } = entreeDepuisPiece(o.invoiceData, sens);
    const nom = (o.invoiceData.supplier ?? "").toLowerCase();
    const t = nom ? tiers.find((x) => x.type === (sens === "vente" ? "CLIENT" : "FOURNISSEUR") && (x.nom.toLowerCase().includes(nom) || nom.includes(x.nom.toLowerCase()))) : undefined;
    const echeance = t && date ? new Date(new Date(date).getTime() + t.delaiPaiementJours * 86_400_000).toISOString().slice(0, 10) : null;
    const appris = suggererCompte(hist, { tiersId: t?.id, libelle: `${o.invoiceData.supplier ?? ""} ${entree.libelle}`, classe: sens === "vente" ? "7" : "6" })[0];
    if (appris && appris.confiance >= 40) entree.compteGestion = appris.compte;
    return [{ documentId: d.id, compteAppris: appris ?? null, fichier: d.fileName, fournisseur: o.invoiceData.supplier ?? null, date, piece, journal: JOURNAL_GUIDE[entree.type], libelle: entree.libelle, tiers: t ? { id: t.id, nom: t.nom } : null, lignes: lignesGuidees({ ...entree, comptes: parametres.comptes, tiers: t ? { id: t.id, compteCollectif: t.compteCollectif } : null, echeance }) }];
  });
  return NextResponse.json({ pieces });
}
