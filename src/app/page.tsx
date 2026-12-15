import { redirect } from "next/navigation";
import { acteurCourant } from "@/server/session";

export default async function Accueil() {
  redirect((await acteurCourant()) ? "/tableau-de-bord" : "/public");
}
