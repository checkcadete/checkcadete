import { jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Chave secreta do NestJS usada para validar JWTs em memória
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || "SUA_CHAVE_SECRETA_JWT");
const API_URL = process.env.API_URL || "http://localhost:3000";

// Apenas STAFF e ADMIN têm permissão para aceder ao backoffice
const ADMIN_ROLES = new Set(["STAFF", "ADMIN"]);

interface AccessTokenPayload {
  sub: string;
  role: string;
}

export async function proxy(request: NextRequest) {
  const isProtectedRoute = request.nextUrl.pathname.startsWith("/backoffice");

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  // Suporte a mock em ambiente de desenvolvimento local
  if (
    process.env.NODE_ENV !== "production" &&
    request.cookies.get("mock_admin")?.value === "true"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("access_token")?.value;
  const refreshToken = request.cookies.get("refresh_token")?.value;

  // 1. Se existir access_token, tenta validar rapidamente em memória
  if (token) {
    try {
      const { payload } = await jwtVerify<AccessTokenPayload>(token, JWT_SECRET);

      if (!ADMIN_ROLES.has(payload.role)) {
        return NextResponse.redirect(new URL("/?error=forbidden", request.url));
      }

      // Token válido e role autorizada
      return NextResponse.next();
    } catch {
      // Token expirou ou é inválido — continua para tentar renovar via refresh_token
    }
  }

  // 2. Se o access_token não existe ou expirou, tenta renovar a sessão com o refresh_token
  if (refreshToken) {
    try {
      const refreshResponse = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: {
          Cookie: `refresh_token=${refreshToken}`,
        },
      });

      if (refreshResponse.ok) {
        const data = (await refreshResponse.json()) as { user?: { role?: string } };
        const userRole = data?.user?.role;

        if (userRole && !ADMIN_ROLES.has(userRole)) {
          return NextResponse.redirect(new URL("/?error=forbidden", request.url));
        }

        // Propaga os novos cookies Set-Cookie retornados pelo backend
        const setCookies = refreshResponse.headers.getSetCookie();
        const requestHeaders = new Headers(request.headers);
        const cookieMap = new Map<string, string>();

        request.cookies.getAll().forEach((c) => cookieMap.set(c.name, c.value));

        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });

        for (const rawCookie of setCookies) {
          const [nameValue, ...directives] = rawCookie.split(";");
          const eqIdx = nameValue.indexOf("=");
          if (eqIdx !== -1) {
            const name = nameValue.slice(0, eqIdx).trim();
            const value = nameValue.slice(eqIdx + 1).trim();
            cookieMap.set(name, value);

            let maxAge: number | undefined;
            let path = "/";
            // Mantém o domínio e o HTTPS do backend: sem isto o cookie renovado
            // ficaria só no host do admin, ao lado do cookie do domínio pai.
            let domain: string | undefined;
            let secure = false;
            const httpOnly = true;
            let sameSite: "lax" | "strict" | "none" = "lax";

            for (const d of directives) {
              const trimmed = d.trim();
              const lower = trimmed.toLowerCase();
              if (lower.startsWith("max-age=")) {
                const parsed = parseInt(trimmed.slice(8), 10);
                if (!isNaN(parsed)) maxAge = parsed;
              } else if (lower.startsWith("path=")) {
                path = trimmed.slice(5);
              } else if (lower.startsWith("domain=")) {
                domain = trimmed.slice(7);
              } else if (lower === "secure") {
                secure = true;
              } else if (lower.startsWith("samesite=")) {
                const val = lower.slice(9);
                if (val === "lax" || val === "strict" || val === "none") {
                  sameSite = val;
                }
              }
            }

            response.cookies.set({
              name,
              value,
              path,
              maxAge,
              httpOnly,
              sameSite,
              domain,
              secure,
            });
          }
        }

        // Atualiza cabeçalho Cookie para os Server Components subsequentes
        const newCookieHeader = Array.from(cookieMap.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; ");
        requestHeaders.set("Cookie", newCookieHeader);

        return response;
      }
    } catch {
      // Falha ao contactar o backend para refresh
    }
  }

  // 3. Sem refresh_token válido ou renovação falhou — limpa cookies e redireciona
  const response = NextResponse.redirect(new URL("/?error=session_expired", request.url));
  // Apagar exige o mesmo domínio com que o cookie foi criado (COOKIE_DOMAIN).
  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
  response.cookies.delete({ name: "access_token", path: "/", domain: cookieDomain });
  response.cookies.delete({ name: "refresh_token", path: "/", domain: cookieDomain });
  return response;
}

// Configura em quais rotas o proxy deve correr
export const config = {
  matcher: ["/backoffice/:path*"],
};
