import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { balanceAnalytique, balanceAuxiliaire, balanceSixColonnes, centralisateur, echeancier, editionJournaux, grandLivre, grandLivreTiers } from "@/lib/compta/editions";
import { bornesExercice, chargerParametres } from "@/lib/compta/serveur";
import { intituleEbnl } from "@/lib/compta/ebnl-journal";
import { controlesLiasse, notesAnnexes } from "@/lib/compta/notes";
import { tableauImmobilisations } from "@/lib/compta/immobilisations";

export const maxDuration = 60;

// Données des éditions légales (écritures validées seulement).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), etat = u.searchParams.get("etat") ?? "balance";
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, firstName: true, lastName: true, ninea: true, rccm: true, address: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const du = u.searchParams.get("du"), au = u.searchParams.get("au");
  const dates = du || au ? { date: { ...(du ? { gte: new Date(`${du}T00:00:00Z`) } : {}), ...(au ? { lte: new Date(`${au}T23:59:59Z`) } : {}) } } : {};
  const [ecritures, lignes, bornes, cabinet] = await Promise.all([
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", ...dates }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 100000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, ...dates }, select: { ecritureId: true, compte: true, libelle: true, debit: true, credit: true, date: true, tiersId: true, lettrage: true, echeance: true, ventilation: true }, take: 300000 }),
    bornesExercice(clientId, exercice),
    session.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
  ]);
  // Filtre par établissement (multi-établissements) : écritures rattachées, ou « SIEGE » pour les non rattachées.
  const etab = u.searchParams.get("etablissement");
  if (etab) {
    const rattach = await prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", etablissementId: etab === "SIEGE" ? null : etab }, select: { id: true }, take: 100000 });
    const ids = new Set(rattach.map((x) => x.id));
    ecritures.splice(0, ecritures.length, ...ecritures.filter((x) => ids.has(x.id)));
    lignes.splice(0, lignes.length, ...lignes.filter((x) => ids.has(x.ecritureId)));
  }
  const etabLibelle = etab ? (etab === "SIEGE" ? "Siège / non ventilé" : (await prisma.etablissement.findFirst({ where: { id: etab, clientId }, select: { code: true, libelle: true } }).then((x) => (x ? `${x.code} — ${x.libelle}` : null)))) : null;
  const entete = { etablissement: etabLibelle, dossier: client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim(), ninea: client.ninea, rccm: client.rccm, adresse: client.address, cabinet: cabinet?.raisonSociale || cabinet?.nom || null, exercice, debut: bornes.debut, fin: bornes.fin, du, au, editeLe: new Date(), brouillons: await prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } }) };
  if (etat === "notes") {
    const immos = await prisma.fixedAsset.findMany({ where: { clientId }, take: 5000 });
    const tab = immos.length ? tableauImmobilisations(immos, bornes.debut, bornes.fin) : [];
    return NextResponse.json({ entete, notes: notesAnnexes(ecritures, lignes, bornes.fin), controles: controlesLiasse({ lignes, registreBrut: immos.length ? tab.reduce((s, t) => s + t.brutFin, 0) : null, registreAmort: immos.length ? tab.reduce((s, t) => s + t.amortFin, 0) : null }) });
  }
  const tiersDossier = () => prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, code: true, nom: true, compteCollectif: true, type: true }, orderBy: { code: "asc" } });
  if (etat === "brouillard") {
    const [ecrB, lignesB] = await Promise.all([
      prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "BROUILLON", ...dates }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 50000 }),
      prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: false, ...dates }, select: { ecritureId: true, compte: true, libelle: true, debit: true, credit: true, date: true }, take: 200000 }),
    ]);
    return NextResponse.json({ entete, journaux: editionJournaux(ecrB.map((e, i) => ({ ...e, numero: e.numero ?? i + 1 })), lignesB, u.searchParams.get("journal")) });
  }
  if (etat === "grand-livre-tiers") return NextResponse.json({ entete, tiersGL: grandLivreTiers(ecritures, lignes, await tiersDossier()) });
  if (etat === "echeancier") {
    const arrete = au ? new Date(`${au}T00:00:00Z`) : bornes.fin;
    const tous = await tiersDossier();
    return NextResponse.json({ entete, arrete, clients: echeancier(lignes, tous, arrete, "CLIENT"), fournisseurs: echeancier(lignes, tous, arrete, "FOURNISSEUR") });
  }
  if (etat === "analytique") return NextResponse.json({ entete, analytique: balanceAnalytique(lignes, await prisma.sectionAnalytique.findMany({ where: { clientId }, select: { id: true, axe: true, code: true, libelle: true }, orderBy: [{ axe: "asc" }, { code: "asc" }] })) });
  if (etat === "immobilisations") {
    const immos = await prisma.fixedAsset.findMany({ where: { clientId }, orderBy: { purchaseDate: "asc" }, take: 5000 });
    return NextResponse.json({ entete, registre: immos.map((i) => ({ code: i.code, libelle: i.label, categorie: i.category, acquisition: i.purchaseDate, miseEnService: i.serviceDate, valeur: i.value, residuelle: i.residualValue, duree: i.usefulLifeYears, mode: i.depreciationMethod, statut: i.status, cession: i.disposalDate, prixCession: i.disposalPrice })), tableau: immos.length ? tableauImmobilisations(immos, bornes.debut, bornes.fin) : [] });
  }
  if (etat === "journal") return NextResponse.json({ entete, journaux: editionJournaux(ecritures, lignes, u.searchParams.get("journal")) });
  if (etat === "centralisateur") return NextResponse.json({ entete, centralisateur: centralisateur(ecritures, lignes) });
  if (etat === "grand-livre") {
    const racine = u.searchParams.get("compte") ?? "";
    const ebnl = (await chargerParametres(clientId)).structure === "EBNL";
    const gl = grandLivre(ecritures, racine ? lignes.filter((l) => l.compte.startsWith(racine)) : lignes);
    return NextResponse.json({ entete, comptes: ebnl ? gl.map((c) => ({ ...c, intitule: intituleEbnl(c.compte) })) : gl });
  }
  if (etat === "tiers") return NextResponse.json({ entete, tiers: balanceAuxiliaire(lignes, await prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, code: true, nom: true, compteCollectif: true, type: true }, orderBy: { code: "asc" } })) });
  const balance = balanceSixColonnes(ecritures, lignes);
  if ((await chargerParametres(clientId)).structure === "EBNL") for (const c of balance.classes) for (const l of c.lignes) l.intitule = intituleEbnl(l.compte);
  return NextResponse.json({ entete, balance });
}
