import { NextRequest, NextResponse } from "next/server";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { prismaSystem } from "@/lib/prisma";

// Manifeste d'application propre à l'espace d'un client : installé sur son
// téléphone, l'icône ouvre directement son portail.
export async function GET(req: NextRequest) {
  const token = portalTokenFromRequest(req);
  const r = await withPortalClient(token, async (owner) => {
    const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: owner.cabinetId }, select: { nom: true } });
    const nom = cabinet?.nom ? `Mon espace — ${cabinet.nom}` : "Mon espace client";
    return NextResponse.json({
      id: `/portal/${token}`,
      name: nom.slice(0, 60),
      short_name: "Mon cabinet",
      description: "Reçus, demandes, documents et honoraires de votre cabinet comptable.",
      start_url: `/portal/${token}`,
      scope: `/portal/${token}`,
      display: "standalone",
      background_color: "#F8FAFC",
      theme_color: "#006B3F",
      lang: "fr",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store" } });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable." }, { status: 404 });
}
