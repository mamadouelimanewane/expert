import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { lireUbl } from "@/lib/efacture/senegal";
import { ensureAccountingPeriodOpen } from "@/lib/accounting-period-lock";

// Réception de factures électroniques fournisseurs (UBL 2.1) :
// lecture structurée — aucune saisie, aucune OCR — puis écriture d'achat en brouillon.
// POST { clientId, xml, sens?: "achat" | "vente", compteCharge?: "6xxxxx", creer?: boolean }
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { clientId?: string; xml?: string; sens?: string; compteCharge?: string; creer?: boolean } | null;
  if (!session.cabinetId || !isObjectId(b?.clientId ?? "") || typeof b?.xml !== "string") return NextResponse.json({ error: "clientId et xml requis." }, { status: 400 });
  if (b.xml.length > 2_000_000) return NextResponse.json({ error: "Fichier trop volumineux." }, { status: 413 });
  const f = lireUbl(b.xml);
  if (!f) return NextResponse.json({ error: "Ce fichier n'est pas une facture UBL lisible (numéro, date et montant attendus)." }, { status: 400 });
  if (!b.creer) return NextResponse.json({ facture: f });

  const client = await prismaSystem.client.findFirst({ where: { id: b.clientId!, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const periode = f.date.slice(0, 7);
  if (!(await ensureAccountingPeriodOpen(client.id, periode)).open) return NextResponse.json({ error: `La période ${periode} est verrouillée.` }, { status: 409 });
  const vente = b.sens === "vente";
  const tiers = vente ? f.client.nom : f.fournisseur.nom;
  const libelle = `${f.avoir ? "Avoir" : "Facture"} ${f.numero} — ${tiers}`.slice(0, 200);
  const deja = await prismaSystem.tpeJournal.findFirst({ where: { cabinetId: session.cabinetId, clientId: client.id, libelle, montant: f.ttc } , select: { id: true } });
  if (deja) return NextResponse.json({ error: "Cette facture a déjà été enregistrée." }, { status: 409 });
  const compte = vente ? "701000" : (/^6\d{3,7}$/.test(b.compteCharge ?? "") ? b.compteCharge! : "604000");
  const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Client";
  const base = { cabinetId: session.cabinetId, clientId: client.id, businessName: nom, periode, date: f.date, libelle, entree: 0, sortie: 0, source: "EFACTURE", rawContent: `UBL ${f.numero}`, confidenceScore: 1, status: "PENDING" };
  const ecritures = vente
    ? [
      { ...base, montant: f.ht, debitCompte: "411000", debitIntitule: `Client ${tiers}`.slice(0, 120), creditCompte: compte, creditIntitule: "Ventes", imputationNote: "Facture électronique émise (UBL) — HT" },
      ...(f.tva > 0 ? [{ ...base, montant: f.tva, debitCompte: "411000", debitIntitule: `Client ${tiers}`.slice(0, 120), creditCompte: "443100", creditIntitule: "TVA facturée", imputationNote: "Facture électronique émise (UBL) — TVA" }] : []),
    ]
    : [
      { ...base, montant: f.ht, debitCompte: compte, debitIntitule: "Achats", creditCompte: "401000", creditIntitule: `Fournisseur ${tiers}`.slice(0, 120), imputationNote: `Facture électronique reçue (UBL) — NINEA ${f.fournisseur.ninea || "non indiqué"}` },
      ...(f.tva > 0 ? [{ ...base, montant: f.tva, debitCompte: "445200", debitIntitule: "TVA récupérable sur achats", creditCompte: "401000", creditIntitule: `Fournisseur ${tiers}`.slice(0, 120), imputationNote: "Facture électronique reçue (UBL) — TVA" }] : []),
    ];
  if (f.avoir) for (const e of ecritures) { [e.debitCompte, e.creditCompte] = [e.creditCompte, e.debitCompte]; [e.debitIntitule, e.creditIntitule] = [e.creditIntitule, e.debitIntitule]; }
  await prismaSystem.$transaction(ecritures.map((data) => prismaSystem.tpeJournal.create({ data })));
  return NextResponse.json({ facture: f, ecritures: ecritures.length }, { status: 201 });
}
