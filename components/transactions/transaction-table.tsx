import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getCategoryIcon } from "@/lib/constants";
import { cn, parseLocalDate } from "@/lib/utils";
import { formatShortDate } from "@/lib/credit-card";
import { CreditCard, Transaction } from "@/types";
import { CreditCard as CreditCardIcon, Pencil, Receipt } from "lucide-react";
import { AuthorBadge } from "./author-badge";
import { Hint } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cardTone } from "@/lib/colors";

interface TransactionTableProps {
  transactions: Transaction[];
  isEditing: boolean;
  onEdit: (transaction: Transaction) => void;
  emptyMessage?: string;
  /** Para mostrar o nome do cartão nas compras no crédito. */
  cards?: CreditCard[];
  /** Esconde o botão de editar (ex: detalhe da fatura). */
  readOnly?: boolean;
  /** Linhas recém-lançadas: piscam em verde e ganham a etiqueta "Novo". */
  highlightIds?: Set<string>;
}

export function TransactionTable({
  transactions,
  isEditing,
  onEdit,
  emptyMessage = "Nenhuma transação registrada neste período.",
  cards = [],
  readOnly = false,
  highlightIds,
}: TransactionTableProps) {
  const cardNames = new Map(cards.map((c) => [c.id, c.name]));
  const cardColors = new Map(cards.map((c) => [c.id, c.color]));

  if (transactions.length === 0) {
    return (
      <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted">
          <Receipt className="h-4 w-4 text-muted-foreground/70" />
        </div>
        <p className="text-xs sm:text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border/40">
      {transactions.map((transaction) => {
        const isIncome = transaction.type === "income";
        const isNew = highlightIds?.has(transaction.id) ?? false;
        const parsedDate = parseLocalDate(transaction.date);
        const shortDate = parsedDate.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        });
        const fullDate = parsedDate.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "2-digit",
        });

        const formattedAmount = new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL",
        }).format(transaction.amount);

        const isLongDescription = transaction.description.length > 34;

        return (
          <li
            key={transaction.id}
            className={cn(
              "group flex items-center justify-between gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50",
              isNew && "animate-row-flash"
            )}
          >
            {/* Ícone compacto + Descrição & Categoria/Data */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                aria-hidden="true"
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4",
                  isIncome
                    ? "bg-income-muted text-income"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {getCategoryIcon(transaction.category)}
              </div>

              <div className="min-w-0 flex-1">
                {isLongDescription ? (
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="block max-w-full truncate text-left text-sm font-medium leading-tight text-foreground cursor-pointer hover:underline decoration-dashed underline-offset-4"
                      >
                        {transaction.description}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto max-w-xs p-2.5 text-sm z-50">
                      {transaction.description}
                    </PopoverContent>
                  </Popover>
                ) : (
                  <p className="truncate text-sm font-medium leading-tight text-foreground">
                    {transaction.description}
                  </p>
                )}

                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="truncate">{transaction.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0 tabular-nums sm:hidden">
                    {shortDate}
                  </span>
                  <span className="hidden shrink-0 tabular-nums sm:inline">
                    {fullDate}
                  </span>
                  {transaction.card_due_date && (
                    <Hint
                      label={`Cartão ${
                        (transaction.card_id && cardNames.get(transaction.card_id)) ||
                        "removido"
                      } · sai da conta em ${formatShortDate(transaction.card_due_date)}`}
                    >
                    <Badge
                      variant="info"
                      size="xs"
                      tabIndex={0}
                      className={cn(
                        "min-w-0 shrink text-[11px] ring-1 ring-inset",
                        cardTone(transaction.card_id ? cardColors.get(transaction.card_id) : null)
                      )}
                    >
                      <CreditCardIcon />
                      <span className="hidden truncate sm:inline">
                        {(transaction.card_id && cardNames.get(transaction.card_id)) ||
                          "Cartão"}{" "}
                        ·
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatShortDate(transaction.card_due_date)}
                      </span>
                    </Badge>
                    </Hint>
                  )}
                </div>
              </div>
            </div>

            {/* Valor + Avatar + Editar */}
            <div className="flex items-center gap-2 shrink-0">
              {isNew && (
                <Badge variant="income" size="xs" className="font-semibold animate-in zoom-in-50">
                  Novo
                </Badge>
              )}
              <span
                className={cn(
                  "text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap",
                  isIncome ? "text-income" : "text-foreground"
                )}
              >
                {isIncome ? "+" : "−"} {formattedAmount}
              </span>

              {transaction.author && (
                <AuthorBadge author={transaction.author} size="sm" />
              )}

              {!readOnly && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar ${transaction.description}`}
                className={cn(
                  "h-7 w-7 text-muted-foreground hover:text-primary hover:bg-accent transition-opacity",
                  isEditing
                    ? "inline-flex opacity-100 text-primary"
                    : "hidden md:inline-flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                )}
                onClick={() => onEdit(transaction)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
