import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Deux rôles ici, rien de plus :
// 1. poser une CSP stricte avec un nonce neuf à chaque requête ;
// 2. renvoyer vers la connexion quand il n'y a visiblement aucune session (contrôle « optimiste »).
// La vraie vérification (session en base, rôle, portée) est faite par chaque page et action.

const PAGES_PUBLIQUES = ["/connexion", "/demande-acces", "/presence", "/public"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const estPublique = PAGES_PUBLIQUES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!estPublique && pathname !== "/" && !getSessionCookie(request, { cookiePrefix: "cplus" })) {
    const url = new URL("/connexion", request.url);
    url.searchParams.set("suite", pathname + search);
    return NextResponse.redirect(url);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  // Les attributs style (hauteurs de la frise, animations) imposent 'unsafe-inline' pour les styles ;
  // les scripts, eux, restent limités au nonce.
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://tile.openstreetmap.org",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const entetes = new Headers(request.headers);
  entetes.set("x-nonce", nonce);
  entetes.set("Content-Security-Policy", csp);
  const reponse = NextResponse.next({ request: { headers: entetes } });
  reponse.headers.set("Content-Security-Policy", csp);
  return reponse;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
