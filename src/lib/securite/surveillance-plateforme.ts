import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { basePrincipale } from "@/lib/plateforme/mongo";

// Surveillance de la plateforme : alertes de sécurité, détections
// automatiques, contrôle du cloisonnement des données, rapports mensuels.

export const SEUILS = { echecsParHeure: 20, echecsParJour: 50, exportsParJour: 3, suppressionsParJour: 50, inactiviteJours: 90 } as const;

export type Gravite = "INFO" | "ATTENTION" | "CRITIQUE";

const operateurs = () => (process.env.PLATEFORME_ADMINS ?? "").split(",").map((e) => e.trim()).filter(Boolean);

/** Ouvre une alerte (une seule ouverte par clé) et prévient les opérateurs par e-mail. */
export async function ouvrirAlerte(a: { type: string; gravite: Gravite; cle: string; message: string; cabinetCible?: string | null }) {
  try {
    const ouverte = await prismaSystem.alerteSecurite.findFirst({ where: { cle: a.cle, traiteeLe: null } });
    if (ouverte) return ouverte.id;
    const cree = await prismaSystem.alerteSecurite.create({ data: { type: a.type, gravite: a.gravite, cle: a.cle, message: a.message, cabinetCible: a.cabinetCible ?? null } });
    if (a.gravite !== "INFO" && isEmailSendConfigured() && operateurs().length) {
      const base = process.env.NEXTAUTH_URL || "https://expert-pi.vercel.app";
      await Promise.all(operateurs().map((to) => sendEmail({ to, subject: `[Cabinet 360] Alerte ${a.gravite === "CRITIQUE" ? "critique" : "sécurité"} : ${a.type.toLowerCase().replace(/_/g, " ")}`, text: `${a.message}\n\nÀ traiter dans le back-office : ${base}/backoffice (onglet Sécurité).` }).catch(() => undefined)));
      await prismaSystem.alerteSecurite.update({ where: { id: cree.id }, data: { notifieeLe: new Date() } });
    }
    return cree.id;
  } catch (e) { console.error("Alerte sécurité :", e); return null; }
}

const jour = (d: Date) => d.toISOString().slice(0, 10);

/** Contrôle en temps réel après un échec de connexion. */
export async function surveillerEchec(cabinetId: string | null, ip: string | null) {
  const depuis = new Date(Date.now() - 3_600_000);
  const where = cabinetId ? { cabinetId, type: { in: ["ECHEC", "VERROU", "2FA_ECHEC"] }, createdAt: { gte: depuis } } : ip ? { ip, type: { in: ["ECHEC", "VERROU"] }, createdAt: { gte: depuis } } : null;
  if (!where) return;
  const n = await prismaSystem.evenementSecurite.count({ where });
  if (n > SEUILS.echecsParHeure) {
    await ouvrirAlerte({ type: "ECHECS_MASSIFS", gravite: "CRITIQUE", cle: `ECHECS:${cabinetId ?? ip}:${jour(new Date())}`, cabinetCible: cabinetId,
      message: `${n} échecs de connexion en une heure ${cabinetId ? "sur les comptes d'un cabinet" : `depuis l'adresse ${ip}`} : possible tentative d'intrusion.` });
  }
}

/** Contrôle en temps réel après un export complet. */
export async function surveillerExport(cabinetId: string | null) {
  if (!cabinetId) return;
  const n = await prismaSystem.evenementSecurite.count({ where: { cabinetId, type: "EXPORT_COMPLET", createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (n >= SEUILS.exportsParJour) {
    await ouvrirAlerte({ type: "EXPORT_MASSIF", gravite: "ATTENTION", cle: `EXPORT:${cabinetId}:${jour(new Date())}`, cabinetCible: cabinetId, message: `${n} exports complets des données d'un cabinet en 24 heures.` });
  }
}

/** Balayage quotidien : échecs, exports, suppressions en série, opérateurs sans double authentification. */
export async function detectionsQuotidiennes(maintenant = new Date()) {
  const depuis = new Date(maintenant.getTime() - 86_400_000);
  let alertes = 0;
  const evts = await prismaSystem.evenementSecurite.findMany({ where: { createdAt: { gte: depuis }, type: { in: ["ECHEC", "VERROU", "2FA_ECHEC", "EXPORT_COMPLET"] } }, select: { type: true, cabinetId: true }, take: 50_000 });
  const echecs = new Map<string, number>(), exports = new Map<string, number>();
  for (const e of evts) {
    if (!e.cabinetId) continue;
    const m = e.type === "EXPORT_COMPLET" ? exports : echecs;
    m.set(e.cabinetId, (m.get(e.cabinetId) ?? 0) + 1);
  }
  for (const [cab, n] of echecs) if (n > SEUILS.echecsParJour && await ouvrirAlerte({ type: "ECHECS_MASSIFS", gravite: "ATTENTION", cle: `ECHECS:${cab}:${jour(maintenant)}`, cabinetCible: cab, message: `${n} échecs de connexion en 24 heures sur un cabinet.` })) alertes++;
  for (const [cab, n] of exports) if (n >= SEUILS.exportsParJour && await ouvrirAlerte({ type: "EXPORT_MASSIF", gravite: "ATTENTION", cle: `EXPORT:${cab}:${jour(maintenant)}`, cabinetCible: cab, message: `${n} exports complets en 24 heures.` })) alertes++;

  const suppressions = await prismaSystem.auditLog.findMany({ where: { createdAt: { gte: depuis }, OR: [{ action: { contains: "DELETE" } }, { action: { contains: "SUPPR" } }] }, select: { userId: true, cabinetId: true }, take: 50_000 });
  const parUtilisateur = new Map<string, { n: number; cabinetId: string | null }>();
  for (const s of suppressions) {
    if (!s.userId) continue;
    const v = parUtilisateur.get(s.userId) ?? { n: 0, cabinetId: s.cabinetId ?? null };
    v.n++;
    parUtilisateur.set(s.userId, v);
  }
  for (const [userId, v] of parUtilisateur) if (v.n >= SEUILS.suppressionsParJour && await ouvrirAlerte({ type: "SUPPRESSIONS_SERIE", gravite: "ATTENTION", cle: `SUPPR:${userId}:${jour(maintenant)}`, cabinetCible: v.cabinetId, message: `${v.n} suppressions en 24 heures par un même utilisateur : vérifiez qu'il s'agit d'un nettoyage voulu.` })) alertes++;

  const ops = operateurs().map((e) => e.toLowerCase());
  if (ops.length) {
    const sans2fa = await prismaSystem.user.findMany({ where: { email: { in: ops }, isActive: true, totpActif: false }, select: { email: true } });
    for (const u of sans2fa) if (await ouvrirAlerte({ type: "OPERATEUR_SANS_2FA", gravite: "CRITIQUE", cle: `OP2FA:${u.email}`, message: `Le compte opérateur ${u.email} n'a pas activé la double authentification : il donne accès à tous les cabinets.` })) alertes++;
  }
  return { alertes };
}

/**
 * Contrôle du cloisonnement au niveau des données : chaque document d'un
 * modèle de cabinet doit porter un cabinet existant, et un document lié à
 * un dossier (clientId) doit appartenir au même cabinet que ce dossier.
 */
export async function controleCloisonnement(debutMs = Date.now()) {
  const p = await basePrincipale();
  if (!p) throw new Error("Base non configurée.");
  const db = p.db;
  const cabinets = new Set((await db.collection("Cabinet").find({}, { projection: { _id: 1 } }).toArray()).map((c) => String(c._id)));
  const anomalies: { modele: string; type: string; nombre: number }[] = [];
  const nonVerifies: string[] = [];
  // Champ cabinetId facultatif : ces documents sont aujourd'hui lisibles, mais deviendront invisibles (ou orphelins)
  // une fois le cloisonnement strict activé. Ils sont listés pour être rattachés AVANT la bascule.
  const aRattacher: { modele: string; nombre: number }[] = [];
  const modeles = Prisma.dmmf.datamodel.models.filter((m) => m.fields.some((f) => f.name === "cabinetId"));
  const clients = modeles.find((m) => m.name === "Client")?.dbName ?? "Client";
  for (const m of modeles) {
    if (Date.now() - debutMs > 200_000) { nonVerifies.push(m.name); continue; }
    const col = db.collection(m.dbName ?? m.name);
    const champCabinet = m.fields.find((f) => f.name === "cabinetId")!;
    try {
      if (champCabinet.isRequired) {
        const sans = await col.countDocuments({ $or: [{ cabinetId: null }, { cabinetId: { $exists: false } }] }, { maxTimeMS: 15_000 });
        if (sans) anomalies.push({ modele: m.name, type: "sans cabinet", nombre: sans });
      } else {
        const sans = await col.countDocuments({ $or: [{ cabinetId: null }, { cabinetId: { $exists: false } }] }, { maxTimeMS: 15_000 });
        if (sans) aRattacher.push({ modele: m.name, nombre: sans });
      }
      const distincts = await col.distinct("cabinetId", {}, { maxTimeMS: 15_000 });
      const orphelins = distincts.filter((v) => v && !cabinets.has(String(v)));
      if (orphelins.length) {
        const n = await col.countDocuments({ cabinetId: { $in: orphelins } }, { maxTimeMS: 15_000 });
        anomalies.push({ modele: m.name, type: "cabinet inexistant", nombre: n });
      }
      if (m.name !== "Client" && m.fields.some((f) => f.name === "clientId" && f.type === "String")) {
        const [r] = await col.aggregate([
          { $match: { clientId: { $type: "objectId" } } },
          { $lookup: { from: clients, localField: "clientId", foreignField: "_id", as: "c", pipeline: [{ $project: { cabinetId: 1 } }] } },
          { $unwind: "$c" },
          { $match: { $expr: { $ne: ["$c.cabinetId", "$cabinetId"] } } },
          { $count: "n" },
        ], { maxTimeMS: 20_000 }).toArray();
        if (r?.n) anomalies.push({ modele: m.name, type: "lié au dossier d'un autre cabinet", nombre: r.n });
      }
    } catch { nonVerifies.push(m.name); }
  }
  const statut = anomalies.length ? "ANOMALIE" : nonVerifies.length ? "ECHEC" : "OK";
  const resume = anomalies.length
    ? `${anomalies.reduce((t, a) => t + a.nombre, 0)} document(s) mal rattaché(s) dans ${new Set(anomalies.map((a) => a.modele)).size} modèle(s).`
    : `${modeles.length - nonVerifies.length} modèles vérifiés, aucun document mal rattaché${nonVerifies.length ? ` (${nonVerifies.length} non vérifiés : délai)` : ""}.`;
  const avantBascule = aRattacher.length ? ` Avant la bascule : ${aRattacher.reduce((t, a) => t + a.nombre, 0)} document(s) sans cabinet dans ${aRattacher.length} modèle(s) à rattacher ou supprimer.` : " Prêt pour la bascule : aucun document sans cabinet.";
  await prismaSystem.controlePlateforme.create({ data: { type: "CLOISONNEMENT", statut, resume: resume + avantBascule, details: { anomalies, nonVerifies, aRattacher } as Prisma.InputJsonValue } });
  if (anomalies.length) await ouvrirAlerte({ type: "CLOISONNEMENT", gravite: "CRITIQUE", cle: `CLOIS:${jour(new Date())}`, message: `Contrôle du cloisonnement : ${resume} Détail dans l'onglet Sécurité.` });
  return { statut, resume, anomalies, nonVerifies, aRattacher };
}

/** Comptes actifs sans connexion depuis 90 jours (revue des accès). */
export async function comptesInactifs(maintenant = new Date()) {
  const limite = new Date(maintenant.getTime() - SEUILS.inactiviteJours * 86_400_000);
  return prismaSystem.user.findMany({
    where: { isActive: true, role: { not: "CLIENT" }, OR: [{ lastLoginAt: { lt: limite } }, { lastLoginAt: null, createdAt: { lt: limite } }] },
    select: { id: true, firstName: true, lastName: true, email: true, role: true, lastLoginAt: true, createdAt: true, cabinetId: true },
    orderBy: { lastLoginAt: "asc" }, take: 300,
  });
}

/** Rapport de sécurité du mois écoulé, déposé dans les notifications des administrateurs de chaque cabinet. */
export async function rapportsMensuels(maintenant = new Date()) {
  const debut = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 1, 1));
  const fin = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1));
  const mois = debut.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  const cabinets = await prismaSystem.cabinet.findMany({ where: { statut: { not: "CANCELLED" } }, select: { id: true } });
  let envoyes = 0;
  for (const c of cabinets) {
    const [evts, users, acces] = await Promise.all([
      prismaSystem.evenementSecurite.groupBy({ by: ["type"], where: { cabinetId: c.id, createdAt: { gte: debut, lt: fin } }, _count: { _all: true } }),
      prismaSystem.user.findMany({ where: { cabinetId: c.id, isActive: true, role: { not: "CLIENT" } }, select: { id: true, role: true, totpActif: true } }),
      prismaSystem.accesSupport.count({ where: { cabinetId: c.id, debut: { gte: debut, lt: fin } } }),
    ]);
    const n = (t: string) => evts.find((e) => e.type === t)?._count._all ?? 0;
    const avec2fa = users.filter((u) => u.totpActif).length;
    const texte = `Mois de ${mois} : ${n("CONNEXION")} connexions, ${n("ECHEC") + n("2FA_ECHEC")} échecs, ${n("VERROU")} verrouillages, ${n("EXPORT_COMPLET")} export(s) complet(s), ${acces} accès du support accordé(s). Double authentification : ${avec2fa}/${users.length} comptes.${avec2fa < users.length ? " Pensez à la faire activer par tous." : ""}`;
    const admins = users.filter((u) => u.role === "ADMIN");
    if (!admins.length) continue;
    await prismaSystem.notification.createMany({ data: admins.map((a) => ({ cabinetId: c.id, userId: a.id, type: (avec2fa < users.length ? "WARNING" : "INFO") as "WARNING" | "INFO", title: `Rapport de sécurité — ${mois}`, message: texte, lien: "/settings/journal-connexions" })) }).then(() => { envoyes++; }).catch(() => undefined);
  }
  return { envoyes };
}
