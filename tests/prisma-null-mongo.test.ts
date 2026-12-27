import { describe, expect, it } from "vitest";
import { normaliserNullWhere, normaliserNullArgs, type ModeleDmmf } from "@/lib/prisma-null-mongo";

const modeles = new Map<string, ModeleDmmf>([
  ["Jeton", { name: "Jeton", fields: [
    { name: "id", kind: "scalar", type: "String", isRequired: true, isList: false },
    { name: "utiliseAt", kind: "scalar", type: "DateTime", isRequired: false, isList: false },
    { name: "userId", kind: "scalar", type: "String", isRequired: true, isList: false },
    { name: "user", kind: "object", type: "User", isRequired: true, isList: false },
  ] }],
  ["User", { name: "User", fields: [
    { name: "id", kind: "scalar", type: "String", isRequired: true, isList: false },
    { name: "revoqueLe", kind: "scalar", type: "DateTime", isRequired: false, isList: false },
    { name: "jetons", kind: "object", type: "Jeton", isRequired: false, isList: true },
  ] }],
]);

describe("filtres null sur MongoDB", () => {
  it("réécrit champ: null en null OU absent", () => {
    expect(normaliserNullWhere("Jeton", { id: "a", utiliseAt: null }, modeles)).toEqual({ id: "a", AND: [{ OR: [{ utiliseAt: null }, { utiliseAt: { isSet: false } }] }] });
  });
  it("traite equals: null et conserve un AND existant", () => {
    expect(normaliserNullWhere("Jeton", { AND: [{ id: "a" }], utiliseAt: { equals: null } }, modeles)).toEqual({ AND: [{ id: "a" }, { OR: [{ utiliseAt: null }, { utiliseAt: { isSet: false } }] }] });
  });
  it("laisse not: null, les champs obligatoires et les where sans null", () => {
    const w = { utiliseAt: { not: null }, userId: "x" };
    expect(normaliserNullWhere("Jeton", w, modeles)).toBe(w);
  });
  it("descend dans OR/NOT et les relations", () => {
    expect(normaliserNullWhere("User", { OR: [{ revoqueLe: null }], jetons: { some: { utiliseAt: null } } }, modeles)).toEqual({
      OR: [{ AND: [{ OR: [{ revoqueLe: null }, { revoqueLe: { isSet: false } }] }] }],
      jetons: { some: { AND: [{ OR: [{ utiliseAt: null }, { utiliseAt: { isSet: false } }] }] } },
    });
  });
  it("ne touche pas des arguments sans where", () => {
    const a = { data: { utiliseAt: null } };
    expect(normaliserNullArgs("Jeton", a, modeles)).toBe(a);
  });
});
