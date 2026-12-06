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
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  Pencil,
  Repeat,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { DeleteTransactionDialog } from "./transactions/delete-transaction-dialog";
import { EditTransactionDialog } from "./transactions/edit-transaction-dialog";
import { TransactionTable } from "./transactions/transaction-table";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { Hint } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TransactionListProps {
  transacoes: Transaction[];
  periodLabel?: string;
  onDelete: (id: string) => Promise<void>;
  onUpdate: (id: string, transaction: Partial<Transaction>) => Promise<void>;
  onOpenRecurring?: () => void;
  pendingRecurringCount?: number;
  limit?: number;
  cards?: CreditCard[];
  /** Lançamentos recém-criados, destacados por alguns segundos. */
  highlightIds?: Set<string>;
  /** Ocupa a altura do container e rola por dentro (desktop). */
  fill?: boolean;
}

type TypeFilter = "all" | "expense" | "income";
type SortField = "date" | "amount" | "description";
type SortDir = "asc" | "desc";

const SORT_LABELS: Record<SortField, string> = {
  date: "Data",
  amount: "Valor",
  description: "Descrição",
};

export function TransactionList({
  transacoes,
  periodLabel = "extrato",
  onDelete,
  onUpdate,
  onOpenRecurring,
  pendingRecurringCount = 0,
  limit,
  cards = [],
  highlightIds,
  fill = false,
}: TransactionListProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingModal, setIsEditingModal] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [category, setCategory] = useState<string>("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [sortBy, setSortBy] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [modalSearch, setModalSearch] = useState("");

  // Categorias realmente presentes nos lançamentos, para o seletor de filtro.
  const categories = useMemo(() => {
    const set = new Set(transacoes.map((t) => t.category).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [transacoes]);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const min = minAmount.trim() === "" ? null : Number(minAmount.replace(",", "."));
    const max = maxAmount.trim() === "" ? null : Number(maxAmount.replace(",", "."));

    const result = transacoes.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (category !== "all" && t.category !== category) return false;

      const valor = Number(t.amount);
      if (min !== null && !Number.isNaN(min) && valor < min) return false;
      if (max !== null && !Number.isNaN(max) && valor > max) return false;

      if (!query) return true;
      return (
        t.description.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query) ||
        (t.author?.display_name?.toLowerCase().includes(query) ?? false)
      );
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...result].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "amount") {
        cmp = Number(a.amount) - Number(b.amount);
      } else if (sortBy === "description") {
        cmp = a.description.localeCompare(b.description, "pt-BR");
      } else {
        cmp = parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime();
      }
      return cmp * dir;
    });
  }, [transacoes, search, typeFilter, category, minAmount, maxAmount, sortBy, sortDir]);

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

  const hasActiveFilters =
    search.trim().length > 0 ||
    typeFilter !== "all" ||
    category !== "all" ||
    minAmount.trim() !== "" ||
    maxAmount.trim() !== "" ||
    sortBy !== "date" ||
    sortDir !== "desc";

  // Filtros "extras" (além da busca e do tipo, que têm controle próprio na barra).
  const extraFilterCount =
    (category !== "all" ? 1 : 0) +
    (minAmount.trim() !== "" || maxAmount.trim() !== "" ? 1 : 0);

  // Sem filtros: mantém o resumo (limit) + "Ver todas". Com qualquer filtro/ordenação
  // ativo, mostra todos os resultados correspondentes e esconde o "Ver todas".
  const displayedTransactions =
    hasActiveFilters || !limit
      ? filteredTransactions
      : filteredTransactions.slice(0, limit);
  const showViewAll = !hasActiveFilters && limit && transacoes.length > limit;

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setCategory("all");
    setMinAmount("");
    setMaxAmount("");
    setSortBy("date");
    setSortDir("desc");
  };

  const openEditModal = (t: Transaction) => {
    setEditingTransaction(t);
  };

  const handleDeleteFromModal = (id: string) => {
    setDeleteId(id);
  };

  const onConfirmDelete = async () => {
    if (!deleteId) return;
    try {
      await onDelete(deleteId);
      setEditingTransaction(null);
    } catch {
      // erro já avisado por toast; o modal de edição continua aberto
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className={cn("min-w-0 flex flex-col h-full", fill && "min-h-0")}>
      {/* Cabeçalho da lista */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-foreground">
            Últimas Movimentações
          </h2>
          {transacoes.length > 0 && (
            <Badge variant="muted" size="sm">
              {filteredTransactions.length}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenRecurring && (
            <Hint label="Gerenciar contas fixas mensais">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenRecurring}
                className="h-8 text-xs gap-1.5"
              >
                <Repeat className="h-3.5 w-3.5 text-primary" />
                <span>Fixas</span>
                {pendingRecurringCount > 0 && (
                  <Badge size="xs" className="font-bold">
                    {pendingRecurringCount}
                  </Badge>
                )}
              </Button>
            </Hint>
          )}

          {filteredTransactions.length > 0 && (
            <Hint label="Exportar as movimentações visíveis (CSV)">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  exportTransactionsCsv(filteredTransactions, periodLabel, cards)
                }
                className="h-8 text-xs gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">CSV</span>
              </Button>
            </Hint>
          )}

          <Hint label={isEditing ? "Concluir edição" : "Ativar modo de edição"}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setIsEditing(!isEditing)}
              aria-label={isEditing ? "Concluir edição" : "Ativar modo de edição"}
              className={cn(
                "md:hidden",
                isEditing ? "text-primary bg-muted" : "text-muted-foreground"
              )}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </Hint>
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

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              aria-label="Filtrar por tipo"
              value={typeFilter}
              onValueChange={setTypeFilter}
              className="shrink-0"
              options={[
                { value: "all", label: "Todas" },
                { value: "expense", label: "Saídas" },
                { value: "income", label: "Entradas" },
              ]}
            />

            {/* Ordenação */}
            <div className="flex items-center gap-1">
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortField)}>
                <SelectTrigger size="sm" className="h-8 w-[112px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SORT_LABELS) as SortField[]).map((f) => (
                    <SelectItem key={f} value={f} className="text-xs">
                      {SORT_LABELS[f]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Hint label={sortDir === "desc" ? "Maior → menor" : "Menor → maior"}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="h-8 w-8"
                  aria-label="Inverter ordem"
                  onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                >
                  {sortDir === "desc" ? (
                    <ArrowDown className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                </Button>
              </Hint>
            </div>

            {/* Filtros avançados: categoria + faixa de valor */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Filtros</span>
                  {extraFilterCount > 0 && (
                    <Badge size="xs" className="font-bold">
                      {extraFilterCount}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Categoria</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger size="sm" className="w-full text-xs">
                      <SelectValue placeholder="Todas as categorias" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all" className="text-xs">
                        Todas as categorias
                      </SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c} value={c} className="text-xs">
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Faixa de valor (R$)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      inputMode="decimal"
                      placeholder="Mín"
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      type="number"
                      min={0}
                      inputMode="decimal"
                      placeholder="Máx"
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  disabled={!hasActiveFilters}
                  className="h-8 w-full text-xs text-muted-foreground"
                >
                  <X className="mr-1.5 h-3.5 w-3.5" /> Limpar filtros
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      )}

      <div className={cn("flex-1 flex flex-col min-w-0", fill && "min-h-0")}>
        <div
          className={cn(
            "flex-1 min-w-0",
            fill && "-mx-2 min-h-0 overflow-y-auto px-2 [scrollbar-gutter:stable]"
          )}
        >
          <TransactionTable
            transactions={displayedTransactions}
            isEditing={isEditing}
            onEdit={openEditModal}
            cards={cards}
            highlightIds={highlightIds}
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
                  <Hint label={isEditingModal ? "Concluir edição" : "Modo de edição"}>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setIsEditingModal(!isEditingModal)}
                    aria-label={isEditingModal ? "Concluir edição" : "Modo de edição"}
                      className={cn(
                        "md:hidden",
                        isEditingModal
                          ? "text-primary bg-muted"
                          : "text-muted-foreground"
                      )}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Hint>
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
