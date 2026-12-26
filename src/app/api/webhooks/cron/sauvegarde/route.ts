import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { tracerTache } from "@/lib/plateforme/taches";
import { lancerSauvegarde, purgerSauvegardes, testerRestauration } from "@/lib/plateforme/sauvegarde-serveur";
import { typeAutomatique } from "@/lib/plateforme/sauvegarde";
import { controleCloisonnement, ouvrirAlerte } from "@/lib/securite/surveillance-plateforme";

// Tâche nocturne (Vercel Cron) : sauvegarde chiffrée, purge des sauvegardes
// expirées, test de restauration (le 2 du mois) et contrôle du cloisonnement.
export const maxDuration = 300;

function autorise(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const recu = Buffer.from(req.headers.get("authorization") ?? "");
  const attendu = Buffer.from(`Bearer ${secret}`);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export async function GET(req: Request) {
  if (!autorise(req)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const debutTache = Date.now();
  const debut = Date.now(), maintenant = new Date();
  const resultat: Record<string, unknown> = { at: maintenant.toISOString() };
  try {
    const s = await lancerSauvegarde(typeAutomatique(maintenant), "planifiée", debut);
    resultat.sauvegarde = s;
    if (s.statut !== "REUSSIE") await ouvrirAlerte({ type: "SAUVEGARDE", gravite: "CRITIQUE", cle: `SAUV:${maintenant.toISOString().slice(0, 10)}`, message: `La sauvegarde de la nuit a échoué : ${"erreur" in s ? s.erreur : "erreur inconnue"}.` });
  } catch (e) {
    resultat.sauvegarde = { erreur: e instanceof Error ? e.message : "erreur" };
    await ouvrirAlerte({ type: "SAUVEGARDE", gravite: "CRITIQUE", cle: `SAUV:${maintenant.toISOString().slice(0, 10)}`, message: `La sauvegarde de la nuit n'a pas pu démarrer : ${e instanceof Error ? e.message : "erreur"}.` });
  }
  try { resultat.purge = await purgerSauvegardes(maintenant); } catch (e) { resultat.purge = { erreur: e instanceof Error ? e.message : "erreur" }; }
  const reste = () => 280_000 - (Date.now() - debut);
  if (maintenant.getUTCDate() === 2 && reste() > 120_000) {
    try {
      const t = await testerRestauration(undefined, Date.now() - (250_000 - reste() + 30_000));
      resultat.test = { ok: t.ok, ecarts: t.ecarts.length };
      if (!t.ok) await ouvrirAlerte({ type: "SAUVEGARDE", gravite: "CRITIQUE", cle: `TEST:${maintenant.toISOString().slice(0, 7)}`, message: `Le test de restauration mensuel a relevé ${t.ecarts.length} écart(s)${t.incomplet ? " ou n'a pas pu finir" : ""}.` });
    } catch (e) { resultat.test = { erreur: e instanceof Error ? e.message : "erreur" }; }
  }
  if (reste() > 90_000) {
    try { resultat.cloisonnement = (await controleCloisonnement(Date.now() - (200_000 - reste() + 30_000))).statut; } catch (e) { resultat.cloisonnement = { erreur: e instanceof Error ? e.message : "erreur" }; }
  }
  await tracerTache("SAUVEGARDE", debutTache, resultat);
  return NextResponse.json(resultat);
}
