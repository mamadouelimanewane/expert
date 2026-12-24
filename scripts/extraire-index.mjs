// Extrait les index déclarés dans prisma/schema.prisma (@@index, @@unique, @unique) vers
// src/lib/base/index-schema.json. Avec MongoDB, Prisma ne crée ces index que par « prisma db push » :
// l'écran opérateur /api/admin/index-base les crée en production à partir de ce fichier.
import { readFileSync, writeFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const sortie = [];
for (const bloc of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
  const [, modele, corps] = bloc;
  const collection = (corps.match(/@@map\("([^"]+)"\)/) ?? [])[1] ?? modele;
  const nomBase = {};
  for (const ligne of corps.split("\n")) {
    const m = ligne.match(/^\s+(\w+)\s+\S+/);
    if (!m || m[1].startsWith("@@")) continue;
    const map = (ligne.match(/@map\("([^"]+)"\)/) ?? [])[1];
    nomBase[m[1]] = map ?? m[1];
    if (/\s@unique\b/.test(ligne)) sortie.push({ collection, champs: [map ?? m[1]], unique: true });
  }
  for (const idx of corps.matchAll(/@@(index|unique)\(\[([^\]]+)\]/g)) {
    sortie.push({ collection, champs: idx[2].split(",").map((c) => nomBase[c.trim()] ?? c.trim()), unique: idx[1] === "unique" });
  }
}
writeFileSync("src/lib/base/index-schema.json", JSON.stringify(sortie, null, 1) + "\n");
console.log(`${sortie.length} index extraits.`);
