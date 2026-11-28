import {
  Utensils,
  Repeat,
  Beer,
  Home,
  GraduationCap,
  TrendingUp,
  Gamepad2,
  ShoppingBasket,
  HeartPulse,
  Car,
  Shirt,
  Plane,
  Scissors,
  MoreHorizontal,
  Landmark,
  Banknote,
  Briefcase,
  Gift,
  RotateCcw,
  Tag,
  Building2,
  ShieldCheck,
  CandlestickChart,
} from "lucide-react";
import React from "react";

export const INVESTMENT_TYPES = [
  "CDB",
  "Tesouro Direto",
  "Ações",
  "FII",
] as const;

/**
 * Ícone de cada categoria. Mantém TODAS as categorias (entrada + saída) para
 * que a tabela consiga renderizar o ícone de qualquer lançamento antigo,
 * mesmo que a categoria já não seja oferecida para aquele tipo.
 */
export const CATEGORY_ICONS: { [key: string]: React.ReactNode } = {
  // --- Saídas ---
  Alimentação: <Utensils className="h-4 w-4" />,
  Assinaturas: <Repeat className="h-4 w-4" />,
  "Bares e Restaurantes": <Beer className="h-4 w-4" />,
  Beleza: <Scissors className="h-4 w-4" />,
  Casa: <Home className="h-4 w-4" />,
  Educação: <GraduationCap className="h-4 w-4" />,
  Lazer: <Gamepad2 className="h-4 w-4" />,
  Mercado: <ShoppingBasket className="h-4 w-4" />,
  Saúde: <HeartPulse className="h-4 w-4" />,
  Transporte: <Car className="h-4 w-4" />,
  Vestuário: <Shirt className="h-4 w-4" />,
  Viagem: <Plane className="h-4 w-4" />,

  // --- Entradas ---
  Salário: <Banknote className="h-4 w-4" />,
  Freelance: <Briefcase className="h-4 w-4" />,
  Rendimentos: <TrendingUp className="h-4 w-4" />,
  Presente: <Gift className="h-4 w-4" />,
  Reembolso: <RotateCcw className="h-4 w-4" />,
  Venda: <Tag className="h-4 w-4" />,

  // --- Fazem sentido nos dois ---
  Investimento: <TrendingUp className="h-4 w-4" />, // aporte (saída) ou resgate (entrada)
  "Investimento · CDB": <Landmark className="h-4 w-4" />,
  "Investimento · Tesouro Direto": <ShieldCheck className="h-4 w-4" />,
  "Investimento · Ações": <CandlestickChart className="h-4 w-4" />,
  "Investimento · FII": <Building2 className="h-4 w-4" />,
  Banco: <Landmark className="h-4 w-4" />, // tarifas (saída) ou juros (entrada)
  Outros: <MoreHorizontal className="h-4 w-4" />,
};

export function isInvestmentCategory(category: string): boolean {
  return category === "Investimento" || category.startsWith("Investimento · ");
}

export function extractInvestmentType(category: string): string {
  if (!category.startsWith("Investimento · ")) return "";
  return category.slice("Investimento · ".length);
}

export function formatInvestmentCategory(investmentType?: string): string {
  const trimmed = investmentType?.trim();
  return trimmed ? `Investimento · ${trimmed}` : "Investimento";
}

export function getCategoryIcon(category: string): React.ReactNode {
  if (CATEGORY_ICONS[category]) return CATEGORY_ICONS[category];
  if (isInvestmentCategory(category)) return <TrendingUp className="h-4 w-4" />;
  return <MoreHorizontal className="h-4 w-4" />;
}

/** Categorias oferecidas ao lançar uma SAÍDA. */
export const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Assinaturas",
  "Banco",
  "Bares e Restaurantes",
  "Beleza",
  "Casa",
  "Educação",
  "Investimento",
  "Lazer",
  "Mercado",
  "Saúde",
  "Transporte",
  "Vestuário",
  "Viagem",
  "Outros",
].sort((a, b) => a.localeCompare(b, "pt-BR"));

/** Categorias oferecidas ao lançar uma ENTRADA. */
export const INCOME_CATEGORIES = [
  "Salário",
  "Freelance",
  "Rendimentos",
  "Investimento",
  "Reembolso",
  "Presente",
  "Venda",
  "Banco",
  "Outros",
].sort((a, b) => a.localeCompare(b, "pt-BR"));

/** Lista completa — usada para lookup de ícone, não para oferecer no formulário. */
export const TRANSACTION_CATEGORIES = Object.keys(CATEGORY_ICONS).sort((a, b) =>
  a.localeCompare(b, "pt-BR")
);

/** Categorias válidas para um tipo de transação. */
export function categoriesForType(type: "income" | "expense"): string[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
