"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

export type CommandePalette = { href: string; libelle: string; groupe: string; motsCles?: string };

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Palette de commandes : Ctrl+K (ou Cmd+K) puis quelques lettres pour aller n'importe où.
 * Chaque entrée est un vrai lien de l'application, filtré par rôle côté serveur.
 */
export function usePalette() {
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOuverte((o) => !o);
      }
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);
  return { ouverte, ouvrir: () => setOuverte(true), fermer: () => setOuverte(false) };
}

export function Palette({ commandes, ouverte, fermer }: { commandes: CommandePalette[]; ouverte: boolean; fermer: () => void }) {
  const router = useRouter();
  const dialogue = useRef<HTMLDialogElement>(null);
  const [requete, setRequete] = useState("");
  const [index, setIndex] = useState(0);
  const idListe = useId();

  const resultats = useMemo(() => {
    const q = normaliser(requete.trim());
    if (!q) return commandes;
    return commandes.filter((c) => normaliser(`${c.libelle} ${c.groupe} ${c.motsCles ?? ""}`).includes(q));
  }, [commandes, requete]);

  useEffect(() => {
    const d = dialogue.current;
    if (!d) return;
    if (ouverte && !d.open) {
      setRequete("");
      setIndex(0);
      d.showModal();
    } else if (!ouverte && d.open) d.close();
  }, [ouverte]);

  const aller = useCallback(
    (c: CommandePalette | undefined) => {
      if (!c) return;
      fermer();
      router.push(c.href);
    },
    [fermer, router],
  );

  return (
    <dialog
      ref={dialogue}
      onClose={fermer}
      onClick={(e) => e.target === dialogue.current && fermer()}
      aria-label="Aller à une page"
      className="m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] bg-papier p-0 shadow-2xl backdrop:bg-encre/50 backdrop:backdrop-blur-sm open:apparition"
    >
      <div className="border-b-2 border-bleu">
        <input
          autoFocus
          value={requete}
          onChange={(e) => {
            setRequete(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex((i) => Math.min(i + 1, resultats.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              aller(resultats[index]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls={idListe}
          aria-activedescendant={resultats[index] ? `${idListe}-${index}` : undefined}
          placeholder="Aller à… (page, action)"
          className="h-14 w-full bg-transparent px-5 text-lg outline-none"
        />
      </div>
      <ul id={idListe} role="listbox" className="max-h-80 overflow-y-auto py-2">
        {resultats.length === 0 && <li className="px-5 py-4 text-gris">Aucun résultat pour « {requete} ».</li>}
        {resultats.map((c, i) => (
          <li
            key={c.href}
            id={`${idListe}-${i}`}
            role="option"
            aria-selected={i === index}
            onMouseEnter={() => setIndex(i)}
            onClick={() => aller(c)}
            className={`flex cursor-pointer items-center justify-between px-5 py-3 ${
              i === index ? "bg-bleu text-white" : "text-encre"
            }`}
          >
            <span className="font-medium">{c.libelle}</span>
            <span className={`surtitre ${i === index ? "text-white/70" : "text-gris"}`}>{c.groupe}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-trait px-5 py-2 text-xs text-gris">
        <kbd className="font-semibold">↑ ↓</kbd> pour choisir, <kbd className="font-semibold">Entrée</kbd> pour ouvrir,{" "}
        <kbd className="font-semibold">Échap</kbd> pour fermer
      </p>
    </dialog>
  );
}
