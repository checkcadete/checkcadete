"use client";

import React from "react";
import Image from "next/image";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: AvatarSize;
}

const sizeClasses: Record<AvatarSize, { box: string; font: string; px: number }> = {
  xs: { box: "w-6 h-6", font: "text-label-sm", px: 24 },
  sm: { box: "w-8 h-8", font: "text-label-md", px: 32 },
  md: { box: "w-10 h-10", font: "text-label-lg", px: 40 },
  lg: { box: "w-12 h-12", font: "text-subtitle-md", px: 48 },
  xl: { box: "w-16 h-16", font: "text-heading-h3", px: 64 },
};

/**
 * As fotos do CDN da Intra (cdn.intra.42.fr) exigem o token da Intra, que o
 * browser não envia num <img>. Passam pelo proxy autenticado do backend
 * (GET /users/photo-proxy), que usa os cookies da sessão.
 */
export function resolveAvatarUrl(src?: string | null): string | undefined {
  if (!src) return undefined;
  if (src.includes("cdn.intra.42.fr")) {
    return `/api/v1/users/photo-proxy?url=${encodeURIComponent(src)}`;
  }
  return src;
}

/**
 * Standardized Avatar component following Design Tokens
 * - Radius: var(--radius-avatar) (full: 9999px)
 * - Size Tokens: xs, sm, md, lg, xl
 */
export function Avatar({
  src,
  alt = "User Avatar",
  fallback = "U",
  size = "md",
  className = "",
  ...props
}: AvatarProps) {
  const [imageError, setImageError] = React.useState(false);
  const sizeConfig = sizeClasses[size];
  const resolvedSrc = resolveAvatarUrl(src);

  React.useEffect(() => {
    setImageError(false);
  }, [resolvedSrc]);

  return (
    <div
      className={`border-border bg-primary/20 text-brand-on-surface relative inline-flex items-center justify-center overflow-hidden rounded-[var(--radius-avatar)] border font-semibold select-none ${sizeConfig.box} ${sizeConfig.font} ${className} `}
      {...props}
    >
      {resolvedSrc && !imageError ? (
        <Image
          src={resolvedSrc}
          alt={alt}
          width={sizeConfig.px}
          height={sizeConfig.px}
          unoptimized
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <span>{fallback.toUpperCase().slice(0, 2)}</span>
      )}
    </div>
  );
}
