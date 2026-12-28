import { Landmark } from "lucide-react";

/** Logo unique de Cabinet 360 : le même sur le site, la connexion, l'application et les pages d'accès. */
export function Logo({ taille = "md", clair = false }: { taille?: "sm" | "md" | "lg"; clair?: boolean }) {
  const t = { sm: { boite: 28, icone: 16, texte: "1rem" }, md: { boite: 36, icone: 20, texte: "1.25rem" }, lg: { boite: 44, icone: 24, texte: "1.6rem" } }[taille];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem" }} aria-label="Cabinet 360">
      <span style={{ display: "grid", placeItems: "center", width: t.boite, height: t.boite, borderRadius: 10, background: clair ? "#ffffff" : "#006b42", color: clair ? "#006b42" : "#ffffff" }} aria-hidden>
        <Landmark size={t.icone} />
      </span>
      <span style={{ fontSize: t.texte, fontWeight: 800, letterSpacing: "-0.02em", color: clair ? "#ffffff" : "#192c25" }}>
        Cabinet<span style={{ color: clair ? "#bfe8d2" : "#006b42" }}>360</span>
      </span>
    </span>
  );
}
