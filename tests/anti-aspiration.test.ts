import { describe, expect, it } from "vitest";
import { CHEMIN_PIEGE, estNavigationEcran, estRouteMachine, plafondsEcrans, refuserRobot, typeDeRobot } from "@/lib/securite/anti-aspiration";

const h = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

describe("anti-aspiration", () => {
  it("reconnaît les robots", () => {
    expect(typeDeRobot(CHROME)).toBeNull();
    expect(typeDeRobot("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0")).toBe("ASPIRATEUR");
    expect(typeDeRobot("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toBe("IA");
    expect(typeDeRobot("Mozilla/5.0 (compatible; ClaudeBot/1.0)")).toBe("IA");
    expect(typeDeRobot("HTTrack 3.0")).toBe("ASPIRATEUR");
    expect(typeDeRobot("curl/8.4.0")).toBe("ASPIRATEUR");
    expect(typeDeRobot("Mozilla/5.0 (compatible; AhrefsBot/7.0)")).toBe("ANALYSE");
    expect(typeDeRobot("")).toBe("AUCUN_UA");
    expect(typeDeRobot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBeNull();
  });
  it("laisse passer les appels machine authentifiés autrement", () => {
    expect(estRouteMachine("/api/v1/dossiers")).toBe(true);
    expect(estRouteMachine("/api/mcp")).toBe(true);
    expect(estRouteMachine("/api/webhooks/cron/quotidien")).toBe(true);
    expect(refuserRobot("/api/v1/factures", "curl/8.4.0")).toBeNull();
    expect(refuserRobot("/api/health", "")).toBeNull();
  });
  it("refuse les robots sur les écrans, pas les moteurs de recherche sur la vitrine", () => {
    expect(refuserRobot("/bi", "python-requests/2.31")).toBe("robot_aspirateur");
    expect(refuserRobot("/clients", "")).toBe("robot_aucun_ua");
    expect(refuserRobot("/tarifs", "Mozilla/5.0 (compatible; Googlebot/2.1)")).toBeNull();
    expect(refuserRobot("/tarifs", "GPTBot/1.2")).toBe("robot_ia");
    expect(refuserRobot("/", "")).toBeNull();
    expect(refuserRobot("/bi", CHROME)).toBeNull();
  });
  it("ne compte que les vraies ouvertures d'écran", () => {
    expect(estNavigationEcran("/bi", h({ "sec-fetch-dest": "document" }))).toBe(true);
    expect(estNavigationEcran("/bi", h({ rsc: "1" }))).toBe(true);
    expect(estNavigationEcran("/bi", h({ rsc: "1", "next-router-prefetch": "1" }))).toBe(false);
    expect(estNavigationEcran("/api/clients", h({ "sec-fetch-dest": "document" }))).toBe(false);
    expect(estNavigationEcran("/logo.png", h({ accept: "text/html" }))).toBe(false);
    expect(estNavigationEcran("/bi", h({ "sec-fetch-dest": "image" }))).toBe(false);
  });
  it("plafonne plus bas en démonstration", () => {
    expect(plafondsEcrans(true).minute.limite).toBeLessThan(plafondsEcrans(false).minute.limite);
    expect(CHEMIN_PIEGE.startsWith("/api/")).toBe(true);
  });
});
