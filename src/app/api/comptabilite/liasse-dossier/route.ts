import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { obtenirBalance } from "@/lib/ohada/balance-source";
import { genererEtatsFinanciers } from "@/lib/ohada/syscohada-engine";
import { genererTFT } from "@/lib/ohada/tft-engine";
import { concordance, donneesLiasseDepuisEtats, resultatDeBalance } from "@/lib/ohada/liasse-dossier";

export const maxDuration = 60;

const mois = (d: Date) => d.toISOString().slice(0, 7);
const LIBELLE_SOURCE: Record<string, string> = { BALANCE_IMPORTEE: "Balance importée", JOURNAL_COMPTABLE: "Écritures validées du journal comptable", JOURNAL: "Écritures simplifiées déversées" };

// GET : états financiers, flux de trésorerie, données de liasse et contrôles de concordance d'un dossier, tirés de sa balance.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, firstName: true, lastName: true, ninea: true, nif: true, rccm: true, country: true, address: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [bN, bN1] = await Promise.all([bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1)]);
  const [n, n1] = await Promise.all([obtenirBalance(clientId, mois(bN.fin)), obtenirBalance(clientId, mois(bN1.fin))]);
  if (!n.balance.length) return NextResponse.json({ error: `Aucune écriture validée ni balance importée pour l'exercice ${exercice} : la liasse ne peut pas être produite.` }, { status: 404 });
  const etats = genererEtatsFinanciers(n.balance, n1.balance);
  const raisonSociale = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Dossier";
  const liasse = donneesLiasseDepuisEtats(etats, { raisonSociale, nif: client.ninea || client.nif || "", exercice, pays: client.country });
  const ctrl = concordance(etats, liasse, resultatDeBalance(n.balance));
  let tft = null;
  if (etats.controleEquilibre.equilibre && n1.balance.length) {
    tft = genererTFT(etats);
    ctrl.push({ regle: "Flux de trésorerie : trésorerie calculée = trésorerie du bilan", ok: tft.equilibre, detail: `Écart ${Math.round(tft.ecartControle).toLocaleString("fr-FR")}.` });
  } else ctrl.push({ regle: "Flux de trésorerie", ok: false, detail: n1.balance.length ? "Bilan déséquilibré : flux non calculés." : `Pas de balance ${exercice - 1} : le tableau des flux exige l'exercice précédent.` });
  return NextResponse.json({
    identification: { raisonSociale, nif: client.ninea || client.nif || "", rccm: client.rccm || "", pays: client.country, adresse: client.address || "", exercice, debut: bN.debut.toISOString().slice(0, 10), fin: bN.fin.toISOString().slice(0, 10), source: LIBELLE_SOURCE[n.source.type] ?? n.source.type },
    etats: { actif: etats.actif, passif: etats.passif, resultat: etats.resultat },
    tft,
    liasse,
    concordance: ctrl,
    anomalies: etats.anomalies,
    balance: n.balance.map((b) => ({ numero: b.numero, intitule: b.intitule, debit: b.debit, credit: b.credit })).sort((a, b) => a.numero.localeCompare(b.numero)),
    comparatif: n1.balance.length > 0,
  });
}
