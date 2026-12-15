"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

// Cartes OpenStreetMap avec Leaflet, chargé à la demande côté navigateur. Le fond de carte
// vient des serveurs d'OpenStreetMap (autorisés dans la CSP) ; l'attribution reste visible.
// Les contenus des bulles sont construits en DOM (textContent), jamais en HTML brut.

export type PointCarte = {
  cle: string;
  latitude: number;
  longitude: number;
  titre: string;
  detail?: string;
  lien?: string;
};

const TUILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>';
export const CENTRE_LOME: [number, number] = [6.172, 1.215];

type L = typeof Leaflet;

async function chargerLeaflet(): Promise<L> {
  const m = await import("leaflet");
  return (m as unknown as { default?: L }).default ?? m;
}

function nouvelleCarte(L: L, el: HTMLElement, molette: boolean) {
  const carte = L.map(el, {
    scrollWheelZoom: molette,
    zoomControl: true,
  }).setView(CENTRE_LOME, 12);
  L.tileLayer(TUILES, { maxZoom: 18, attribution: ATTRIBUTION }).addTo(carte);
  carte.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  return carte;
}

const icone = (L: L) =>
  L.divIcon({
    className: "repere",
    html: "<span></span>",
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -22],
  });

function bulle(p: PointCarte) {
  const div = document.createElement("div");
  const titre = document.createElement(p.lien ? "a" : "strong");
  titre.textContent = p.titre;
  titre.className = "font-bold text-bleu";
  if (p.lien && titre instanceof HTMLAnchorElement) titre.href = p.lien;
  div.append(titre);
  if (p.detail) {
    const d = document.createElement("p");
    d.textContent = p.detail;
    d.className = "text-gris";
    div.append(d);
  }
  return div;
}

/** Carte de plusieurs points, cadrée pour les montrer tous. */
export function CarteCommunautes({ points, libelle }: { points: PointCarte[]; libelle: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const signature = JSON.stringify(points);

  useEffect(() => {
    let carte: Leaflet.Map | undefined;
    let fini = false;
    const pts = JSON.parse(signature) as PointCarte[];
    chargerLeaflet().then((L) => {
      if (fini || !ref.current) return;
      carte = nouvelleCarte(L, ref.current, false);
      for (const p of pts) {
        L.marker([p.latitude, p.longitude], {
          icon: icone(L),
          title: p.titre,
          alt: p.titre,
          keyboard: true,
        })
          .bindPopup(bulle(p), { maxWidth: 220, autoPanPadding: [12, 12] })
          .addTo(carte);
      }
      if (pts.length > 1) carte.fitBounds(L.latLngBounds(pts.map((p) => [p.latitude, p.longitude])), { padding: [40, 40], maxZoom: 14 });
      else if (pts.length === 1) carte.setView([pts[0]!.latitude, pts[0]!.longitude], 14);
    });
    return () => {
      fini = true;
      carte?.remove();
    };
  }, [signature]);

  return <div ref={ref} role="region" aria-label={libelle} className="relative z-0 h-96 w-full border border-trait bg-fond" />;
}

/** Choix d'une position : un clic sur la carte (ou la saisie des coordonnées) place le repère. */
export function ChoixPosition({
  initiale,
  onChange,
}: {
  initiale: { latitude: number; longitude: number } | null;
  onChange: (p: { latitude: number; longitude: number } | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const outils = useRef<{
    L: L;
    carte: Leaflet.Map;
    repere?: Leaflet.Marker;
  } | null>(null);
  const [position, setPosition] = useState(initiale);
  const rappel = useRef(onChange);
  useEffect(() => {
    rappel.current = onChange;
  });

  // Création de la carte, une seule fois.
  useEffect(() => {
    let fini = false;
    chargerLeaflet().then((L) => {
      if (fini || !ref.current) return;
      const carte = nouvelleCarte(L, ref.current, true);
      outils.current = { L, carte };
      if (initiale) carte.setView([initiale.latitude, initiale.longitude], 15);
      carte.on("click", (e: Leaflet.LeafletMouseEvent) => {
        const p = {
          latitude: Math.round(e.latlng.lat * 1e4) / 1e4,
          longitude: Math.round(e.latlng.lng * 1e4) / 1e4,
        };
        setPosition(p);
        rappel.current(p);
      });
      // Repère initial.
      setPosition((p) => (p ? { ...p } : p));
    });
    return () => {
      fini = true;
      outils.current?.carte.remove();
      outils.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Le repère suit la position.
  useEffect(() => {
    const o = outils.current;
    if (!o) return;
    if (!position) {
      o.repere?.remove();
      o.repere = undefined;
      return;
    }
    if (o.repere) o.repere.setLatLng([position.latitude, position.longitude]);
    else {
      o.repere = o.L.marker([position.latitude, position.longitude], {
        icon: icone(o.L),
        draggable: true,
        keyboard: false,
      }).addTo(o.carte);
      o.repere.on("dragend", () => {
        const ll = o.repere!.getLatLng();
        const p = {
          latitude: Math.round(ll.lat * 1e4) / 1e4,
          longitude: Math.round(ll.lng * 1e4) / 1e4,
        };
        setPosition(p);
        rappel.current(p);
      });
    }
  }, [position]);

  const saisir = (cle: "latitude" | "longitude", v: string) => {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || v.trim() === "") return;
    const p = {
      latitude: position?.latitude ?? CENTRE_LOME[0],
      longitude: position?.longitude ?? CENTRE_LOME[1],
      [cle]: n,
    };
    setPosition(p);
    rappel.current(p);
    outils.current?.carte.panTo([p.latitude, p.longitude]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} role="region" aria-label="Carte : cliquer pour placer la communauté" className="relative z-0 h-80 w-full border border-trait bg-fond" />
      <div className="flex flex-wrap gap-4">
        {(["latitude", "longitude"] as const).map((cle) => (
          <label key={cle} className="text-sm">
            <span className="etiquette">{cle === "latitude" ? "Latitude" : "Longitude"}</span>
            <input
              key={`${cle}-${position?.[cle] ?? "vide"}`}
              type="text"
              inputMode="decimal"
              defaultValue={position?.[cle] ?? ""}
              onBlur={(e) => saisir(cle, e.target.value)}
              className="champ w-36 font-mono"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
