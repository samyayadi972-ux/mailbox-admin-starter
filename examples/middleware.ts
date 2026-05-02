/**
 * Exemple de middleware pour cacher l'admin du domaine public.
 *
 * Comportement :
 * - Sur le domaine public (ex. www.tonsite.com) : 404 silencieux sur /admin/*
 *   SAUF la route webhook /api/admin/mail/inbound qui est protégée par
 *   signature Svix (donc safe à exposer)
 * - Sur les autres domaines (ex. preview.tonsite.com, ou ton URL Vercel)
 *   l'admin est accessible normalement
 *
 * À placer à la racine du projet : middleware.ts
 */
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_DOMAIN_HOSTS = new Set([
  "tonsite.com",
  "www.tonsite.com",
]);

const PUBLIC_API_ALLOWLIST = ["/api/admin/mail/inbound"];

export function middleware(req: NextRequest) {
  const url = new URL(req.url);
  if (!url.pathname.startsWith("/admin") && !url.pathname.startsWith("/api/admin")) {
    return NextResponse.next();
  }
  if (PUBLIC_API_ALLOWLIST.includes(url.pathname)) {
    return NextResponse.next();
  }
  const host = (req.headers.get("host") ?? "").toLowerCase();
  if (PUBLIC_DOMAIN_HOSTS.has(host)) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
