"use client";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

/** Adresse utilisée par le bouton « Visiter la démonstration sans compte » de la page de connexion. */
const VISITE = "visite@demonstration.cabinet360.sn";

/**
 * Rappelle qu'une session n'est pas un vrai compte. Deux cas : la visite choisie de la démonstration (bandeau
 * discret, avec l'invitation à ouvrir son propre cabinet), ou des identifiants non reconnus (avertissement).
 */
export function BandeauDemonstration() {
  const { data } = useSession();
  const u = data?.user as { authReelle?: boolean; email?: string } | undefined;
  if (!u || u.authReelle !== false) return null;
  const visite = u.email?.toLowerCase() === VISITE;
  if (visite) {
    return (
      <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-950 print:hidden">
        <p className="min-w-0 flex-1">Vous visitez la <b>démonstration</b> : les dossiers sont fictifs et partagés entre les visiteurs.</p>
        <Link href="/abonnement#demande" className="rounded-lg bg-[#006b42] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#005535]">Ouvrir mon cabinet d&apos;essai, 30 jours</Link>
        <button type="button" className="text-xs font-semibold underline" onClick={() => void signOut({ callbackUrl: "/login" })}>Se connecter</button>
      </div>
    );
  }
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 print:hidden">
      <p className="min-w-0 flex-1"><b>Démonstration ouverte à la place de votre compte</b> : l&apos;adresse ou le mot de passe n&apos;ont pas été reconnus. Les données affichées sont fictives.</p>
      <button type="button" className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold" onClick={() => void signOut({ callbackUrl: "/login" })}>Se reconnecter avec mon compte</button>
    </div>
  );
}
