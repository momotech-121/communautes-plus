import QRCode from "qrcode";

// QR code dessiné côté serveur en SVG pur : un seul chemin, aucune image externe,
// aucun script. Le contenu encodé est une adresse construite par le serveur.
export function CodeQr({ texte, titre, className }: { texte: string; titre: string; className?: string }) {
  const { modules } = QRCode.create(texte, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const marge = 4;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules.data[y * n + x]) d += `M${x + marge} ${y + marge}h1v1h-1z`;
    }
  }
  const taille = n + marge * 2;
  return (
    <svg viewBox={`0 0 ${taille} ${taille}`} role="img" aria-label={titre} className={className} shapeRendering="crispEdges">
      <rect width={taille} height={taille} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
