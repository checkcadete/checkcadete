import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SITE } from '@/shared/config/site';

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Imagem de partilha (WhatsApp, Slack, LinkedIn, X...) gerada a partir do logotipo oficial.
export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), 'public', SITE.logo));
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          borderTop: '16px solid #5b0fe0',
          borderBottom: '16px solid #28e6d6',
        }}
      >
        {/* 2169x725 → mantém a proporção do logotipo */}
        <img src={logoSrc} width={900} height={301} alt="" />
        <div
          style={{
            marginTop: 24,
            fontSize: 36,
            fontWeight: 700,
            color: SITE.themeColor,
            letterSpacing: 4,
            textTransform: 'uppercase',
          }}
        >
          A app dos cadetes da 42 Luanda
        </div>
      </div>
    ),
    size,
  );
}
