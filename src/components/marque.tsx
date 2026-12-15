// Marque du portail : un carré bleu arrondi « C+ » et le nom en minuscules.
// Volontairement distincte des logos officiels du réseau culturel français.
export function Marque({ inverse = false, compacte = false }: { inverse?: boolean; compacte?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span
        aria-hidden
        className={`grid size-11 shrink-0 place-items-center rounded-[10px] text-lg font-bold leading-none ${inverse ? "bg-white text-bleu" : "bg-bleu text-white"}`}
      >
        C+
      </span>
      {!compacte && (
        <span className="flex flex-col leading-tight">
          <span className={`text-lg font-bold tracking-tight ${inverse ? "text-white" : "text-encre"}`}>Communautés+</span>
          <span className={`text-[13px] ${inverse ? "text-white/75" : "text-gris"}`}>Institut français du Togo</span>
        </span>
      )}
    </span>
  );
}
