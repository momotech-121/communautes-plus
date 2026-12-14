import type { Role, StatutUtilisateur } from "@/lib/constantes";

export function Pastilles({ role, statut, temporaire }: { role: Role; statut: StatutUtilisateur; temporaire?: boolean }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <span className={`pastille ${role === "admin" ? "bg-bleu text-white" : "bg-bleu-voile text-bleu"}`}>
        {role === "admin" ? "Admin" : "Responsable"}
      </span>
      {statut === "desactive" && <span className="pastille bg-rouge-voile text-rouge-fonce">Désactivé</span>}
      {temporaire && statut === "actif" && <span className="pastille bg-ocre-voile text-ocre">Mot de passe temporaire</span>}
    </span>
  );
}
