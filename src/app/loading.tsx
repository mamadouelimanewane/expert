import { LoadingState } from "@/components/ui/LoadingState";

/** Pendant le passage d'un écran à l'autre : un indicateur sobre plutôt qu'une page qui reste figée. */
export default function Chargement() {
  return <div className="p-6"><LoadingState label="Ouverture de l'écran…" skeleton="rows" /></div>;
}
