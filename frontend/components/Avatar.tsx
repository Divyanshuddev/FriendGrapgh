"use client";

import React, { useState } from "react";

const AVATAR_COLORS = [
  "#635BDB",
  "#28A879",
  "#0EA5E9",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#0D9488",
  "#EF4444",
];

function getColorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  accentColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-lg",
  xl: "w-20 h-20 text-2xl",
};

export function Avatar({
  name,
  photoUrl,
  size = "md",
  accentColor,
  className = "",
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const bg = accentColor || getColorForName(name);

  if (photoUrl && !imgError) {
    return (
      <img
        src={photoUrl}
        alt={name}
        loading="lazy"
        onError={() => setImgError(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 border border-[var(--border)] ${className}`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: bg }}
      className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-semibold text-white shrink-0 select-none shadow-xs ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
