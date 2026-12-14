// Marque du portail : un bloc rouge carré et le nom en capitales serrées.
// Volontairement distincte des logos officiels du réseau culturel français.
export function Marque({ inverse = false, compacte = false }: { inverse?: boolean; compacte?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center bg-rouge text-lg font-black leading-none text-white"
        style={{ fontStretch: "75%" }}
      >
        C+
      </span>
      {!compacte && (
        <span className="flex flex-col leading-tight">
          <span className={`titre-affiche text-xl ${inverse ? "text-white" : "text-encre"}`}>Communautés+</span>
          <span className={`text-xs font-medium ${inverse ? "text-white/75" : "text-gris"}`}>Institut français du Togo</span>
        </span>
      )}
    </span>
  );
}
