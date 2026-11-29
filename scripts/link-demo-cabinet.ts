import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const cabinet = await prisma.cabinet.findFirst({
    where: { slug: "cabinet-expert-demo" },
  });

  if (!cabinet) {
    throw new Error("Cabinet démo introuvable");
  }

  const cid = cabinet.id;
  console.log("Cabinet démo ID :", cid);

  // 1. Users
  const users = await prisma.user.findMany({ select: { id: true } });
  for (const u of users) {
    await prisma.user.update({ where: { id: u.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${users.length} utilisateurs rattachés.`);

  // 2. Clients
  const clients = await prisma.client.findMany({ select: { id: true } });
  for (const cl of clients) {
    await prisma.client.update({ where: { id: cl.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${clients.length} clients rattachés.`);

  // 3. Missions
  const missions = await prisma.mission.findMany({ select: { id: true } });
  for (const m of missions) {
    await prisma.mission.update({ where: { id: m.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${missions.length} missions rattachées.`);

  // 4. Déclarations fiscales
  const taxDecs = await prisma.taxDeclaration.findMany({ select: { id: true } });
  for (const td of taxDecs) {
    await prisma.taxDeclaration.update({ where: { id: td.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${taxDecs.length} déclarations fiscales rattachées.`);

  // 5. Factures
  const invoices = await prisma.invoice.findMany({ select: { id: true } });
  for (const inv of invoices) {
    await prisma.invoice.update({ where: { id: inv.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${invoices.length} factures rattachées.`);

  // 6. 100 derniers logs d'audit
  const logs = await prisma.auditLog.findMany({ take: 100, select: { id: true }, orderBy: { createdAt: "desc" } });
  for (const l of logs) {
    await prisma.auditLog.update({ where: { id: l.id }, data: { cabinetId: cid } });
  }
  console.log(`✅ ${logs.length} logs d'audit récents rattachés.`);

  console.log("\n🎉 Opération terminée avec succès !");
}

main()
  .catch((e) => {
    console.error("❌ Erreur :", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
