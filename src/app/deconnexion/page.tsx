"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/marque/Logo";

/** Page de déconnexion (remplace la page anglaise par défaut de NextAuth). */
export default function Deconnexion() {
  const [occupe, setOccupe] = useState(false);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-6">
      <div className="w-full max-w-sm rounded-2xl border border-[#e3e8e5] bg-[#FFFFFF] p-8 text-center shadow-sm">
        <div className="flex justify-center"><Logo taille="md" /></div>
        <h1 className="mt-6 text-xl font-extrabold text-[#0f1e17]">Se déconnecter ?</h1>
        <p className="mt-2 text-sm text-slate-600">Votre session sera fermée sur cet appareil.</p>
        <button
          type="button"
          disabled={occupe}
          onClick={() => { setOccupe(true); signOut({ callbackUrl: "/login" }); }}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b5e3c] px-4 py-3 text-sm font-bold text-[#FFFFFF] disabled:opacity-60"
        >
          <LogOut size={16} /> {occupe ? "Déconnexion…" : "Se déconnecter"}
        </button>
        <Link href="/bi" className="mt-3 inline-block text-sm font-semibold text-[#0b5e3c]">Annuler et revenir à mon espace</Link>
      </div>
    </main>
  );
}
