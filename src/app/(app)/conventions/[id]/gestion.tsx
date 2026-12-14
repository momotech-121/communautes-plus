"use client";

import { useActionState, useState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte } from "@/components/formulaire";
import { tailleLisible, TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import { actionArchiverConvention, actionDeposerConvention, actionStatutConvention } from "../actions";

export function Transition({ id, vers, reference }: { id: string; vers: "active" | "resiliee"; reference: string }) {
  return vers === "active" ? (
    <ActionConfirmee
      libelle="Activer"
      question={`Activer ${reference} ? Elle comptera dans les conventions actives et ses alertes d'échéance démarreront.`}
      confirmer="Activer"
      variante="primaire"
      action={() => actionStatutConvention(id, "active")}
    />
  ) : (
    <ActionConfirmee
      libelle="Résilier"
      question={`Résilier ${reference} ? C'est définitif : un renouvellement passera par une nouvelle convention.`}
      confirmer="Résilier"
      variante="danger"
      action={() => actionStatutConvention(id, "resiliee")}
    />
  );
}

export function Archivage({ id, archivee }: { id: string; archivee: boolean }) {
  return archivee ? (
    <ActionConfirmee libelle="Restaurer" variante="primaire" action={() => actionArchiverConvention(id, false)} />
  ) : (
    <ActionConfirmee
      libelle="Archiver"
      question="Archiver la convention ? Elle sort de la liste courante et des alertes, son fichier et son historique sont conservés."
      confirmer="Archiver"
      variante="discret"
      action={() => actionArchiverConvention(id, true)}
    />
  );
}

export function DepotConvention({ id, remplacement }: { id: string; remplacement: boolean }) {
  const [etat, action, enCours] = useActionState(actionDeposerConvention.bind(null, id), null);
  const [choisi, setChoisi] = useState<{ nom: string; taille: number } | null>(null);
  const tropLourd = Boolean(choisi && choisi.taille > TAILLE_MAX_FICHIER);

  return (
    <form action={action} className="flex flex-col gap-3" onSubmit={() => setChoisi(null)}>
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed p-5 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6] ${
          choisi ? "border-bleu bg-bleu-voile" : "border-trait hover:border-bleu"
        }`}
      >
        <input
          type="file"
          name="fichier"
          required
          accept=".pdf,.docx"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setChoisi(f ? { nom: f.name, taille: f.size } : null);
          }}
        />
        <span className="font-semibold text-bleu">{choisi ? `${choisi.nom} · ${tailleLisible(choisi.taille)}` : remplacement ? "Remplacer le fichier" : "Joindre le fichier signé"}</span>
        <span className="text-xs text-gris">PDF ou Word · 4 Mo au maximum{remplacement ? " · l'ancienne version sera supprimée" : ""}</span>
      </label>
      {tropLourd && <Alerte type="erreur">Ce fichier dépasse 4 Mo.</Alerte>}
      {choisi && !tropLourd && (
        <button type="submit" disabled={enCours} aria-busy={enCours} className="btn btn-secondaire self-start">
          {enCours ? "Envoi…" : remplacement ? "Remplacer" : "Enregistrer le fichier"}
        </button>
      )}
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      {etat?.ok && !choisi && <Alerte type="succes">{etat.message}</Alerte>}
    </form>
  );
}
