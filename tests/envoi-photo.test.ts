import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { tailleCible } from "@/lib/portail/envoi-photo";

describe("photos de pièces depuis le téléphone", () => {
  it("réduit le grand côté à 2000 px en gardant les proportions", () => {
    expect(tailleCible(4000, 3000)).toEqual({ largeur: 2000, hauteur: 1500 });
    expect(tailleCible(1200, 1600)).toEqual({ largeur: 1200, hauteur: 1600 });
  });
  it("l'application Android peut ouvrir l'appareil photo et le portail utilise la file d'attente", () => {
    expect(readFileSync("android/app/src/main/AndroidManifest.xml", "utf8")).toContain("android.permission.CAMERA");
    expect(readFileSync("src/app/portal/[token]/page.tsx", "utf8")).toContain("viderFile");
  });
});
