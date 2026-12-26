import { prismaSystem } from "@/lib/prisma";
import { limitesCabinet, offreDePlan } from "@/lib/saas/abonnement";
import { SLUGS_DEMO } from "@/lib/demo/jeu-demo";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { completer, isLLMConfigured } from "@/lib/llm";
import { etapeCabinet, jetonDesinscription, masquer, opportunite, piedDesinscription, remplirVariables, risqueDepart, scoreEssai, type MesuresCabinet, type Segment } from "./pilotage";

// Pilotage commercial côté serveur : mesures d'usage par cabinet, tableau
// de bord, rédaction assistée, envois (toujours déclenchés par un opérateur
// ou par la séquence d'accueil que l'opérateur a activée).

const JOUR = 86_400_000;
const base = () => process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://expert-pi.vercel.app";

export type CompteCommercial = {
  id: string; nom: string; pays: string; creeLe: Date; etape: ReturnType<typeof etapeCabinet>;
  mesures: MesuresCabinet; score: ReturnType<typeof scoreEssai> | null; risque: ReturnType<typeof risqueDepart> | null; opportunite: string | null;
  desinscrit: boolean; parrain: string | null;
};

/** Mesures d'usage de tous les cabinets (hors démonstrations). */
export async function comptesCommerciaux(maintenant = new Date()): Promise<CompteCommercial[]> {
  const il30 = new Date(maintenant.getTime() - 30 * JOUR), il60 = new Date(maintenant.getTime() - 60 * JOUR);
  const [cabinets, users, clients, ecr, ecr30, ecr60, bulletins, documents] = await Promise.all([
    prismaSystem.cabinet.findMany({ select: { id: true, nom: true, raisonSociale: true, slug: true, pays: true, plan: true, statut: true, trialExpiresAt: true, abonnementFin: true, maxCollaborateurs: true, ordreVerifie: true, createdAt: true, marketingDesinscritLe: true, parrainCabinetId: true } }),
    prismaSystem.user.findMany({ where: { isActive: true, role: { not: "CLIENT" } }, select: { cabinetId: true, lastLoginAt: true } }),
    prismaSystem.client.groupBy({ by: ["cabinetId"], where: { isActive: true }, _count: { _all: true } }),
    prismaSystem.ecritureComptable.groupBy({ by: ["cabinetId"], _count: { _all: true } }),
    prismaSystem.ecritureComptable.groupBy({ by: ["cabinetId"], where: { createdAt: { gte: il30 } }, _count: { _all: true } }),
    prismaSystem.ecritureComptable.groupBy({ by: ["cabinetId"], where: { createdAt: { gte: il60, lt: il30 } }, _count: { _all: true } }),
    prismaSystem.payslip.groupBy({ by: ["cabinetId"], _count: { _all: true } }),
    prismaSystem.document.groupBy({ by: ["cabinetId"], _count: { _all: true } }),
  ]);
  const n = (g: { cabinetId: string | null; _count: { _all: number } }[], id: string) => g.find((x) => x.cabinetId === id)?._count._all ?? 0;
  const noms = new Map(cabinets.map((c) => [c.id, c.raisonSociale || c.nom]));
  return cabinets.filter((c) => !SLUGS_DEMO.has(c.slug)).map((c) => {
    const l = limitesCabinet(c, maintenant);
    const u = users.filter((x) => x.cabinetId === c.id);
    const derniere = u.reduce<number | null>((m, x) => (x.lastLoginAt && (!m || x.lastLoginAt.getTime() > m) ? x.lastLoginAt.getTime() : m), null);
    const mesures: MesuresCabinet = {
      statut: c.statut, offre: offreDePlan(c.plan), essai: l.essai, payant: !!c.abonnementFin && c.abonnementFin > maintenant && offreDePlan(c.plan) !== "GRATUIT",
      utilisateurs: u.length, limiteUtilisateurs: l.utilisateurs, dossiers: n(clients, c.id), limiteDossiers: l.dossiers,
      joursDepuisConnexion: derniere ? Math.floor((maintenant.getTime() - derniere) / JOUR) : null,
      ecritures: n(ecr, c.id), ecritures30: n(ecr30, c.id), ecrituresPrec30: n(ecr60, c.id), bulletins: n(bulletins, c.id), documents: n(documents, c.id),
      joursAvantFinEssai: l.essai && c.trialExpiresAt ? Math.ceil((c.trialExpiresAt.getTime() - maintenant.getTime()) / JOUR) : null,
    };
    return {
      id: c.id, nom: c.raisonSociale || c.nom, pays: c.pays, creeLe: c.createdAt, etape: etapeCabinet(mesures), mesures,
      score: mesures.essai ? scoreEssai(mesures) : null, risque: mesures.essai || c.statut === "CANCELLED" ? null : risqueDepart(mesures),
      opportunite: c.statut === "CANCELLED" ? null : opportunite(mesures), desinscrit: !!c.marketingDesinscritLe, parrain: c.parrainCabinetId ? noms.get(c.parrainCabinetId) ?? null : null,
    };
  });
}

/** Indicateurs commerciaux : conversion, encaissements, départs, sources, délais. */
export async function tableauCommercial(maintenant = new Date()) {
  const il12mois = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 11, 1));
  const [demandes, cabinets, paiements] = await Promise.all([
    prismaSystem.demandeEssai.findMany({ select: { createdAt: true, statut: true, source: true, convertieLe: true, emailConfirmeLe: true, cabinetConvertiId: true } }),
    prismaSystem.cabinet.findMany({ select: { id: true, slug: true, createdAt: true, statut: true, clotureLe: true } }),
    prismaSystem.paiementAbonnement.findMany({ where: { statut: "PAYE" }, select: { cabinetId: true, montant: true, confirmeAt: true, createdAt: true } }),
  ]);
  const reels = cabinets.filter((c) => !SLUGS_DEMO.has(c.slug));
  const ids = new Set(reels.map((c) => c.id));
  const pay = paiements.filter((p) => ids.has(p.cabinetId));
  const premierPaiement = new Map<string, Date>();
  for (const p of pay) { const d = p.confirmeAt ?? p.createdAt; const x = premierPaiement.get(p.cabinetId); if (!x || d < x) premierPaiement.set(p.cabinetId, d); }
  const mois: { mois: string; encaisse: number; nouveaux: number; convertis: number; perdus: number; demandes: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(il12mois.getUTCFullYear(), il12mois.getUTCMonth() + i, 1)), f = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    const dans = (x: Date | null | undefined) => !!x && x >= d && x < f;
    mois.push({
      mois: d.toISOString().slice(0, 7),
      encaisse: pay.filter((p) => dans(p.confirmeAt ?? p.createdAt)).reduce((t, p) => t + p.montant, 0),
      nouveaux: reels.filter((c) => dans(c.createdAt)).length,
      convertis: [...premierPaiement.values()].filter(dans).length,
      perdus: reels.filter((c) => dans(c.clotureLe)).length,
      demandes: demandes.filter((x) => dans(x.createdAt)).length,
    });
  }
  const confirmees = demandes.filter((d) => d.emailConfirmeLe);
  const converties = demandes.filter((d) => d.convertieLe);
  const moy = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null);
  const sources = new Map<string, { demandes: number; converties: number }>();
  for (const d of demandes) { const s = d.source || "direct"; const v = sources.get(s) ?? { demandes: 0, converties: 0 }; v.demandes++; if (d.convertieLe) v.converties++; sources.set(s, v); }
  return {
    mois,
    totaux: {
      demandes: demandes.length, demandesConfirmees: confirmees.length, essaisOuverts: converties.length,
      tauxDemandeVersEssai: confirmees.length ? Math.round((converties.length / confirmees.length) * 100) : null,
      cabinets: reels.length, payants: premierPaiement.size,
      tauxEssaiVersPayant: reels.length ? Math.round((premierPaiement.size / reels.length) * 100) : null,
      perdus: reels.filter((c) => c.statut === "CANCELLED").length,
      delaiDemandeVersEssaiJours: moy(converties.map((d) => (d.convertieLe!.getTime() - d.createdAt.getTime()) / JOUR)),
      delaiEssaiVersPaiementJours: moy(reels.filter((c) => premierPaiement.has(c.id)).map((c) => (premierPaiement.get(c.id)!.getTime() - c.createdAt.getTime()) / JOUR)),
    },
    sources: [...sources.entries()].map(([source, v]) => ({ source, ...v })).sort((a, b) => b.demandes - a.demandes),
  };
}

// ── Destinataires et envois ────────────────────────────────────────────

export type Destinataire = { email: string; prenom: string; cabinet: string; cabinetId: string | null; demandeId: string | null; type: "cabinet" | "prospect" };

/** Administrateur principal d'un cabinet (premier compte ADMIN actif). */
async function contactCabinet(cabinetId: string): Promise<Destinataire | null> {
  const [c, admin] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { id: true, nom: true, raisonSociale: true, email: true, marketingDesinscritLe: true, statut: true } }),
    prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, orderBy: { createdAt: "asc" }, select: { email: true, firstName: true } }),
  ]);
  if (!c || c.marketingDesinscritLe || c.statut === "CANCELLED") return null;
  const email = admin?.email || c.email;
  if (!email) return null;
  return { email, prenom: admin?.firstName ?? "", cabinet: c.raisonSociale || c.nom, cabinetId: c.id, demandeId: null, type: "cabinet" };
}

async function contactProspect(demandeId: string): Promise<Destinataire | null> {
  const d = await prismaSystem.demandeEssai.findUnique({ where: { id: demandeId }, select: { id: true, name: true, email: true, cabinet: true, desinscritLe: true, emailConfirmeLe: true } });
  if (!d || d.desinscritLe || !d.emailConfirmeLe) return null;
  return { email: d.email, prenom: d.name.split(" ")[0] ?? "", cabinet: d.cabinet, cabinetId: null, demandeId: d.id, type: "prospect" };
}

export async function destinataire(cible: { cabinetId?: string; demandeId?: string }) {
  return cible.cabinetId ? contactCabinet(cible.cabinetId) : cible.demandeId ? contactProspect(cible.demandeId) : null;
}

/** Destinataires d'un segment (désinscrits exclus). */
export async function destinatairesSegment(segment: Segment, pays?: string | null): Promise<Destinataire[]> {
  if (segment === "PROSPECTS") {
    const ds = await prismaSystem.demandeEssai.findMany({ where: { emailConfirmeLe: { not: null }, desinscritLe: null, convertieLe: null, statut: { notIn: ["ABANDONNEE", "CONVERTIE"] } }, select: { id: true } });
    return (await Promise.all(ds.map((d) => contactProspect(d.id)))).filter((x): x is Destinataire => !!x);
  }
  const comptes = (await comptesCommerciaux()).filter((c) => c.etape !== "PERDU" && !c.desinscrit && (!pays || c.pays === pays));
  const choisis = comptes.filter((c) => segment === "TOUS" || (segment === "ESSAIS" && c.mesures.essai) || (segment === "GRATUIT" && !c.mesures.essai && c.mesures.offre === "GRATUIT") || (segment === "PAYANTS" && c.mesures.payant));
  return (await Promise.all(choisis.map((c) => contactCabinet(c.id)))).filter((x): x is Destinataire => !!x);
}

/** Envoie un message commercial à un destinataire (variables remplies, lien de désinscription ajouté, trace gardée). */
export async function envoyerMessage(d: Destinataire, objet: string, texte: string, meta: { type: "RELANCE" | "CAMPAGNE" | "SEQUENCE"; envoyePar: string; campagneId?: string }) {
  if (!isEmailSendConfigured()) throw new Error("L'envoi d'e-mails n'est pas configuré (SMTP).");
  const vars = { prenom: d.prenom || "Madame, Monsieur", cabinet: d.cabinet };
  const lien = `${base()}/desinscription?t=${encodeURIComponent(jetonDesinscription(d.type, d.type === "cabinet" ? d.cabinetId! : d.demandeId!))}`;
  const corps = remplirVariables(texte, vars).trim() + piedDesinscription(lien);
  await sendEmail({ to: d.email, subject: remplirVariables(objet, vars), text: corps });
  await prismaSystem.envoiMarketing.create({ data: { type: meta.type, campagneId: meta.campagneId ?? null, cabinetCible: d.cabinetId, demandeId: d.demandeId, destinataire: masquer(d.email), objet: remplirVariables(objet, vars).slice(0, 200), envoyePar: meta.envoyePar } });
}

// ── Rédaction assistée (IA) ─────────────────────────────────────────────

const REGLES = `Tu rédiges pour Cabinet 360, logiciel de gestion pour cabinets d'expertise comptable de la zone OHADA (Sénégal, Côte d'Ivoire…).
Règles impératives : français professionnel, chaleureux et bref ; aucun chiffre, statistique, prix promotionnel ou délai inventé ; aucune affirmation de certification ou de conformité non fournie ; ne nomme aucun concurrent ; pas de promesse juridique ou fiscale ; n'utilise jamais de nom propre : écris {{prenom}} pour le prénom et {{cabinet}} pour le nom du cabinet.`;

export async function redigerRelance(objectif: "RELANCE_ESSAI" | "RETENTION" | "MONTEE_GAMME" | "PROSPECT", contexte: { etape: string; mesures?: Partial<MesuresCabinet>; manques?: string[]; raisons?: string[]; opportunite?: string | null; consigne?: string }, operateurId: string) {
  if (!isLLMConfigured()) throw new Error("Aucun moteur IA configuré.");
  const buts: Record<typeof objectif, string> = {
    RELANCE_ESSAI: "relancer un cabinet en essai pour l'aider à tirer parti du logiciel (proposer une aide concrète liée à ce qui lui manque)",
    RETENTION: "renouer le contact avec un cabinet client dont l'usage baisse, proposer de l'aide, sans culpabiliser",
    MONTEE_GAMME: "proposer l'offre supérieure à un cabinet qui en a l'usage, en restant factuel",
    PROSPECT: "relancer une personne qui a demandé un essai mais ne l'a pas encore ouvert",
  };
  const donnees = { etape: contexte.etape, mesures: contexte.mesures, ce_qui_manque: contexte.manques, signaux: contexte.raisons, opportunite: contexte.opportunite };
  const r = await completer(`${REGLES}\nRéponds en JSON : {"objet": "...", "texte": "..."} (texte de 80 à 160 mots, sans signature finale autre que « L'équipe Cabinet 360 »).`,
    `Objectif : ${buts[objectif]}.\nDonnées d'usage anonymisées : ${JSON.stringify(donnees)}${contexte.consigne ? `\nConsigne de l'opérateur : ${contexte.consigne}` : ""}`,
    { json: true, maxTokens: 800, fonction: "commercial-relance", qualite: "standard", contexte: { cabinetId: null, userId: operateurId } });
  const j = JSON.parse(r) as { objet?: string; texte?: string };
  return { objet: String(j.objet ?? "").slice(0, 200), texte: String(j.texte ?? "") };
}

export async function redigerContenu(format: "ARTICLE" | "LINKEDIN" | "FICHE" | "EMAIL", sujet: string, pays: string | null, operateurId: string) {
  if (!isLLMConfigured()) throw new Error("Aucun moteur IA configuré.");
  const formats = {
    ARTICLE: "un article de blog de 500 à 800 mots avec intertitres en Markdown",
    LINKEDIN: "une publication LinkedIn de 120 à 200 mots, avec 3 hashtags pertinents à la fin",
    FICHE: "une fiche pratique d'une page : contexte, étapes numérotées, points d'attention",
    EMAIL: "une lettre d'information de 150 à 250 mots (objet en première ligne précédé de « Objet : »)",
  };
  const r = await completer(`${REGLES}\nPour les références légales ou fiscales, reste général et ajoute la mention « [à vérifier : texte et article applicables] » au lieu de citer un article ou un taux. Réponds en JSON : {"titre": "...", "texte": "..."}.`,
    `Rédige ${formats[format]} sur le sujet : « ${sujet} »${pays ? `, pour des cabinets du pays ${pays}` : ", pour des cabinets de la zone OHADA"}. Le texte peut présenter, sans exagération, comment un logiciel de cabinet aide sur ce sujet.`,
    { json: true, maxTokens: format === "ARTICLE" ? 2500 : 1200, fonction: "commercial-contenu", qualite: "elevee", contexte: { cabinetId: null, userId: operateurId } });
  const j = JSON.parse(r) as { titre?: string; texte?: string };
  return { titre: String(j.titre ?? sujet).slice(0, 200), texte: String(j.texte ?? "") };
}

// ── Parrainage ─────────────────────────────────────────────────────────

/** À la création d'un cabinet depuis une demande : rattache le parrain si un code valide a été saisi. */
export async function rattacherParrain(filleulId: string, code: string | null | undefined) {
  if (!code) return;
  const parrain = await prismaSystem.cabinet.findFirst({ where: { codeParrainage: code.toUpperCase() }, select: { id: true } });
  if (!parrain || parrain.id === filleulId) return;
  const deja = await prismaSystem.parrainage.findFirst({ where: { filleulId } });
  if (deja) return;
  await prismaSystem.cabinet.update({ where: { id: filleulId }, data: { parrainCabinetId: parrain.id } });
  await prismaSystem.parrainage.create({ data: { parrainId: parrain.id, filleulId } });
}

/** Au premier paiement confirmé du filleul : le parrainage est acquis (récompense à accorder par un opérateur). */
export async function parrainageAcquis(filleulId: string) {
  await prismaSystem.parrainage.updateMany({ where: { filleulId, statut: "EN_ATTENTE" }, data: { statut: "ACQUIS", acquisLe: new Date() } }).catch(() => undefined);
}
