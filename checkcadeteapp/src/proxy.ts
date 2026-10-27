import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default function proxy(request: NextRequest) {
    const accessToken = request.cookies.get("access_token")?.value;
    const refreshToken = request.cookies.get("refresh_token")?.value;

    const { pathname } = request.nextUrl;

    // Se estiver a tentar aceder a uma rota protegida (ex: /cadet) sem ter qualquer token de sessão nos cookies
    if (pathname.startsWith("/cadet") && !accessToken && !refreshToken) {
        const loginUrl = new URL("/", request.url);
        return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/cadet/:path*"],
};
