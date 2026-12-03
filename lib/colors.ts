/**
 * Paleta que a pessoa pode escolher para o próprio círculo (iniciais) e para
 * cada cartão de crédito. As classes ficam escritas por extenso para o
 * Tailwind encontrá-las no build (não dá para montar "bg-" + cor em runtime).
 */
export const COLOR_KEYS = [
  "blue",
  "green",
  "red",
  "amber",
  "purple",
  "pink",
  "teal",
  "orange",
  "slate",
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];

export const COLOR_LABELS: Record<ColorKey, string> = {
  blue: "Azul",
  green: "Verde",
  red: "Vermelho",
  amber: "Amarelo",
  purple: "Roxo",
  pink: "Rosa",
  teal: "Turquesa",
  orange: "Laranja",
  slate: "Cinza",
};

/** Tom suave (fundo claro + texto forte), usado no círculo e na etiqueta. */
export const SOFT_TONE: Record<ColorKey, string> = {
  blue: "bg-blue-500/12 text-blue-700 ring-blue-500/25 dark:text-blue-300",
  green: "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
  red: "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300",
  amber: "bg-amber-500/15 text-amber-800 ring-amber-500/30 dark:text-amber-300",
  purple: "bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:text-violet-300",
  pink: "bg-pink-500/12 text-pink-700 ring-pink-500/25 dark:text-pink-300",
  teal: "bg-teal-500/12 text-teal-700 ring-teal-500/25 dark:text-teal-300",
  orange: "bg-orange-500/12 text-orange-700 ring-orange-500/25 dark:text-orange-300",
  slate: "bg-slate-500/12 text-slate-700 ring-slate-500/25 dark:text-slate-300",
};

/** Cor sólida, usada na bolinha do seletor e na faixa do cartão. */
export const SOLID: Record<ColorKey, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-rose-500",
  amber: "bg-amber-500",
  purple: "bg-violet-500",
  pink: "bg-pink-500",
  teal: "bg-teal-500",
  orange: "bg-orange-500",
  slate: "bg-slate-500",
};

export function isColorKey(value: unknown): value is ColorKey {
  return typeof value === "string" && (COLOR_KEYS as readonly string[]).includes(value);
}

/** Tom da etiqueta do cartão: a cor escolhida ou o azul padrão do app. */
export function cardTone(color: string | null | undefined): string {
  return isColorKey(color) ? SOFT_TONE[color] : "bg-primary/10 text-primary ring-primary/20";
}
