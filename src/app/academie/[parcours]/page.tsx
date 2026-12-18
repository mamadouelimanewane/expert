import { notFound } from "next/navigation";
import { PARCOURS, parcoursParId, quizPublic } from "@/lib/academie/contenu";
import { ParcoursAcademie } from "@/components/academie/ParcoursAcademie";

// Les bonnes réponses du quiz restent sur le serveur : la page ne reçoit que les questions.
export default async function ParcoursPage({ params }: { params: Promise<{ parcours: string }> }) {
  const { parcours } = await params;
  const p = parcoursParId(parcours);
  if (!p) notFound();
  const suivant = PARCOURS.find((x) => x.numero === p.numero + 1);
  return <ParcoursAcademie parcours={{ id: p.id, numero: p.numero, titre: p.titre, couleur: p.couleur, pourQui: p.pourQui, resume: p.resume, lecons: p.lecons }} quiz={quizPublic(p)} suivant={suivant ? { id: suivant.id, titre: suivant.titre } : null} />;
}
