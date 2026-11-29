"use client";

import { useSyncExternalStore } from "react";

/**
 * Lê uma media query e acompanha mudanças (girar o celular, redimensionar).
 * No servidor retorna `false` — use só em componentes de cliente.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

/** Breakpoint `lg` do Tailwind: onde o formulário fica fixo na coluna da esquerda. */
export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");
