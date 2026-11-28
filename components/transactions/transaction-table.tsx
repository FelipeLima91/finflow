import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CATEGORY_ICONS } from "@/lib/constants";
import { cn, parseLocalDate } from "@/lib/utils";
import { Transaction } from "@/types";
import { MoreHorizontal, Pencil, Receipt } from "lucide-react";
import { AuthorBadge } from "./author-badge";

interface TransactionTableProps {
  transactions: Transaction[];
  isEditing: boolean;
  onEdit: (transaction: Transaction) => void;
  emptyMessage?: string;
}

export function TransactionTable({
  transactions,
  isEditing,
  onEdit,
  emptyMessage = "Nenhuma transação registrada neste período.",
}: TransactionTableProps) {
  if (transactions.length === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border text-muted-foreground">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
          <Receipt className="h-5 w-5 text-muted-foreground/70" />
        </div>
        <p className="text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border/50">
      {transactions.map((transaction) => {
        const isIncome = transaction.type === "income";
        const parsedDate = parseLocalDate(transaction.date);
        const dateFormatted = parsedDate.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        const authorName =
          transaction.author?.display_name ||
          transaction.author?.email?.split("@")[0];

        const formattedAmount = new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL",
        }).format(transaction.amount);

        const isLongDescription = transaction.description.length > 36;

        return (
          <li
            key={transaction.id}
            className="group flex items-center justify-between gap-3 rounded-xl px-2.5 py-3 transition-colors hover:bg-muted/50 -mx-2.5"
          >
            {/* Ícone circular da categoria + Descrição & Metadados */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                title={transaction.category}
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 [&_svg]:h-4.5 [&_svg]:w-4.5",
                  isIncome
                    ? "bg-income-muted text-income ring-1 ring-income/15"
                    : "bg-muted text-foreground/80 ring-1 ring-border/70"
                )}
              >
                {CATEGORY_ICONS[transaction.category] || (
                  <MoreHorizontal className="h-4.5 w-4.5" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                {isLongDescription ? (
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="block max-w-full truncate text-left text-sm font-medium text-foreground cursor-pointer hover:underline decoration-dashed underline-offset-4"
                      >
                        {transaction.description}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto max-w-xs p-2.5 text-sm z-50">
                      {transaction.description}
                    </PopoverContent>
                  </Popover>
                ) : (
                  <p className="truncate text-sm font-medium text-foreground">
                    {transaction.description}
                  </p>
                )}

                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground/75">
                    {transaction.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{dateFormatted}</span>
                  {authorName && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">
                        ·
                      </span>
                      <span className="hidden sm:inline">{authorName}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Valor + Autor + Editar */}
            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={cn(
                  "text-sm sm:text-[15px] font-semibold tabular-nums whitespace-nowrap",
                  isIncome ? "text-income" : "text-foreground"
                )}
              >
                {isIncome ? "+" : "−"} {formattedAmount}
              </span>

              {transaction.author && (
                <div className="hidden sm:flex items-center">
                  <AuthorBadge author={transaction.author} size="sm" />
                </div>
              )}

              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar ${transaction.description}`}
                title="Editar transação"
                className={cn(
                  "h-8 w-8 text-muted-foreground hover:text-primary hover:bg-accent transition-opacity",
                  isEditing
                    ? "opacity-100 text-primary"
                    : "hidden md:inline-flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                )}
                onClick={() => onEdit(transaction)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
