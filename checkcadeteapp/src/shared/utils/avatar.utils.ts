/**
 * As fotos do CDN da Intra (cdn.intra.42.fr) exigem o token da Intra, que o
 * browser não envia num <img>. Passam pelo proxy autenticado do backend
 * (GET /api/v1/users/photo-proxy), que usa os cookies da sessão.
 *
 * O caminho é relativo de propósito: o Next reencaminha /api/v1 para a API
 * (rewrites em next.config.ts), por isso o pedido é da mesma origem e leva
 * o cookie da sessão — também quando a imagem é desenhada num canvas.
 */
export function resolveAvatarUrl(src?: string | null): string | null {
  if (!src) return null;
  if (src.includes("cdn.intra.42.fr")) {
    return `/api/v1/users/photo-proxy?url=${encodeURIComponent(src)}`;
  }
  return src;
}
