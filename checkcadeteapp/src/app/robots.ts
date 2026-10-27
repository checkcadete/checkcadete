import type { MetadataRoute } from 'next';
import { SITE } from '@/shared/config/site';

// Só a página de entrada é pública; o resto exige sessão e não deve ser indexado.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/cadet/', '/auth/', '/postos/', '/definicoes/'],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
