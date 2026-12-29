"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Archive, BarChart3, CalendarClock, ClipboardCheck, FileSignature, FileText, Inbox, MessageCircleQuestion, Phone, Receipt, Scale, ShieldCheck, UserPlus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";
import type { ElementPoint } from "@/lib/secretariat/point-du-matin";

type Point = { date: string; total: number; urgents: ElementPoint[]; parRubrique: { rubrique: string; libelle: string; elements: ElementPoint[] }[] };

const ECRANS = [
  { href: "/secretariat/courrier", titre: "Courrier", desc: "Registre entrant et sortant, lecture par l'IA", Icone: Inbox },
  { href: "/secretariat/appels", titre: "Appels et messages", desc: "Prise de message, rappels, réponse WhatsApp", Icone: Phone },
  { href: "/secretariat/rendez-vous", titre: "Rendez-vous", desc: "Prise de rendez-vous en ligne, comptes rendus", Icone: CalendarClock },
  { href: "/secretariat/modeles", titre: "Modèles de courriers", desc: "Attestations, demandes de délai, relances", Icone: FileSignature },
  { href: "/secretariat/accueil", titre: "Accueil des nouveaux clients", desc: "Parcours d'entrée en relation, étape par étape", Icone: UserPlus },
  { href: "/secretariat/depots", titre: "Registre des dépôts", desc: "Déclarations à déposer et accusés", Icone: ClipboardCheck },
  { href: "/secretariat/forfaits", titre: "Forfaits d'honoraires", desc: "Facturation périodique en brouillon", Icone: Receipt },
  { href: "/secretariat/questions", titre: "Questions des clients", desc: "Réponses préparées avec le dossier", Icone: MessageCircleQuestion },
  { href: "/secretariat/charge", titre: "Tableau de charge", desc: "Qui est débordé, qui peut reprendre", Icone: BarChart3 },
  { href: "/missions/rentabilite-dossiers", titre: "Rentabilité par client", desc: "Temps passés face aux honoraires", Icone: Scale },
  { href: "/secretariat/controle", titre: "Préparation d'un contrôle fiscal", desc: "Déclarations, preuves de dépôt, pièces", Icone: ShieldCheck },
  { href: "/secretariat/archivage", titre: "Archivage", desc: "Durées de conservation des documents", Icone: Archive },
];

const ton = (u: number) => (u === 2 ? "rouge" : u === 1 ? "ambre" : "gris") as "rouge" | "ambre" | "gris";

export default function SecretariatPage() {
  const [p, setP] = useState<Point | null>(null);
  useEffect(() => { appel<Point>("/api/secretariat/point").then(setP).catch((e) => toast.error(e.message)); }, []);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Le point du matin" description="Tout ce qui attend aujourd'hui : courrier, appels, rendez-vous, dépôts, pièces, impayés et questions de clients, du plus urgent au moins urgent. Chaque ligne mène à l'écran où la traiter." />
      {!p ? <LoadingState label="Préparation du point du matin…" /> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 space-y-4">
            {p.urgents.length > 0 && (
              <div className="apix-card border-red-200 p-4 dark:border-red-900">
                <h2 className="mb-3 flex items-center gap-2 font-semibold text-red-700 dark:text-red-300"><AlertTriangle className="h-4 w-4" /> À traiter en priorité ({p.urgents.length})</h2>
                <ul className="space-y-2">{p.urgents.slice(0, 12).map((e, i) => <Ligne key={i} e={e} />)}</ul>
              </div>
            )}
            {p.parRubrique.length === 0 && <Vide>Rien en attente aujourd&apos;hui.</Vide>}
            {p.parRubrique.map((g) => (
              <div key={g.rubrique} className="apix-card p-4">
                <h2 className="mb-3 flex items-center justify-between font-semibold">{g.libelle}<Pastille>{g.elements.length}</Pastille></h2>
                <ul className="space-y-2">{g.elements.slice(0, 8).map((e, i) => <Ligne key={i} e={e} />)}</ul>
                {g.elements.length > 8 && <Link href={g.elements[0].lien} className="mt-2 inline-block text-sm text-primary hover:underline">Voir les {g.elements.length} éléments</Link>}
              </div>
            ))}
          </section>
          <aside className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Écrans du secrétariat</p>
            {ECRANS.map(({ href, titre, desc, Icone }) => (
              <Link key={href} href={href} className="apix-card flex items-start gap-3 p-3 transition hover:border-primary/50">
                <Icone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span><span className="block text-sm font-medium">{titre}</span><span className="block text-xs text-muted-foreground">{desc}</span></span>
              </Link>
            ))}
            <p className="pt-2 text-xs text-muted-foreground"><FileText className="mr-1 inline h-3 w-3" />Point établi le {dateFr(p.date)}.</p>
          </aside>
        </div>
      )}
    </div>
  );
}

function Ligne({ e }: { e: ElementPoint }) {
  return (
    <li>
      <Link href={e.lien} className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/50">
        <span className="min-w-0"><span className="block font-medium">{e.titre}</span><span className="block truncate text-xs text-muted-foreground">{e.detail}</span></span>
        <Pastille ton={ton(e.urgence)}>{e.urgence === 2 ? "Urgent" : e.urgence === 1 ? "Aujourd'hui" : "À suivre"}</Pastille>
      </Link>
    </li>
  );
}
