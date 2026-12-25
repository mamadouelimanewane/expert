import { describe, expect, it } from "vitest";
import { cloisonnerComptage, cloisonnerSelect } from "@/lib/tenant-agregats";

describe("cloisonnement : agrégats", () => {
  it("ne réécrit pas le _count des agrégats", () => {
    for (const op of ["groupBy", "aggregate", "count"]) expect(cloisonnerComptage(op)).toBe(false);
  });
  it("cloisonne le _count de relations des lectures", () => {
    for (const op of ["findMany", "findFirst", "findUnique"]) expect(cloisonnerComptage(op)).toBe(true);
  });
  it("ne réécrit pas le select d'un count", () => {
    expect(cloisonnerSelect("count")).toBe(false);
    expect(cloisonnerSelect("findMany")).toBe(true);
  });
});
