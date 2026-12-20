"use client";

import { useState } from "react";
import { Download, Mail } from "lucide-react";

export function SubscriptionRequest({ contactEmail, initialOffer }: { contactEmail: string | null; initialOffer?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cabinet, setCabinet] = useState("");
  const [plan, setPlan] = useState(initialOffer || "À définir");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = [
      "Demande d’abonnement Cabinet 360",
      "Nom : " + name, "E-mail : " + email, "Cabinet : " + cabinet,
      "Offre souhaitée : " + plan, "Précisions : " + (message || "Aucune"),
    ].join("\n");
    if (contactEmail) {
      window.location.href = "mailto:" + contactEmail + "?subject=" + encodeURIComponent("Demande d’abonnement Cabinet 360") + "&body=" + encodeURIComponent(body);
      setNotice("Votre logiciel de messagerie va s’ouvrir. Envoyez le message depuis celui-ci.");
    } else {
      const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "demande-abonnement-cabinet360.txt";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("La demande a été téléchargée. Elle n’a pas été envoyée.");
    }
  }
  const field = "mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:outline-2 focus:outline-emerald-700";
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Votre nom<input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className={field} /></label>
        <label className="text-sm font-semibold">E-mail professionnel<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={field} /></label>
      </div>
      <label className="block text-sm font-semibold">Nom du cabinet<input required maxLength={160} autoComplete="organization" value={cabinet} onChange={e => setCabinet(e.target.value)} className={field} /></label>
      <label className="block text-sm font-semibold">Offre souhaitée
        <select value={plan} onChange={e => setPlan(e.target.value)} className={field}>
          {["À définir", "Accès cabinet", "Essentiel", "Pro", "Complet · Agents IA", "Sur devis"].map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">Besoins particuliers <span className="font-normal text-stone-500">(facultatif)</span>
        <textarea maxLength={1500} rows={3} value={message} onChange={e => setMessage(e.target.value)} className={field} />
      </label>
      {!contactEmail && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Le contact commercial n’est pas encore configuré. Vous pouvez télécharger votre demande pour la transmettre à votre interlocuteur.</p>}
      <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#006b42] px-5 py-3 text-sm font-bold text-white hover:bg-[#005535]">
        {contactEmail ? <Mail size={17} /> : <Download size={17} />} {contactEmail ? "Préparer l’envoi par e-mail" : "Télécharger ma demande"}
      </button>
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    </form>
  );
}
