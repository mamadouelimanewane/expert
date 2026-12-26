"use client";

import { useState } from "react";

export default function DesinscriptionPage() {
  const [etat, setEtat] = useState<"attente" | "ok" | "erreur">("attente");
  const [msg, setMsg] = useState("");
  const confirmer = async () => {
    const t = new URLSearchParams(window.location.search).get("t") ?? "";
    const r = await fetch("/api/desinscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t }) });
    const j = await r.json().catch(() => ({}));
    setEtat(r.ok ? "ok" : "erreur");
    setMsg(r.ok ? "" : j.error ?? "Erreur.");
  };
  return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-center">
      <h1 className="text-2xl font-bold">Messages d&apos;information de Cabinet 360</h1>
      {etat === "attente" && <>
        <p className="text-slate-600">Vous ne recevrez plus nos messages d&apos;information et de conseils. Les messages liés à votre compte (sécurité, facturation, invitations) continueront d&apos;être envoyés.</p>
        <button className="rounded bg-slate-900 px-4 py-2 text-white" onClick={() => void confirmer()}>Confirmer la désinscription</button>
      </>}
      {etat === "ok" && <p className="text-emerald-700">C&apos;est fait : vous êtes désinscrit.</p>}
      {etat === "erreur" && <p className="text-red-700">{msg}</p>}
    </main>
  );
}
