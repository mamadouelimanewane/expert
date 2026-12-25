import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { CreditsIAEpuises, IADesactivee } from "@/lib/ia/compteur";
import { intituleCompte } from "@/lib/compta/plan";
import { controlesRevision } from "@/lib/compta/revision";

export const maxDuration = 60;

// Assistant du dossier : questions en français, réponses tirées des écritures validées de l'exercice.
const schema = z.object({ clientId: zId, exercice: z.number().int(), question: z.string().trim().min(3).max(600) });
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")}`;

export async function POST(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, question } = p.data;
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, firstName: true, lastName: true, sector: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [lignes, ecritures, tiers] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { id: true, ecritureId: true, compte: true, debit: true, credit: true, date: true, tiersId: true, lettrage: true, libelle: true }, take: 150000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 60000 }),
    prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true } }),
  ]);
  if (!lignes.length) return NextResponse.json({ error: "Aucune écriture validée sur cet exercice : rien à analyser." }, { status: 400 });
  // Contexte compact : soldes par compte à 3 chiffres, résultat et chiffre d'affaires par mois, tiers, anomalies, plus grosses écritures sans pièce.
  const parCompte = new Map<string, number>(), parMois = new Map<string, { ca: number; charges: number; produits: number }>(), parTiers = new Map<string, number>();
  for (const l of lignes) {
    const c = l.compte.slice(0, 3); parCompte.set(c, (parCompte.get(c) ?? 0) + l.debit - l.credit);
    const m = l.date.toISOString().slice(0, 7); const x = parMois.get(m) ?? { ca: 0, charges: 0, produits: 0 };
    if (/^70[1-7]/.test(l.compte)) x.ca += l.credit - l.debit; if (l.compte[0] === "6") x.charges += l.debit - l.credit; if (l.compte[0] === "7") x.produits += l.credit - l.debit; parMois.set(m, x);
    if (l.tiersId && !l.lettrage) parTiers.set(l.tiersId, (parTiers.get(l.tiersId) ?? 0) + l.debit - l.credit);
  }
  const sansPiece = ecritures.filter((e) => !e.piece && e.origine !== "A_NOUVEAUX").map((e) => ({ e, m: lignes.filter((l) => l.ecritureId === e.id).reduce((s, l) => s + l.debit, 0) })).sort((a, b) => b.m - a.m).slice(0, 15);
  const anomalies = controlesRevision({ lignes, ecritures, brouillons: 0, moisClos: [], moisEcoules: [], maintenant: new Date() });
  const contexte = [
    `Dossier : ${client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim()}${client.sector ? ` (secteur : ${client.sector})` : ""}, exercice ${exercice}, montants en FCFA, ${ecritures.length} écritures validées.`,
    "Soldes par compte (débiteur positif) :", ...[...parCompte.entries()].sort(([a], [b]) => a.localeCompare(b)).filter(([, v]) => Math.abs(v) >= 1).map(([c, v]) => `${c} ${intituleCompte(c)} : ${fcfa(v)}`),
    "Par mois (chiffre d'affaires / produits / charges / résultat) :", ...[...parMois.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([m, x]) => `${m} : ${fcfa(x.ca)} / ${fcfa(x.produits)} / ${fcfa(x.charges)} / ${fcfa(x.produits - x.charges)}`),
    "Soldes de tiers non lettrés (débiteur = nous doit) :", ...[...parTiers.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 20).map(([t, v]) => `${tiers.find((x) => x.id === t)?.nom ?? t} : ${fcfa(v)}`),
    "Plus grosses écritures sans référence de pièce :", ...sansPiece.map(({ e, m }) => `${e.journal}${e.numero ?? ""} du ${e.date.toISOString().slice(0, 10)} « ${e.libelle} » : ${fcfa(m)}`),
    "Anomalies détectées par les contrôles :", ...anomalies.map((a) => `[${a.gravite}] ${a.titre} — ${a.detail}`),
  ].join("\n");
  const systeme = "Tu es l'assistant d'un expert-comptable en zone OHADA (SYSCOHADA révisé). Tu réponds en français, brièvement et précisément, uniquement à partir des données du dossier fournies. Cite les comptes, mois et montants qui fondent ta réponse. Si les données ne permettent pas de répondre, dis-le et indique quelle vérification faire. N'invente aucun chiffre, aucune écriture, aucune règle fiscale.";
  try {
    const reponse = await completer(systeme, `${contexte}\n\nQuestion de l'expert : ${question}`, { maxTokens: 900, fonction: "assistant-comptable", masquer: tiers.map((t) => t.nom).filter((n) => n.length > 2) });
    return NextResponse.json({ reponse });
  } catch (e) {
    if (e instanceof CreditsIAEpuises || e instanceof IADesactivee) return NextResponse.json({ error: e.message }, { status: 402 });
    return NextResponse.json({ error: "L'assistant n'a pas pu répondre pour le moment." }, { status: 502 });
  }
}
