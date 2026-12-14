"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type PropsChamp = ComponentProps<"input"> & {
  etiquette: string;
  aide?: ReactNode;
  erreur?: string;
};

export function Champ({ etiquette, aide, erreur, id, className = "", ...props }: PropsChamp) {
  const auto = useId();
  const cle = id ?? auto;
  const idAide = aide ? `${cle}-aide` : undefined;
  const idErreur = erreur ? `${cle}-erreur` : undefined;
  return (
    <div className={className}>
      <label htmlFor={cle} className="etiquette">
        {etiquette}
        {aide && (
          <span id={idAide} className="aide">
            {aide}
          </span>
        )}
      </label>
      <input
        id={cle}
        className="champ"
        aria-invalid={erreur ? true : undefined}
        aria-describedby={[idAide, idErreur].filter(Boolean).join(" ") || undefined}
        {...props}
      />
      {erreur && (
        <p id={idErreur} className="erreur-champ">
          {erreur}
        </p>
      )}
    </div>
  );
}

export function ChampMotDePasse(props: Omit<PropsChamp, "type">) {
  const [visible, setVisible] = useState(false);
  const auto = useId();
  const id = props.id ?? auto;
  return (
    <div className={`relative ${props.className ?? ""}`}>
      <Champ {...props} id={id} className="" type={visible ? "text" : "password"} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-controls={id}
        aria-pressed={visible}
        className="absolute right-1 top-0 text-sm font-medium text-bleu underline underline-offset-2 hover:decoration-2"
      >
        {visible ? "Masquer" : "Afficher"}
      </button>
    </div>
  );
}

export function BoutonEnvoi({
  children,
  enCours = "Envoi…",
  variante = "primaire",
  className = "",
}: {
  children: ReactNode;
  enCours?: string;
  variante?: "primaire" | "secondaire" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`btn btn-${variante} ${className}`}>
      {pending && <span aria-hidden className="size-3 animate-spin border-2 border-current border-t-transparent" />}
      {pending ? enCours : children}
    </button>
  );
}

export function Alerte({ type, children }: { type: "erreur" | "succes" | "info"; children: ReactNode }) {
  const styles = {
    erreur: "border-rouge-fonce bg-rouge-voile text-rouge-fonce",
    succes: "border-vert bg-vert-voile text-vert",
    info: "border-bleu bg-bleu-voile text-bleu",
  }[type];
  return (
    <div role={type === "erreur" ? "alert" : "status"} className={`apparition border-l-4 px-4 py-3 text-sm font-medium ${styles}`}>
      {children}
    </div>
  );
}
