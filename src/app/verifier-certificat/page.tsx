"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, ShieldAlert } from "lucide-react";

type R = { valide: boolean; expiree?: boolean; code?: string; titulaire?: string; formation?: string; delivreeLe?: string; expireLe?: string | null; mention?: string | null; heures?: number; cabinet?: string | null; message?: string; error?: string };
const date = (d?: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

export default function VerifierCertificatPage() {
  const [code, setCode] = useState("");
  const [r, setR] = useState<R | null>(null);
  const [occupe, setOccupe] = useState(false);

  async function verifier(c: string) {
    setOccupe(true);
    try { const res = await fetch(`/api/compte/certificat?code=${encodeURIComponent(c.trim())}`); setR(await res.json()); }
    catch { setR({ valide: false, error: "Vérification impossible pour le moment." }); }
    finally { setOccupe(false); }
  }
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("code");
    if (c) { setCode(c); void verifier(c); }
  }, []);

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Vérifier une attestation de formation</h1>
      <p className="text-sm text-muted-foreground">Saisissez le code imprimé sur l&apos;attestation délivrée par l&apos;académie Cabinet 360. L&apos;attestation atteste le suivi d&apos;une formation interne ; elle ne vaut ni diplôme ni certification professionnelle.</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void verifier(code); }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CERT-XXXXXXXX" className="flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm" />
        <button type="submit" disabled={occupe || !code.trim()} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">Vérifier</button>
      </form>
      {r && (r.formation ? (
        <section className={`rounded-xl border p-4 text-sm ${r.valide ? "border-emerald-300" : "border-amber-300"}`}>
          <p className="flex items-center gap-2 font-semibold">{r.valide ? <BadgeCheck className="h-5 w-5 text-emerald-600" /> : <ShieldAlert className="h-5 w-5 text-amber-600" />}{r.valide ? "Attestation authentique et en cours de validité" : "Attestation authentique mais expirée"}</p>
          <dl className="mt-3 grid grid-cols-2 gap-y-1">
            <dt className="text-muted-foreground">Titulaire</dt><dd>{r.titulaire}</dd>
            <dt className="text-muted-foreground">Formation</dt><dd>{r.formation}</dd>
            <dt className="text-muted-foreground">Délivrée le</dt><dd>{date(r.delivreeLe)}</dd>
            {r.expireLe && <><dt className="text-muted-foreground">Expire le</dt><dd>{date(r.expireLe)}</dd></>}
            {r.mention && <><dt className="text-muted-foreground">Mention</dt><dd>{r.mention}</dd></>}
            {r.heures ? <><dt className="text-muted-foreground">Durée</dt><dd>{r.heures} h</dd></> : null}
            {r.cabinet && <><dt className="text-muted-foreground">Cabinet</dt><dd>{r.cabinet}</dd></>}
          </dl>
        </section>
      ) : <p className="rounded-xl border border-rose-300 p-4 text-sm">{r.message || r.error}</p>)}
    </main>
  );
}
