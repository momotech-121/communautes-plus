// Format iCalendar (RFC 5545), écrit à la main : quelques règles suffisent.
// Lignes en CRLF, texte échappé, lignes repliées à 75 octets, dates en UTC.

export type EvenementIcs = {
  id: string;
  titre: string;
  description: string;
  lieu: string | null;
  debut: Date;
  fin: Date;
  annule: boolean;
  url: string;
  organisateur: string;
  modifieLe: Date;
};

const echapper = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const dateIcs = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** Replie une ligne à 75 octets UTF-8 sans couper un caractère. */
export function replier(ligne: string): string {
  const enc = new TextEncoder();
  const morceaux: string[] = [];
  let courant = "";
  let octets = 0;
  for (const car of ligne) {
    const n = enc.encode(car).length;
    const limite = morceaux.length === 0 ? 75 : 74; // la suite commence par une espace
    if (octets + n > limite) {
      morceaux.push(courant);
      courant = "";
      octets = 0;
    }
    courant += car;
    octets += n;
  }
  morceaux.push(courant);
  return morceaux.join("\r\n ");
}

export function calendrierIcs(nom: string, evenements: EvenementIcs[], domaine: string): string {
  const lignes = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Communautes+//Institut francais du Togo//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${echapper(nom)}`,
    "X-WR-TIMEZONE:Africa/Lome",
  ];
  for (const e of evenements) {
    lignes.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@${domaine}`,
      `DTSTAMP:${dateIcs(e.modifieLe)}`,
      `LAST-MODIFIED:${dateIcs(e.modifieLe)}`,
      `DTSTART:${dateIcs(e.debut)}`,
      `DTEND:${dateIcs(e.fin)}`,
      `SUMMARY:${echapper(e.titre)}`,
      `DESCRIPTION:${echapper([e.description, `Organisé par ${e.organisateur}.`, e.url].filter(Boolean).join("\n\n"))}`,
      ...(e.lieu ? [`LOCATION:${echapper(e.lieu)}`] : []),
      `URL:${e.url}`,
      `STATUS:${e.annule ? "CANCELLED" : "CONFIRMED"}`,
      "END:VEVENT",
    );
  }
  lignes.push("END:VCALENDAR");
  return lignes.map(replier).join("\r\n") + "\r\n";
}
