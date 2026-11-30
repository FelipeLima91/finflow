"use client";

import { Profile } from "@/types";
import { cn } from "@/lib/utils";
import { SOFT_TONE, isColorKey } from "@/lib/colors";
import { Hint } from "@/components/ui/tooltip";

// Tons suaves derivados dos tokens do design system, escolhidos de forma
// determinística pelo id do autor — a mesma pessoa sempre recebe a mesma cor.
const TONES = [
  "bg-primary/12 text-primary ring-primary/20",
  "bg-income/12 text-income ring-income/20",
  "bg-expense/12 text-expense ring-expense/20",
  "bg-muted text-muted-foreground ring-border",
];

function toneFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return TONES[Math.abs(hash) % TONES.length];
}

/** Iniciais do nome de exibição (ex: "Felipe Lima" -> "FL", "Felipe" -> "FE"; fallback: email). */
export function authorInitials(author?: Profile | null): string | null {
  if (!author) return null;
  const name = author.display_name?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const email = author.email?.trim() || "";
  return email.slice(0, 2).toUpperCase() || null;
}

export function AuthorBadge({
  author,
  size = "sm",
  withTooltip = true,
}: {
  author?: Profile | null;
  size?: "sm" | "md";
  /** Desligue quando o nome já aparece ao lado (evita tooltip redundante). */
  withTooltip?: boolean;
}) {
  const initials = authorInitials(author);

  // Modo visitante (ou antes da migration): não há autor para exibir.
  if (!initials) {
    return <span className="text-xs text-muted-foreground/40">—</span>;
  }

  const title = [author?.display_name, author?.email]
    .filter(Boolean)
    .join(" · ");

  const badge = (
    <span
      aria-label={title}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset select-none",
        size === "md" ? "h-8 w-8 text-xs" : "h-6 w-6 text-[10px]",
        isColorKey(author?.color)
          ? SOFT_TONE[author.color]
          : toneFor(author?.id ?? initials)
      )}
    >
      {initials}
    </span>
  );

  return withTooltip ? <Hint label={title}>{badge}</Hint> : badge;
}
