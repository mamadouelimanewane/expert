import Link from "next/link";
import { Building2, FileSearch, FolderLock, Landmark, ListChecks, Receipt, ShieldCheck } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";

// Accompagnement au financement : de la recherche du guichet à la décision, et la préparation aux investisseurs.

const OUTILS = [
  { href: "/financement/guichets", icone: FileSearch, titre: "Où déposer ce dossier ?", texte: "Les guichets adaptés au besoin du client : lignes de crédit dédiées, garanties, fonds propres, affacturage, accompagnement — sourcés et datés." },
  { href: "/financement/demandes", icone: ListChecks, titre: "Suivi des demandes", texte: "Chaque demande déposée, de la préparation à la décision, avec relances et historique ; la levée de fonds y est suivie aussi." },
  { href: "/conseil/credits", icone: Landmark, titre: "Dossiers de crédit", texte: "Capacité de remboursement, tableau d'amortissement, pièces, lettre de demande — et désormais le rapport de solvabilité du BIC." },
  { href: "/financement/affacturage", icone: Receipt, titre: "Affacturage", texte: "Les factures clients qu'un affactureur accepterait, le suivi des contrats et des cessions, les écritures proposées." },
  { href: "/financement/investisseurs", icone: FolderLock, titre: "Préparation aux investisseurs", texte: "Diagnostic « prêt pour un investisseur » (BRVM, fonds), salle de données partagée par lien nominatif et journalisé." },
  { href: "/fiscalite/code-investissements", icone: Building2, titre: "Code des investissements (Sénégal)", texte: "Éligibilité d'un projet à l'agrément et pièces de la demande." },
  { href: "/fiscalite/visa-etats-financiers", icone: ShieldCheck, titre: "Visa des états financiers (Côte d'Ivoire)", texte: "Des comptes visés rassurent la banque : programme de contrôles et attestation." },
];

export default function FinancementPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Accompagnement au financement" description="Trouver le bon guichet, monter un dossier solide, suivre les réponses et préparer l'entreprise à accueillir un investisseur. Les dispositifs cités sont sourcés et datés ; l'accord reste la décision du financeur." />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {OUTILS.map(({ href, icone: Icone, titre, texte }) => (
          <Link key={href} href={href} className="apix-card flex flex-col gap-2 p-5 transition hover:border-primary">
            <Icone className="h-6 w-6 text-primary" />
            <span className="font-semibold">{titre}</span>
            <span className="text-sm text-muted-foreground">{texte}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
