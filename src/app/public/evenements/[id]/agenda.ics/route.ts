import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { reponseIcs } from "@/server/agenda-ics";
import { evenementPublic } from "@/server/publication";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = schemaUuid.safeParse(id).success ? await evenementPublic(getDb(), id) : null;
  if (!e)
    return new Response("Introuvable.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  return reponseIcs(e.titre, [e], "evenement.ics");
}
