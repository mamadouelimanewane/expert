import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import {
  CODES_MAX, CONSENTEMENT, DUREE_CODE_MS, ESSAIS_MAX, MENTION_LEGALE, OBJETS,
  codeCorrect, construirePreuve, etatEffectif, hacherCode, masquerEmail, nomConcorde, nouveauCode, type Preuve,
} from "@/lib/signature/regles";
import { empreinteActuelle, envoyerCode, ipDe } from "@/lib/signature/serveur";

// Page publique du signataire : lecture de la demande, envoi du code,
// signature ou refus. Aucune session : le jeton de 64 caractères identifie la
// demande, et le code envoyé par e-mail vérifie que c'est bien le destinataire.

type Ctx = { params: Promise<{ token: string }> };

async function trouver(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return prismaSystem.demandeSignature.findUnique({ where: { token } });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { token } = await params;
  const d = await trouver(token);
  if (!d) return NextResponse.json({ error: "Lien de signature invalide." }, { status: 404 });
  if (!d.ouverteAt && d.statut === "ENVOYEE") await prismaSystem.demandeSignature.update({ where: { id: d.id }, data: { ouverteAt: new Date() } });
  const cabinet = d.cabinetId ? await prismaSystem.cabinet.findUnique({ where: { id: d.cabinetId }, select: { nom: true, raisonSociale: true } }) : null;
  const preuve = d.preuve as Preuve | null;
  return NextResponse.json({
    titre: d.titre,
    objet: OBJETS[d.objet as keyof typeof OBJETS] ?? d.objet,
    cabinet: cabinet?.raisonSociale || cabinet?.nom || "Cabinet",
    signataire: d.signataireNom,
    email: masquerEmail(d.signataireEmail),
    etat: etatEffectif(d),
    texte: d.texte,
    avecFichier: !!d.documentId,
    empreinte: d.empreinteDocument,
    expireAt: d.expireAt,
    signeeAt: d.signeeAt,
    consentement: CONSENTEMENT,
    mention: MENTION_LEGALE,
    sceau: preuve?.sceau ?? null,
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const d = await trouver(token);
  if (!d) return NextResponse.json({ error: "Lien de signature invalide." }, { status: 404 });
  const etat = etatEffectif(d);
  if (etat !== "ENVOYEE") {
    const messages: Record<string, string> = { SIGNEE: "Ce document est déjà signé.", REFUSEE: "Vous avez refusé ce document.", ANNULEE: "Le cabinet a annulé cette demande.", EXPIREE: "Ce lien a expiré : demandez-en un nouveau au cabinet." };
    return NextResponse.json({ error: messages[etat] ?? "Demande close." }, { status: 409 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = body?.action;

  if (action === "code") {
    if (d.codesEnvoyes >= CODES_MAX) return NextResponse.json({ error: "Trop de codes demandés. Contactez le cabinet pour un nouveau lien." }, { status: 429 });
    if (d.codeExpireAt && d.codeExpireAt.getTime() - DUREE_CODE_MS + 60_000 > Date.now()) {
      return NextResponse.json({ error: "Un code vient d'être envoyé. Attendez une minute avant d'en demander un autre." }, { status: 429 });
    }
    const code = nouveauCode();
    await prismaSystem.demandeSignature.update({
      where: { id: d.id },
      data: { codeHash: hacherCode(code, d.token), codeExpireAt: new Date(Date.now() + DUREE_CODE_MS), codeEssais: 0, codesEnvoyes: { increment: 1 } },
    });
    try {
      await envoyerCode({ email: d.signataireEmail, nom: d.signataireNom, titre: d.titre, code });
    } catch {
      return NextResponse.json({ error: "Le code n'a pas pu être envoyé. Réessayez dans quelques minutes." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, email: masquerEmail(d.signataireEmail) });
  }

  if (action === "refuser") {
    const motif = String(body?.motif ?? "").trim().slice(0, 1000);
    if (!motif) return NextResponse.json({ error: "Indiquez le motif du refus." }, { status: 400 });
    await prismaSystem.demandeSignature.update({ where: { id: d.id }, data: { statut: "REFUSEE", motifRefus: motif, codeHash: null, ip: ipDe(req) } });
    return NextResponse.json({ ok: true });
  }

  if (action === "signer") {
    const nomSaisi = String(body?.nom ?? "").trim().slice(0, 120);
    const code = String(body?.code ?? "");
    if (body?.consentement !== true) return NextResponse.json({ error: "Cochez la case d'accord pour signer." }, { status: 400 });
    if (!nomConcorde(nomSaisi, d.signataireNom)) return NextResponse.json({ error: `Saisissez votre nom tel qu'il figure sur la demande : ${d.signataireNom}.` }, { status: 400 });
    if (!d.codeHash || !d.codeExpireAt || d.codeExpireAt.getTime() < Date.now()) return NextResponse.json({ error: "Demandez d'abord un code (le précédent a expiré)." }, { status: 400 });
    if (d.codeEssais >= ESSAIS_MAX) return NextResponse.json({ error: "Trop d'essais. Demandez un nouveau code." }, { status: 429 });
    if (!codeCorrect(code, d.codeHash, d.token)) {
      await prismaSystem.demandeSignature.update({ where: { id: d.id }, data: { codeEssais: { increment: 1 } } });
      return NextResponse.json({ error: `Code incorrect. Il vous reste ${Math.max(0, ESSAIS_MAX - d.codeEssais - 1)} essai(s).` }, { status: 400 });
    }
    // Le document n'a-t-il pas changé depuis l'envoi ?
    const actuelle = await empreinteActuelle(d);
    if (actuelle !== d.empreinteDocument) {
      return NextResponse.json({ error: "Le document a été modifié depuis l'envoi : signature impossible. Le cabinet doit vous envoyer une nouvelle demande." }, { status: 409 });
    }
    const maintenant = new Date();
    const preuve = construirePreuve({
      titre: d.titre, empreinteDocument: d.empreinteDocument, nomAttendu: d.signataireNom, nomSaisi, email: d.signataireEmail,
      horodatage: maintenant, ip: ipDe(req), navigateur: req.headers.get("user-agent") ?? "inconnu", consentement: CONSENTEMENT,
    });
    const r = await prismaSystem.demandeSignature.updateMany({
      where: { id: d.id, statut: "ENVOYEE" },
      data: { statut: "SIGNEE", signeeAt: maintenant, nomSaisi, ip: preuve.ip, userAgent: preuve.navigateur, preuve: preuve as object, codeHash: null },
    });
    if (r.count !== 1) return NextResponse.json({ error: "Ce document vient d'être signé ou annulé." }, { status: 409 });
    if (d.cabinetId) {
      await prismaSystem.auditLog.create({ data: { cabinetId: d.cabinetId, action: "SIGNATURE_ELECTRONIQUE", entity: "DOCUMENT", entityId: d.documentId ?? d.id, details: `« ${d.titre} » signé par ${nomSaisi} (${d.signataireEmail}), code e-mail vérifié, sceau ${preuve.sceau.slice(0, 16)}…`, ipAddress: preuve.ip } }).catch(() => null);
    }
    return NextResponse.json({ ok: true, sceau: preuve.sceau, signeeAt: maintenant });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
