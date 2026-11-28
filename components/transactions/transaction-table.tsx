import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getCategoryIcon } from "@/lib/constants";
import { cn, parseLocalDate } from "@/lib/utils";
import { Transaction } from "@/types";
import { Pencil, Receipt } from "lucide-react";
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
            className="group flex items-center justify-between gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
          >
            {/* Ícone compacto + Descrição & Categoria/Data */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                title={transaction.category}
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
                </div>
              </div>
            </div>

            {/* Valor + Avatar + Editar */}
            <div className="flex items-center gap-2 shrink-0">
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

              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar ${transaction.description}`}
                title="Editar transação"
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
            </div>
          </li>
        );
      })}
    </ul>
  );
}
