import { errors as joseErrors, jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Segredo do access_token (o MESMO JWT_SECRET da API), para validar a sessão em memória.
// Sem fallback: um segredo "por omissão" falhava sempre a verificação e cada navegação
// forçava um refresh (rotação de tokens). Sem ele, a sessão é validada na API (/auth/me).
const JWT_SECRET = process.env.JWT_SECRET ? new TextEncoder().encode(process.env.JWT_SECRET) : null;
const API_URL = process.env.API_URL || "http://localhost:3000";

let configWarningLogged = false;

function logConfigWarningOnce(message: string) {
  if (configWarningLogged) return;
  configWarningLogged = true;
  console.error(`[proxy] ${message}`);
}

/** Validação autoritativa: pergunta à API se o access_token ainda vale. */
async function isAccessTokenValidOnApi(token: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/v1/auth/me`, {
      headers: { Cookie: `access_token=${token}` },
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * true = access_token válido; false = expirado/inválido (tenta-se o refresh a seguir).
 * Com JWT_SECRET valida localmente. Se faltar, ou se a assinatura não bater certo (segredo
 * diferente do da API), avisa uma vez nos logs e delega na API em vez de rodar tokens.
 */
async function isAccessTokenValid(token: string): Promise<boolean> {
  if (!JWT_SECRET) {
    logConfigWarningOnce(
      "JWT_SECRET não está definido: a sessão vai ser validada na API (/auth/me) a cada navegação. " +
        "Defina JWT_SECRET com o mesmo valor da API.",
    );
    return isAccessTokenValidOnApi(token);
  }

  try {
    await jwtVerify(token, JWT_SECRET);
    return true;
  } catch (error) {
    if (error instanceof joseErrors.JWSSignatureVerificationFailed) {
      logConfigWarningOnce(
        "A assinatura do access_token não corresponde ao JWT_SECRET do admin (diferente do da API?). " +
          "A validar a sessão na API (/auth/me).",
      );
      return isAccessTokenValidOnApi(token);
    }
    // Expirado ou mal formado
    return false;
  }
}

// Quem pode entrar no painel decide-o a API (canAccessAdmin): contas STAFF/ADMIN da Intra
// e os super admins (SUPER_ADMINS), mesmo que na Intra sejam estudantes. O "role" do JWT
// não chega para isto, por isso o proxy só valida a sessão e o backoffice/layout.tsx
// confirma o acesso com o /auth/me.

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

  // 1. Se existir access_token, valida-o (em memória com JWT_SECRET, senão na API).
  //    Inválido/expirado → continua para tentar renovar via refresh_token.
  if (token && (await isAccessTokenValid(token))) {
    // Token válido — o acesso ao painel é confirmado no layout (canAccessAdmin)
    return NextResponse.next();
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
        const data = (await refreshResponse.json()) as { user?: { canAccessAdmin?: boolean } };

        // Os cookies do refresh são sempre propagados: a API já rodou o refresh_token e,
        // como a sessão é partilhada com o app (domínio pai), descartá-los terminava-a lá também.
        const renewedCookies = parseSetCookies(refreshResponse.headers.getSetCookie());

        // Mesmo critério do backoffice/layout.tsx e do /auth/me: canAccessAdmin vem da API
        if (data?.user?.canAccessAdmin !== true) {
          const forbidden = NextResponse.redirect(new URL("/?error=forbidden", request.url));
          renewedCookies.forEach((cookie) => forbidden.cookies.set(cookie));
          return forbidden;
        }

        // Os Server Components deste pedido (o layout chama /auth/me) têm de ver já os
        // cookies novos. O cabeçalho Cookie tem de estar pronto ANTES de NextResponse.next():
        // os cabeçalhos do pedido são copiados nesse momento e alterações posteriores perdem-se.
        const cookieMap = new Map<string, string>();
        request.cookies.getAll().forEach((c) => cookieMap.set(c.name, c.value));
        renewedCookies.forEach((c) => cookieMap.set(c.name, c.value));

        const requestHeaders = new Headers(request.headers);
        requestHeaders.set(
          "Cookie",
          Array.from(cookieMap.entries())
            .map(([k, v]) => `${k}=${v}`)
            .join("; "),
        );

        const response = NextResponse.next({ request: { headers: requestHeaders } });
        renewedCookies.forEach((cookie) => response.cookies.set(cookie));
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

interface RenewedCookie {
  name: string;
  value: string;
  path: string;
  maxAge?: number;
  httpOnly: boolean;
  sameSite: "lax" | "strict" | "none";
  domain?: string;
  secure: boolean;
}

/** Converte os Set-Cookie do backend em cookies a reenviar ao browser. */
function parseSetCookies(setCookies: string[]): RenewedCookie[] {
  const cookies: RenewedCookie[] = [];

  for (const rawCookie of setCookies) {
    const [nameValue, ...directives] = rawCookie.split(";");
    const eqIdx = nameValue.indexOf("=");
    if (eqIdx === -1) continue;

    const cookie: RenewedCookie = {
      name: nameValue.slice(0, eqIdx).trim(),
      value: nameValue.slice(eqIdx + 1).trim(),
      path: "/",
      // Mantém o domínio e o HTTPS do backend: sem isto o cookie renovado
      // ficaria só no host do admin, ao lado do cookie do domínio pai.
      domain: undefined,
      secure: false,
      httpOnly: true,
      sameSite: "lax",
    };

    for (const d of directives) {
      const trimmed = d.trim();
      const lower = trimmed.toLowerCase();
      if (lower.startsWith("max-age=")) {
        const parsed = parseInt(trimmed.slice(8), 10);
        if (!isNaN(parsed)) cookie.maxAge = parsed;
      } else if (lower.startsWith("path=")) {
        cookie.path = trimmed.slice(5);
      } else if (lower.startsWith("domain=")) {
        cookie.domain = trimmed.slice(7);
      } else if (lower === "secure") {
        cookie.secure = true;
      } else if (lower.startsWith("samesite=")) {
        const val = lower.slice(9);
        if (val === "lax" || val === "strict" || val === "none") {
          cookie.sameSite = val;
        }
      }
    }

    cookies.push(cookie);
  }

  return cookies;
}

// Configura em quais rotas o proxy deve correr
export const config = {
  matcher: ["/backoffice/:path*"],
};
