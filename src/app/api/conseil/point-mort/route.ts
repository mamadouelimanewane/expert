import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { soldesExercice } from "@/lib/cac/serveur";
import { estVariableParDefaut } from "@/lib/conseil/point-mort";
import { clientDuCabinet, listeClients, nomClient, OBJECT_ID } from "@/lib/financement/serveur";

// GET : chiffre d'affaires et charges de l'exercice, classées variables ou fixes par défaut (à ajuster à l'écran).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url).searchParams;
  const clientId = u.get("clientId") ?? "";
  if (!clientId) return NextResponse.json({ clients: await listeClients(session.cabinetId) });
  if (!OBJECT_ID.test(clientId)) return NextResponse.json({ error: "Client invalide." }, { status: 400 });
  const client = await clientDuCabinet(session.cabinetId, clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const exercice = Number(u.get("exercice")) || new Date().getUTCFullYear() - 1;
  const soldes = await soldesExercice(clientId, exercice);
  const parRacine = new Map<string, number>();
  for (const s of soldes.filter((x) => /^6/.test(x.compte) && !x.compte.startsWith("695") && !x.compte.startsWith("69"))) { const r = s.compte.slice(0, 3); parRacine.set(r, (parRacine.get(r) ?? 0) + s.solde); }
  const ca = -soldes.filter((s) => s.compte.startsWith("70")).reduce((t, s) => t + s.solde, 0);
  return NextResponse.json({ client: nomClient(client), exercice, chiffreAffaires: Math.round(ca), charges: [...parRacine.entries()].filter(([, v]) => Math.abs(v) >= 1).sort().map(([compte, montant]) => ({ compte, libelle: `Comptes ${compte}`, montant: Math.round(montant), variable: estVariableParDefaut(compte) })) });
}
