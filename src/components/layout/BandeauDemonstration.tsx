"use client";
import { useSession, signOut } from "next-auth/react";

/** Rappelle qu'une session n'est pas un vrai compte : en phase de test, des identifiants non reconnus ouvrent la démonstration. */
export function BandeauDemonstration() {
  const { data } = useSession();
  const u = data?.user as { authReelle?: boolean; email?: string } | undefined;
  if (!u || u.authReelle !== false) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 border-b border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900 print:hidden">
      <p><b>Session de démonstration.</b> Ce n&apos;est pas un vrai compte : l&apos;adresse ou le mot de passe saisis n&apos;ont pas été reconnus (ou vous avez choisi la démonstration). Les données affichées sont celles du cabinet de démonstration.</p>
      <button type="button" className="underline font-semibold" onClick={() => void signOut({ callbackUrl: "/login" })}>Se reconnecter avec mon compte</button>
    </div>
  );
}
