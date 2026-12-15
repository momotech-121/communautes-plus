import { describe, expect, it } from "vitest";
import { calendrierIcs, replier } from "@/lib/ics";

const ev = {
  id: "7443947a-949e-4471-b61e-88b7e36ff1e9",
  titre: "Atelier ; Next.js, niveau 1",
  description: "Ligne un\nLigne deux \\ fin",
  lieu: "Institut français du Togo, salle 2",
  debut: new Date("2026-12-15T08:00:00Z"),
  fin: new Date("2026-12-15T12:30:00Z"),
  annule: false,
  url: "https://exemple.invalid/public/evenements/7443947a-949e-4471-b61e-88b7e36ff1e9",
  organisateur: "Lomé Web Démo",
  modifieLe: new Date("2026-12-01T10:00:00Z"),
};

describe("export iCalendar", () => {
  it("produit un calendrier valide : CRLF, UTC, échappements", () => {
    const ics = calendrierIcs("Agenda", [ev, { ...ev, id: "autre", annule: true }], "exemple.invalid");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
    const deplie = ics.replace(/\r\n /g, "");
    expect(deplie).toContain("DTSTART:20261215T080000Z");
    expect(deplie).toContain("DTEND:20261215T123000Z");
    expect(deplie).toContain("SUMMARY:Atelier \\; Next.js\\, niveau 1");
    expect(deplie).toContain("Ligne un\\nLigne deux \\\\ fin");
    expect(deplie).toContain("UID:7443947a-949e-4471-b61e-88b7e36ff1e9@exemple.invalid");
    expect(deplie).toContain("STATUS:CANCELLED");
    expect(deplie.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("replie les lignes longues à 75 octets sans couper un caractère accentué", () => {
    const ligne = `DESCRIPTION:${"é".repeat(100)}`;
    const replie = replier(ligne);
    const enc = new TextEncoder();
    for (const morceau of replie.split("\r\n")) expect(enc.encode(morceau).length).toBeLessThanOrEqual(75);
    expect(replie.replace(/\r\n /g, "")).toBe(ligne);
  });
});
