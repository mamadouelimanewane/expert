import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { isEmailSendConfigured } from "@/lib/email-send";
import { isLLMConfigured } from "@/lib/llm";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { nouvelleFin } from "@/lib/saas/abonnement";
import { ETAPES, SEGMENTS, THEMES_SAISONNIERS, SEQUENCE_ACCUEIL } from "@/lib/commercial/pilotage";
import { comptesCommerciaux, destinataire, destinatairesSegment, envoyerMessage, redigerContenu, redigerRelance, tableauCommercial } from "@/lib/commercial/pilotage-serveur";
import { CLE_SEQUENCE, sequenceActive } from "@/lib/commercial/sequences-serveur";

// Onglet Commercial du back-office : pipeline, scores, relances rédigées par
// l'IA puis relues et envoyées par un opérateur, campagnes, contenus, parrainage.
export const maxDuration = 300;
const ID = z.string().regex(/^[a-f0-9]{24}$/i);
const MAX_ENVOIS_CAMPAGNE = 300;

export async function GET(req: Request) {
  const { denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const vue = new URL(req.url).searchParams.get("vue") ?? "pipeline";
  const config = { email: isEmailSendConfigured(), ia: isLLMConfigured(), sequence: await sequenceActive() };
  if (vue === "pipeline") {
    const [comptes, prospects] = await Promise.all([
      comptesCommerciaux(),
      prismaSystem.demandeEssai.findMany({ where: { convertieLe: null, statut: { notIn: ["ABANDONNEE", "CONVERTIE"] } }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, cabinet: true, createdAt: true, emailConfirmeLe: true, relanceeLe: true, source: true, desinscritLe: true, statut: true } }),
    ]);
    return NextResponse.json({ config, etapes: ETAPES, comptes, prospects });
  }
  if (vue === "tableau") return NextResponse.json({ config, ...(await tableauCommercial()) });
  if (vue === "campagnes") {
    const [campagnes, envois] = await Promise.all([
      prismaSystem.campagneMarketing.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prismaSystem.envoiMarketing.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    ]);
    return NextResponse.json({ config, campagnes, envois, segments: SEGMENTS, themes: THEMES_SAISONNIERS, sequence: SEQUENCE_ACCUEIL.map((e) => ({ etape: e.etape, jour: e.jour, objet: e.objet, texte: e.texte("SN") })) });
  }
  if (vue === "contenus") return NextResponse.json({ config, contenus: await prismaSystem.contenuMarketing.findMany({ where: { statut: { not: "ARCHIVE" } }, orderBy: { createdAt: "desc" }, take: 100 }) });
  if (vue === "parrainages") {
    const [ps, cabs] = await Promise.all([
      prismaSystem.parrainage.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      prismaSystem.cabinet.findMany({ where: { OR: [{ codeParrainage: { not: null } }, { parrainCabinetId: { not: null } }] }, select: { id: true, nom: true, raisonSociale: true, codeParrainage: true, abonnementFin: true } }),
    ]);
    const nom = new Map(cabs.map((c) => [c.id, c]));
    return NextResponse.json({ config, parrainages: ps.map((p) => ({ ...p, parrain: nom.get(p.parrainId)?.raisonSociale || nom.get(p.parrainId)?.nom || "—", filleul: nom.get(p.filleulId)?.raisonSociale || nom.get(p.filleulId)?.nom || "—", parrainPaye: !!nom.get(p.parrainId)?.abonnementFin && nom.get(p.parrainId)!.abonnementFin! > new Date() })) });
  }
  return NextResponse.json({ error: "Vue inconnue." }, { status: 400 });
}

const cible = z.object({ cabinetId: ID.optional(), demandeId: z.string().regex(/^[a-f0-9]{64}$/).optional() }).refine((c) => !!c.cabinetId !== !!c.demandeId, "Une seule cible.");
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rediger"), cible, objectif: z.enum(["RELANCE_ESSAI", "RETENTION", "MONTEE_GAMME", "PROSPECT"]), consigne: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("envoyer"), cible, objet: z.string().trim().min(3).max(200), texte: z.string().trim().min(20).max(5000) }),
  z.object({ action: z.literal("sequence"), active: z.boolean() }),
  z.object({ action: z.literal("campagne"), id: ID.optional(), titre: z.string().trim().min(3).max(150), segment: z.enum(["TOUS", "ESSAIS", "GRATUIT", "PAYANTS", "PROSPECTS"]), pays: z.string().trim().max(3).optional(), objet: z.string().trim().min(3).max(200), texte: z.string().trim().min(20).max(8000) }),
  z.object({ action: z.literal("redigerCampagne"), theme: z.string().trim().min(5).max(300), segment: z.enum(["TOUS", "ESSAIS", "GRATUIT", "PAYANTS", "PROSPECTS"]) }),
  z.object({ action: z.literal("apercuCampagne"), id: ID }),
  z.object({ action: z.literal("envoyerCampagne"), id: ID, confirmation: z.number().int() }),
  z.object({ action: z.literal("genererContenu"), format: z.enum(["ARTICLE", "LINKEDIN", "FICHE", "EMAIL"]), sujet: z.string().trim().min(5).max(300), pays: z.string().trim().max(3).optional() }),
  z.object({ action: z.literal("modifierContenu"), id: ID, titre: z.string().trim().min(1).max(200).optional(), texte: z.string().max(20000).optional(), statut: z.enum(["BROUILLON", "VALIDE", "ARCHIVE"]).optional() }),
  z.object({ action: z.literal("recompense"), id: ID, decision: z.enum(["ACCORDER", "REFUSER"]) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data, op = session.email;
  try {
    if (b.action === "rediger") {
      let contexte: Parameters<typeof redigerRelance>[1] = { etape: "PROSPECT" };
      if (b.cible.cabinetId) {
        const c = (await comptesCommerciaux()).find((x) => x.id === b.cible.cabinetId);
        if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
        const { statut, offre, essai, utilisateurs, dossiers, ecritures, ecritures30, ecrituresPrec30, joursDepuisConnexion, joursAvantFinEssai } = c.mesures;
        contexte = { etape: c.etape, mesures: { statut, offre, essai, utilisateurs, dossiers, ecritures, ecritures30, ecrituresPrec30, joursDepuisConnexion, joursAvantFinEssai }, manques: c.score?.manques, raisons: c.risque?.raisons, opportunite: c.opportunite };
      }
      const r = await redigerRelance(b.objectif, { ...contexte, consigne: b.consigne }, session.id);
      return NextResponse.json({ ok: true, ...r });
    }
    if (b.action === "envoyer") {
      const d = await destinataire(b.cible);
      if (!d) return NextResponse.json({ error: "Destinataire indisponible : désinscrit, sans adresse confirmée ou cabinet clôturé." }, { status: 409 });
      await envoyerMessage(d, b.objet, b.texte, { type: "RELANCE", envoyePar: op });
      if (b.cible.demandeId) await prismaSystem.demandeEssai.update({ where: { id: b.cible.demandeId }, data: { relanceeLe: new Date(), statut: "CONTACTEE" } }).catch(() => undefined);
      await journalOperateur(op, "RELANCE_ENVOYEE", b.objet, b.cible.cabinetId ?? null);
      return NextResponse.json({ ok: true, message: "Message envoyé." });
    }
    if (b.action === "sequence") {
      await prismaSystem.parametrePlateforme.upsert({ where: { cle: CLE_SEQUENCE }, create: { cle: CLE_SEQUENCE, valeur: { active: b.active }, updatedBy: op }, update: { valeur: { active: b.active }, updatedBy: op } });
      await journalOperateur(op, b.active ? "SEQUENCE_ACTIVEE" : "SEQUENCE_DESACTIVEE", "Séquence d'accueil");
      return NextResponse.json({ ok: true, message: b.active ? "Séquence d'accueil activée : les nouveaux cabinets recevront les messages à J+1, J+3, J+7 et 3 jours avant la fin de l'essai." : "Séquence d'accueil désactivée." });
    }
    if (b.action === "campagne") {
      const data = { titre: b.titre, segment: b.segment, pays: b.pays || null, objet: b.objet, texte: b.texte };
      if (b.id) {
        const r = await prismaSystem.campagneMarketing.updateMany({ where: { id: b.id, statut: "BROUILLON" }, data });
        if (!r.count) return NextResponse.json({ error: "Campagne déjà envoyée : elle n'est plus modifiable." }, { status: 409 });
        return NextResponse.json({ ok: true, message: "Campagne enregistrée." });
      }
      const c = await prismaSystem.campagneMarketing.create({ data: { ...data, creePar: op } });
      return NextResponse.json({ ok: true, id: c.id, message: "Campagne créée (brouillon)." });
    }
    if (b.action === "redigerCampagne") {
      const r = await redigerRelance("RELANCE_ESSAI", { etape: b.segment, consigne: `Message collectif d'information sur le thème : « ${b.theme} ». Utile et concret pour un cabinet comptable, sans date ni chiffre inventé (laisse « [date] » si une date est nécessaire).` }, session.id);
      return NextResponse.json({ ok: true, ...r });
    }
    if (b.action === "apercuCampagne") {
      const c = await prismaSystem.campagneMarketing.findUnique({ where: { id: b.id } });
      if (!c) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
      const ds = await destinatairesSegment(c.segment as never, c.pays);
      return NextResponse.json({ ok: true, nombre: ds.length, plafond: MAX_ENVOIS_CAMPAGNE, exemple: ds.slice(0, 5).map((d) => d.cabinet) });
    }
    if (b.action === "envoyerCampagne") {
      const c = await prismaSystem.campagneMarketing.findUnique({ where: { id: b.id } });
      if (!c || c.statut !== "BROUILLON") return NextResponse.json({ error: "Campagne introuvable ou déjà envoyée." }, { status: 409 });
      const ds = await destinatairesSegment(c.segment as never, c.pays);
      if (b.confirmation !== ds.length) return NextResponse.json({ error: `Le nombre de destinataires a changé (${ds.length}) : refaites l'aperçu.` }, { status: 409 });
      const verrou = await prismaSystem.campagneMarketing.updateMany({ where: { id: c.id, statut: "BROUILLON" }, data: { statut: "ENVOYEE", envoyeeLe: new Date() } });
      if (!verrou.count) return NextResponse.json({ error: "Campagne déjà en cours d'envoi." }, { status: 409 });
      let envoyes = 0, ignores = 0;
      for (const d of ds.slice(0, MAX_ENVOIS_CAMPAGNE)) {
        try { await envoyerMessage(d, c.objet, c.texte, { type: "CAMPAGNE", envoyePar: op, campagneId: c.id }); envoyes++; } catch { ignores++; }
      }
      ignores += Math.max(0, ds.length - MAX_ENVOIS_CAMPAGNE);
      await prismaSystem.campagneMarketing.update({ where: { id: c.id }, data: { envoyes, ignores } });
      await journalOperateur(op, "CAMPAGNE_ENVOYEE", `${c.titre} : ${envoyes} envoyé(s), ${ignores} non envoyé(s)`);
      return NextResponse.json({ ok: true, message: `Campagne envoyée : ${envoyes} message(s)${ignores ? `, ${ignores} non envoyé(s)` : ""}.` });
    }
    if (b.action === "genererContenu") {
      const r = await redigerContenu(b.format, b.sujet, b.pays || null, session.id);
      const c = await prismaSystem.contenuMarketing.create({ data: { format: b.format, sujet: b.sujet, pays: b.pays || null, titre: r.titre, texte: r.texte, creePar: op } });
      return NextResponse.json({ ok: true, contenu: c, message: "Brouillon rédigé : relisez-le avant toute publication." });
    }
    if (b.action === "modifierContenu") {
      const { id, ...data } = b;
      await prismaSystem.contenuMarketing.update({ where: { id }, data });
      return NextResponse.json({ ok: true, message: "Contenu enregistré." });
    }
    // Récompense de parrainage : un mois ajouté à l'abonnement payé du parrain.
    const pr = await prismaSystem.parrainage.findUnique({ where: { id: b.id } });
    if (!pr || pr.statut !== "ACQUIS") return NextResponse.json({ error: "Parrainage non acquis ou déjà traité." }, { status: 409 });
    if (b.decision === "REFUSER") {
      await prismaSystem.parrainage.update({ where: { id: pr.id }, data: { statut: "REFUSE", recompensePar: op, recompenseLe: new Date() } });
      await journalOperateur(op, "PARRAINAGE_REFUSE", pr.id, pr.parrainId);
      return NextResponse.json({ ok: true, message: "Parrainage refusé." });
    }
    const parrain = await prismaSystem.cabinet.findUnique({ where: { id: pr.parrainId }, select: { abonnementFin: true } });
    if (!parrain?.abonnementFin || parrain.abonnementFin <= new Date()) return NextResponse.json({ error: "Le parrain n'a pas d'abonnement payé en cours : accordez le mois offert lors de son prochain paiement." }, { status: 409 });
    const fin = nouvelleFin(parrain.abonnementFin, 1);
    await prismaSystem.cabinet.update({ where: { id: pr.parrainId }, data: { abonnementFin: fin } });
    await prismaSystem.parrainage.update({ where: { id: pr.id }, data: { statut: "RECOMPENSE", recompensePar: op, recompenseLe: new Date() } });
    await journalOperateur(op, "PARRAINAGE_RECOMPENSE", `Abonnement prolongé jusqu'au ${fin.toISOString().slice(0, 10)}`, pr.parrainId);
    return NextResponse.json({ ok: true, message: `Mois offert : abonnement du parrain prolongé jusqu'au ${fin.toLocaleDateString("fr-FR")}.` });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur." }, { status: 500 });
  }
}
