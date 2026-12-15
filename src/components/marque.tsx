import { LogoInstitut } from "./institut";

// Marque du portail : un carré bleu arrondi « C+ » et le nom en minuscules, suivie
// du logo de l'Institut français du Togo, séparé par un filet (« avec l'Institut »).
export function Marque({ inverse = false, compacte = false, institut = true }: { inverse?: boolean; compacte?: boolean; institut?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span
        aria-hidden
        className={`grid size-11 shrink-0 place-items-center rounded-[10px] text-lg font-bold leading-none ${inverse ? "bg-white text-bleu" : "bg-bleu text-white"}`}
      >
        C+
      </span>
      {!compacte && (
        // Sur les très petits écrans, le carré « C+ » et le logo de l'Institut suffisent.
        <span className={`flex flex-col leading-tight ${institut ? "max-[400px]:sr-only" : ""}`}>
          <span className={`text-lg font-bold tracking-tight ${inverse ? "text-white" : "text-encre"}`}>Communautés+</span>
          <span className={`hidden text-[13px] sm:block ${inverse ? "text-white/75" : "text-gris"}`}>Communautés tech de Lomé</span>
        </span>
      )}
      {institut && (
        <>
          <span aria-hidden className={`h-9 w-px ${inverse ? "bg-white/30" : "bg-trait"}`} />
          <LogoInstitut ton={inverse ? "clair" : "sombre"} className="h-8 sm:h-9" />
        </>
      )}
    </span>
  );
}
