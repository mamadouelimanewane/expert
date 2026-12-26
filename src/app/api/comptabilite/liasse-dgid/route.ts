import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { tableauFluxTresorerie } from "@/lib/compta/tft";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";
import { MODELES_DGID, remplissageModeleNormal } from "@/lib/ohada/modele-dgid";
import { remplissageNotes } from "@/lib/ohada/notes-dgid";
import { remplissageListeClients, remplissageListeSousTraitants } from "@/lib/ohada/annexes-dgid";
import { remplissageModeleSMT, type SoldeTiers } from "@/lib/ohada/smt-dgid";
import { remplissageCompteAmortissement, remplissageProvisions } from "@/lib/ohada/amort-prov-dgid";
import { etatSMT } from "@/lib/compta/smt";
import { intituleCompte } from "@/lib/compta/plan";
import { lireZip, remplirClasseur, serieExcel } from "@/lib/xlsx/remplir-modele";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const gabaritPublic = (nom: string) => readFile(path.join(process.cwd(), "public", "modeles-dgid", nom)).catch(() => null);
const telechargement = (fichier: Buffer, nom: string, entetes: Record<string, string> = {}) =>
  new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": XLSX, "Content-Disposition": `attachment; filename="${nom}"`, ...entetes } });

/** Lignes validées de l'exercice et identifiants des écritures d'à-nouveaux. */
async function lignesExercice(clientId: string, exercice: number) {
  const [lignes, an] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true }, take: 400000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } }),
  ]);
  return { lignes, aNouveaux: new Set(an.map((e) => e.id)) };
}

/** Montants par rubrique de l'état des recettes et des dépenses (SMT). */
const rubriques = (lignes: { ecritureId: string; compte: string; debit: number; credit: number }[]) =>
  Object.fromEntries(etatSMT(lignes, 0, { debut: 0, fin: 0 }, { debut: 0, fin: 0 }).lignes.map((x) => [x.code, x.montant]));

export const maxDuration = 60;

// Le modèle officiel est téléchargé depuis la plateforme Sen-ETAFI de la DGID (mis en cache quelques heures).
let cache: { buf: Buffer; le: number } | null = null;
/** Modèle officiel livré avec l'application (téléchargé depuis Sen-ETAFI, page de connexion). */
async function modeleLivre(): Promise<Buffer | null> {
  try { return await readFile(path.join(process.cwd(), "public", "modeles-dgid", "systeme-normal.xlsx")); } catch { return null; }
}

/** Modèle déposé par le cabinet (version plus récente que celle livrée), prioritaire. */
async function modeleDuCabinet(): Promise<Buffer | null> {
  const m = await prisma.modeleOfficiel.findFirst({ where: { code: "DGID_NORMAL" }, orderBy: { deposeLe: "desc" }, select: { fichier: true } });
  return m ? Buffer.from(m.fichier) : null;
}

async function modeleNormal() {
  if (cache && Date.now() - cache.le < 6 * 3600_000) return cache.buf;
  const r = await fetch(MODELES_DGID.NORMAL, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`La plateforme Sen-ETAFI a répondu ${r.status}.`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 10_000 || buf.readUInt32LE(0) !== 0x04034b50) throw new Error("Le fichier reçu de Sen-ETAFI n'est pas un classeur Excel.");
  cache = { buf, le: Date.now() };
  return buf;
}

async function flux(clientId: string, exercice: number) {
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 });
  if (!lignes.length) return null;
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  return tableauFluxTresorerie(lignes.filter((l) => an.has(l.ecritureId)), lignes.filter((l) => !an.has(l.ecritureId))).lignes as Record<string, number>;
}

// GET : liasse du dossier écrite dans le classeur officiel de la DGID (système normal), prête à déposer sur Sen-ETAFI après contrôle.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  if (u.searchParams.get("modele") === "1") {
    const m = await prisma.modeleOfficiel.findFirst({ where: { code: "DGID_NORMAL" }, orderBy: { deposeLe: "desc" }, select: { nom: true, taille: true, deposeLe: true } });
    return NextResponse.json({ modele: m, livre: !!(await modeleLivre()) });
  }
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const annexe = u.searchParams.get("annexe");
  if (annexe === "clients" || annexe === "sous-traitants") {
    const [lignes, tiers] = await Promise.all([
      prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true }, take: 400000 }),
      prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true, ninea: true } }),
    ]);
    if (!lignes.length) return NextResponse.json({ error: `Aucune écriture validée pour l'exercice ${exercice}.` }, { status: 404 });
    let gabarit: Buffer;
    try { gabarit = await readFile(path.join(process.cwd(), "public", "modeles-dgid", annexe === "clients" ? "liste-clients.xlsx" : "liste-sous-traitants.xlsx")); } catch { return NextResponse.json({ error: "Modèle d'annexe introuvable." }, { status: 500 }); }
    let remplissage, info: string;
    if (annexe === "clients") {
      const c = remplissageListeClients(lignes, tiers);
      remplissage = c.remplissage;
      info = `${c.nombre} client(s)${c.nonAttribue ? `, ${Number(c.nonAttribue).toLocaleString("fr-FR")} de chiffre d'affaires non rattaché à un client` : ""}`;
    } else {
      const st = remplissageListeSousTraitants(lignes, tiers);
      remplissage = st.remplissage;
      info = `${st.nombre} sous-traitant(s)`;
    }
    const { fichier } = remplirClasseur(gabarit, [remplissage]);
    return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${annexe === "clients" ? "liste-des-clients" : "liste-des-sous-traitants"}-${exercice}.xlsx"`, "X-Info-Annexe": encodeURIComponent(info) } });
  }
  if (annexe === "amortissements" || annexe === "provisions") {
    const { lignes, aNouveaux } = await lignesExercice(clientId, exercice);
    if (!lignes.length) return NextResponse.json({ error: `Aucune écriture validée pour l'exercice ${exercice}.` }, { status: 404 });
    const gabarit = await gabaritPublic(annexe === "amortissements" ? "compte-amortissement.xlsx" : "compte-provision.xlsx");
    if (!gabarit) return NextResponse.json({ error: "Modèle d'annexe introuvable." }, { status: 500 });
    let remplissage, info: string;
    if (annexe === "amortissements") {
      const a = remplissageCompteAmortissement(lignes, aNouveaux);
      remplissage = a.remplissage;
      info = `amortissements cumulés en fin d'exercice ${a.total.toLocaleString("fr-FR")}${a.nonDetaille ? `, dont ${a.nonDetaille.toLocaleString("fr-FR")} sans ligne propre dans le modèle (compris dans les sous-totaux et le total)` : ""}`;
    } else {
      const p = remplissageProvisions(lignes, aNouveaux, intituleCompte);
      remplissage = p.remplissage;
      info = p.nombre ? `${p.nombre} compte(s) de provision ou de dépréciation mouvementé(s)` : "aucun mouvement de provision ou de dépréciation sur l'exercice";
    }
    const { fichier, manquants } = remplirClasseur(gabarit, [remplissage]);
    return telechargement(fichier, annexe === "amortissements" ? `compte-amortissement-${exercice}.xlsx` : `provisions-${exercice}.xlsx`, { "X-Info-Annexe": encodeURIComponent(info), "X-Elements-Non-Places": encodeURIComponent(manquants.join(" ; ")) });
  }
  const l = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in l) return NextResponse.json({ error: l.erreur }, { status: l.statut });
  if (u.searchParams.get("type") === "smt") {
    const gabarit = await gabaritPublic("smt.xlsx");
    if (!gabarit) return NextResponse.json({ error: "Modèle SMT introuvable." }, { status: 500 });
    const [bN, bN1, eN, eN1, tiers] = await Promise.all([bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1), lignesExercice(clientId, exercice), lignesExercice(clientId, exercice - 1), prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true } })]);
    const noms = new Map(tiers.map((t) => [t.id, t.nom]));
    const soldesTiers = (pref: string, sens: 1 | -1): SoldeTiers[] => {
      const m = new Map<string, SoldeTiers>();
      for (const x of eN.lignes) {
        if (!x.compte.startsWith(pref)) continue;
        const cle = x.tiersId ?? "";
        const t = m.get(cle) ?? { nom: (x.tiersId && noms.get(x.tiersId)) || "Sans tiers identifié", debut: 0, fin: 0 };
        const v = sens * (x.debit - x.credit);
        t.fin += v; if (eN.aNouveaux.has(x.ecritureId)) t.debut += v;
        m.set(cle, t);
      }
      return [...m.values()];
    };
    const mois = Math.max(1, Math.round((bN.fin.getTime() - bN.debut.getTime()) / (30.44 * 86_400_000)));
    const ouvertureSMT = (e: typeof eN) => {
      const m = new Map<string, { numero: string; debit: number; credit: number }>();
      for (const x of e.lignes) if (e.aNouveaux.has(x.ecritureId)) { const o = m.get(x.compte) ?? { numero: x.compte, debit: 0, credit: 0 }; o.debit += x.debit; o.credit += x.credit; m.set(x.compte, o); }
      return [...m.values()];
    };
    const sansAN = (e: typeof eN) => e.lignes.filter((x) => !e.aNouveaux.has(x.ecritureId));
    const { remplissages, alertes } = remplissageModeleSMT({
      id: { raisonSociale: l.identification.raisonSociale, nif: l.identification.nif, rccm: l.identification.rccm, adresse: l.identification.adresse, formeJuridique: l.identification.formeJuridique, debut: bN.debut, fin: bN.fin, finPrecedent: l.comparatif ? bN1.fin : null, dureeMois: mois },
      balance: l.balance, balanceN1: l.comparatif ? l.balanceN1 : null, ouverture: ouvertureSMT(eN),
      rubriques: rubriques(sansAN(eN)), rubriquesN1: eN1.lignes.length ? rubriques(sansAN(eN1)) : null,
      creances: soldesTiers("41", 1), dettes: soldesTiers("40", -1),
    }, serieExcel);
    const { fichier, manquants } = remplirClasseur(gabarit, remplissages);
    return telechargement(fichier, `etats-financiers-smt-dgid-${exercice}.xlsx`, { "X-Elements-Non-Places": encodeURIComponent(manquants.join(" ; ")), "X-Alertes": encodeURIComponent(alertes.join(" ; ")) });
  }
  let modele = (await modeleDuCabinet()) ?? (await modeleLivre());
  if (!modele) {
    try { modele = await modeleNormal(); } catch { return NextResponse.json({ error: "Le modèle officiel n'a pas pu être téléchargé depuis Sen-ETAFI par le serveur. Téléchargez-le depuis la plateforme (modèle « Système normal ») et déposez-le une fois dans l'application : il sera réutilisé pour tous les dossiers.", modeleRequis: true }, { status: 424 }); }
  }
  const [bN, bN1, fN, fN1] = await Promise.all([bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1), flux(clientId, exercice), flux(clientId, exercice - 1)]);
  const mois = Math.max(1, Math.round((bN.fin.getTime() - bN.debut.getTime()) / (30.44 * 86_400_000)));
  const remplissage = remplissageModeleNormal(l.etats, { n: fN, n1: fN1 }, { raisonSociale: l.identification.raisonSociale, nif: l.identification.nif, rccm: l.identification.rccm, adresse: l.identification.adresse, debut: bN.debut, fin: bN.fin, finPrecedent: l.comparatif ? bN1.fin : null, dureeMois: mois }, serieExcel);
  const notes = remplissageNotes(l.balance, l.comparatif ? l.balanceN1 : null);
  const { fichier, manquants } = remplirClasseur(modele, [...remplissage, ...notes]);
  const nom = `Etats financiers DGID ${l.identification.raisonSociale} ${exercice}`.replace(/[^\p{L}\p{N} _-]/gu, " ").replace(/\s+/g, " ").trim();
  return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="etats-financiers-dgid-${exercice}.xlsx"; filename*=UTF-8''${encodeURIComponent(nom)}.xlsx`, "X-Elements-Non-Places": encodeURIComponent(manquants.join(" ; ").slice(0, 1500)) } });
}

// POST : dépôt du modèle officiel (classeur « Système normal » téléchargé depuis Sen-ETAFI), contrôlé puis conservé pour le cabinet.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const f = form?.get("fichier");
  if (!f || typeof f === "string") return NextResponse.json({ error: "Joignez le fichier Excel du modèle." }, { status: 400 });
  if (f.size > 5_000_000) return NextResponse.json({ error: "Fichier trop lourd pour un modèle (5 Mo au plus)." }, { status: 413 });
  const buf = Buffer.from(await f.arrayBuffer());
  if (buf.length < 10_000 || buf.readUInt32LE(0) !== 0x04034b50) return NextResponse.json({ error: "Ce fichier n'est pas un classeur Excel (.xlsx)." }, { status: 400 });
  let feuilles: string[] = [];
  try {
    const wb = lireZip(buf).find((e) => e.nom === "xl/workbook.xml")?.donnees.toString("utf8") ?? "";
    feuilles = [...wb.matchAll(/<sheet [^>]*?name="([^"]+)"/g)].map((m) => m[1]);
  } catch { return NextResponse.json({ error: "Classeur illisible." }, { status: 400 }); }
  const attendues = ["BILAN PAYSAGE", "COMPTE DE RESULTAT", "FLUX DE TRESORERIE", "Page de garde", "Fiche de renseignement R1"];
  const absentes = attendues.filter((x) => !feuilles.includes(x));
  if (absentes.length) return NextResponse.json({ error: `Ce n'est pas le modèle « Système normal » de la DGID : feuilles absentes (${absentes.join(", ")}).` }, { status: 400 });
  await prisma.modeleOfficiel.create({ data: { cabinetId: session.cabinetId, code: "DGID_NORMAL", nom: f.name.slice(0, 200), fichier: buf, taille: buf.length, deposeParId: session.id } });
  return NextResponse.json({ ok: true, feuilles: feuilles.length }, { status: 201 });
}
