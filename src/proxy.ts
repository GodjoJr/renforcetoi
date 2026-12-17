import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

// Protège toutes les pages de l'application : un visiteur sans session valide
// est redirigé vers /login. Tant que Supabase n'est pas configuré (variables
// d'environnement absentes), on laisse passer pour permettre le développement
// local, mais l'app affichera alors un message d'avertissement (voir /login
// et StoreProvider) plutôt que de faire croire que l'accès est sécurisé.
const PUBLIC_PATHS = ["/login", "/reinitialiser", "/manifest.json", "/sw.js", "/api/auth/signup", "/api/rappels", "/mentions-legales"]; // /api/rappels : protégée par son propre secret (tâche planifiée)

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  const env = getSupabasePublicEnv();
  if (!env) {
    // Supabase non configuré : on ne peut pas vérifier de session.
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims vérifie le JWT localement (clés publiques mises en cache) au lieu
  // d'un aller-retour réseau vers Supabase à chaque requête comme getUser.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    // Toutes les routes sauf les assets statiques Next.js et les icônes.
    "/((?!_next/static|_next/image|favicon.ico|icon.png|icons/|sw.js|manifest.json).*)",
  ],
};
