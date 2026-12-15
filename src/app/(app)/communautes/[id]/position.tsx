"use client";

import { useState, useTransition } from "react";
import { ChoixPosition } from "@/components/carte";
import { Alerte } from "@/components/formulaire";
import type { EtatAction } from "@/server/action";
import { actionPositionnerCommunaute } from "../position-actions";

type Position = { latitude: number; longitude: number };

export function PositionCommunaute({ communauteId, initiale }: { communauteId: string; initiale: Position | null }) {
  const [choisie, setChoisie] = useState<Position | null>(initiale);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const [version, setVersion] = useState(0);
  const modifiee = JSON.stringify(choisie) !== JSON.stringify(initiale);

  const envoyer = (p: Position | null) =>
    demarrer(async () => {
      const r = await actionPositionnerCommunaute(communauteId, p);
      setEtat(r);
      if (r?.ok && !p) {
        setChoisie(null);
        setVersion((v) => v + 1);
      }
    });

  return (
    <section aria-labelledby="titre-position" className="carte flex flex-col gap-4 p-6">
      <div>
        <h2 id="titre-position" className="surtitre text-gris">
          Position sur la carte
        </h2>
        <p className="mt-1 text-sm text-gris">
          Cliquez sur la carte pour placer la communauté, à l&apos;échelle du quartier : jamais une adresse personnelle. La position apparaît sur la carte
          publique si la communauté est publiée.
        </p>
      </div>
      <ChoixPosition
        key={version}
        initiale={choisie}
        onChange={(p) => {
          setChoisie(p);
          setEtat(null);
        }}
      />
      {etat && (
        <Alerte type={etat.ok ? "succes" : "erreur"}>{etat.ok ? etat.message : (etat.champs?.latitude ?? etat.champs?.longitude ?? etat.message)}</Alerte>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-primaire" disabled={!choisie || !modifiee || enCours} aria-busy={enCours} onClick={() => envoyer(choisie)}>
          {enCours ? "Enregistrement…" : "Enregistrer la position"}
        </button>
        {initiale && (
          <button type="button" className="btn btn-secondaire" disabled={enCours} onClick={() => envoyer(null)}>
            Retirer de la carte
          </button>
        )}
      </div>
    </section>
  );
}
