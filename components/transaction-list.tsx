import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { exportTransactionsCsv } from "@/lib/period";
import { cn, parseLocalDate } from "@/lib/utils";
import { CreditCard, Transaction } from "@/types";
import {
  ArrowRight,
  Download,
  Pencil,
  Repeat,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { DeleteTransactionDialog } from "./transactions/delete-transaction-dialog";
import { EditTransactionDialog } from "./transactions/edit-transaction-dialog";
import { TransactionTable } from "./transactions/transaction-table";

interface TransactionListProps {
  transacoes: Transaction[];
  periodLabel?: string;
  onDelete: (id: string) => void;
  onUpdate: (id: string, transaction: Partial<Transaction>) => Promise<void>;
  onOpenRecurring?: () => void;
  pendingRecurringCount?: number;
  limit?: number;
  cards?: CreditCard[];
}

type TypeFilter = "all" | "expense" | "income";

export function TransactionList({
  transacoes,
  periodLabel = "extrato",
  onDelete,
  onUpdate,
  onOpenRecurring,
  pendingRecurringCount = 0,
  limit,
  cards = [],
}: TransactionListProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingModal, setIsEditingModal] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [modalSearch, setModalSearch] = useState("");
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return transacoes.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (!query) return true;
      return (
        t.description.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query) ||
        (t.author?.display_name?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [transacoes, search, typeFilter]);

  const groupedTransactions = useMemo(() => {
    const query = modalSearch.trim().toLowerCase();
    const list = query
      ? transacoes.filter(
          (t) =>
            t.description.toLowerCase().includes(query) ||
            t.category.toLowerCase().includes(query) ||
            (t.author?.display_name?.toLowerCase().includes(query) ?? false)
        )
      : transacoes;

    const groups: { [key: string]: Transaction[] } = {};
    list.forEach((transaction) => {
      const date = parseLocalDate(transaction.date);
      const monthYear = date.toLocaleString("pt-BR", {
        month: "long",
        year: "numeric",
      });
      const formattedMonthYear =
        monthYear.charAt(0).toUpperCase() + monthYear.slice(1);

      if (!groups[formattedMonthYear]) {
        groups[formattedMonthYear] = [];
      }
      groups[formattedMonthYear].push(transaction);
    });
    return groups;
  }, [transacoes, modalSearch]);

  const displayedTransactions = limit
    ? filteredTransactions.slice(0, limit)
    : filteredTransactions;
  const showViewAll = limit && transacoes.length > limit;

  const openEditModal = (t: Transaction) => {
    setEditingTransaction(t);
  };

  const handleDeleteFromModal = (id: string) => {
    setDeleteId(id);
  };

  const onConfirmDelete = async () => {
    if (deleteId) {
      await onDelete(deleteId);
      setDeleteId(null);
      setEditingTransaction(null);
    }
  };

  const hasActiveFilters = search.trim().length > 0 || typeFilter !== "all";

  return (
    <div className="min-w-0 flex flex-col h-full">
      {/* Cabeçalho da lista */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-foreground">
            Últimas Movimentações
          </h2>
          {transacoes.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
              {filteredTransactions.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenRecurring && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenRecurring}
              className="h-8 text-xs gap-1.5"
              title="Gerenciar contas fixas mensais"
            >
              <Repeat className="h-3.5 w-3.5 text-primary" />
              <span>Fixas</span>
              {pendingRecurringCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 py-0.2 text-[10px] font-bold text-primary-foreground">
                  {pendingRecurringCount}
                </span>
              )}
            </Button>
          )}

          {filteredTransactions.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                exportTransactionsCsv(filteredTransactions, periodLabel, cards)
              }
              className="h-8 text-xs gap-1.5"
              title="Exportar movimentações visíveis para CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsEditing(!isEditing)}
            title={isEditing ? "Concluir edição" : "Ativar modo de edição"}
            aria-label={isEditing ? "Concluir edição" : "Ativar modo de edição"}
            className={cn(
              "md:hidden",
              isEditing ? "text-primary bg-muted" : "text-muted-foreground"
            )}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Barra rápida de busca e filtro por tipo */}
      {transacoes.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar descrição ou categoria..."
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Filtrar por tipo"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border/60 bg-muted/60 p-0.5"
          >
            {(
              [
                { value: "all", label: "Todas" },
                { value: "expense", label: "Saídas" },
                { value: "income", label: "Entradas" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={typeFilter === opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                  typeFilter === opt.value
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 min-w-0">
          <TransactionTable
            transactions={displayedTransactions}
            isEditing={isEditing}
            onEdit={openEditModal}
            cards={cards}
            emptyMessage={
              hasActiveFilters
                ? "Nenhum lançamento encontrado com esse filtro."
                : "Nenhuma transação registrada neste período."
            }
          />
        </div>

        {showViewAll && (
          <div className="mt-4 flex justify-center border-t border-border/70 pt-4">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="w-full sm:w-auto gap-1.5">
                  Ver todas as movimentações ({transacoes.length})
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="w-full max-w-[95vw] sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
                <DialogHeader className="flex flex-row items-center justify-between gap-3 pr-8">
                  <DialogTitle>
                    Histórico de Transações ({transacoes.length})
                  </DialogTitle>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setIsEditingModal(!isEditingModal)}
                    title={isEditingModal ? "Concluir edição" : "Modo de edição"}
                    className={cn(
                      "md:hidden",
                      isEditingModal
                        ? "text-primary bg-muted"
                        : "text-muted-foreground"
                    )}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </DialogHeader>

                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    value={modalSearch}
                    onChange={(e) => setModalSearch(e.target.value)}
                    placeholder="Buscar no histórico completo..."
                    className="pl-9 pr-8"
                  />
                  {modalSearch && (
                    <button
                      type="button"
                      onClick={() => setModalSearch("")}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="space-y-6 mt-4">
                  {Object.entries(groupedTransactions).length > 0 ? (
                    Object.entries(groupedTransactions).map(
                      ([month, groupTransacoes]) => (
                        <div key={month} className="space-y-2">
                          <h3 className="font-semibold text-sm uppercase tracking-wider text-primary sticky top-0 bg-background/95 backdrop-blur-sm py-2 z-10 border-b border-border/60">
                            {month}
                          </h3>
                          <TransactionTable
                            transactions={groupTransacoes}
                            isEditing={isEditingModal}
                            onEdit={openEditModal}
                            cards={cards}
                          />
                        </div>
                      )
                    )
                  ) : (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                      Nenhum lançamento encontrado para &ldquo;{modalSearch}&rdquo;.
                    </p>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      <EditTransactionDialog
        transaction={editingTransaction}
        open={!!editingTransaction}
        onOpenChange={(open) => !open && setEditingTransaction(null)}
        onSave={onUpdate}
        onDelete={handleDeleteFromModal}
        cards={cards}
      />

      <DeleteTransactionDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}
