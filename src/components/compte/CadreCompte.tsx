import type { ReactNode } from "react";

// Cadre commun des pages de compte publiques (même allure que la connexion).
export function CadreCompte({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "linear-gradient(135deg, #006B3F 0%, #009639 100%)", padding: "1rem" }}>
      <div style={{ background: "white", borderRadius: "20px", padding: "2.25rem", boxShadow: "0 24px 64px rgba(0,0,0,0.3)", width: "100%", maxWidth: "440px", color: "#0f172a" }}>
        <p style={{ fontSize: "1.6rem", fontWeight: 700, color: "#006B3F", textAlign: "center", marginBottom: "0.25rem" }}>CABINET<span style={{ color: "#F29400" }}>360</span></p>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 600, textAlign: "center", marginBottom: "1.5rem" }}>{titre}</h1>
        {children}
      </div>
    </div>
  );
}

export const champ = { width: "100%", padding: "0.85rem", border: "1px solid #cbd5e1", borderRadius: "10px", fontSize: "1rem", boxSizing: "border-box" as const };
export const bouton = { width: "100%", padding: "0.9rem", minHeight: "48px", fontSize: "1rem", background: "#006B3F", color: "white", border: "none", borderRadius: "10px", fontWeight: 600, cursor: "pointer" };
