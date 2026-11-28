import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  INVESTMENT_TYPES,
  categoriesForType,
  extractInvestmentType,
  formatInvestmentCategory,
  getCategoryIcon,
  isInvestmentCategory,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Transaction } from "@/types";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  ChevronsUpDown,
  Loader2,
  Plus,
  Trash,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";

interface EditTransactionDialogProps {
  transaction: Transaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, data: Partial<Transaction>) => Promise<void>;
  onDelete: (id: string) => void;
}

export function EditTransactionDialog({
  transaction,
  open,
  onOpenChange,
  onSave,
  onDelete,
}: EditTransactionDialogProps) {
  const [editForm, setEditForm] = useState({
    description: "",
    amount: "",
    category: "",
    date: "",
    type: "expense" as "income" | "expense",
  });
  const [investmentType, setInvestmentType] = useState<string>("");
  const [customInvestmentType, setCustomInvestmentType] = useState("");
  const [catOpen, setCatOpen] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const formatAmountToCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  useEffect(() => {
    if (transaction) {
      const invType = extractInvestmentType(transaction.category);
      const isInv = isInvestmentCategory(transaction.category);
      const isPreset = (INVESTMENT_TYPES as readonly string[]).includes(invType);

      setEditForm({
        description: transaction.description,
        amount: formatAmountToCurrency(Number(transaction.amount)),
        category: isInv ? "Investimento" : transaction.category,
        date: transaction.date.split("T")[0],
        type: transaction.type,
      });

      if (isInv && invType) {
        if (isPreset) {
          setInvestmentType(invType);
          setCustomInvestmentType("");
        } else {
          setInvestmentType("Outro");
          setCustomInvestmentType(invType);
        }
      } else {
        setInvestmentType("");
        setCustomInvestmentType("");
      }
    } else {
      setEditForm({
        description: "",
        amount: "",
        category: "",
        date: "",
        type: "expense",
      });
      setInvestmentType("");
      setCustomInvestmentType("");
    }
    setCatSearch("");
    setCatOpen(false);
  }, [transaction, open]);

  const handleEditAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleanValue = e.target.value.replace(/\D/g, "");
    if (!cleanValue) {
      setEditForm({ ...editForm, amount: "" });
      return;
    }
    const numericValue = Number(cleanValue) / 100;
    const formatted = formatAmountToCurrency(numericValue);
    setEditForm({ ...editForm, amount: formatted });
  };

  const isInvestment = isInvestmentCategory(editForm.category);
  const resolvedInvestmentType =
    investmentType === "Outro"
      ? customInvestmentType.trim()
      : investmentType.trim();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !transaction ||
      !editForm.description.trim() ||
      !editForm.amount ||
      !editForm.category
    ) {
      return;
    }
    const numericAmount = Number(editForm.amount.replace(/\D/g, "")) / 100;
    const finalCategory = isInvestment
      ? formatInvestmentCategory(resolvedInvestmentType)
      : editForm.category;

    setIsSaving(true);
    try {
      await onSave(transaction.id, {
        description: editForm.description.trim(),
        amount: numericAmount,
        category: finalCategory,
        date: editForm.date,
        type: editForm.type,
      });
      onOpenChange(false);
    } catch (error) {
      console.error("Erro ao atualizar", error);
    } finally {
      setIsSaving(false);
    }
  };

  const categoriasDoTipo = categoriesForType(editForm.type);
  const categoriasDisponiveis =
    editForm.category && !categoriasDoTipo.includes(editForm.category)
      ? [editForm.category, ...categoriasDoTipo]
      : categoriasDoTipo;

  const trimmedCatSearch = catSearch.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-w-[460px] max-h-[90vh] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Editar Transação</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 py-1">
          {/* Tipo em abas */}
          <div
            role="radiogroup"
            aria-label="Tipo de transação"
            className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 bg-muted/70 p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={editForm.type === "expense"}
              onClick={() => {
                const valida = categoriesForType("expense").includes(editForm.category);
                setEditForm({
                  ...editForm,
                  type: "expense",
                  category: valida ? editForm.category : "",
                });
              }}
              className={cn(
                "flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-all cursor-pointer",
                editForm.type === "expense"
                  ? "bg-card text-expense shadow-2xs ring-1 ring-expense/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ArrowDownCircle className="h-4 w-4" />
              Saída
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={editForm.type === "income"}
              onClick={() => {
                const valida = categoriesForType("income").includes(editForm.category);
                setEditForm({
                  ...editForm,
                  type: "income",
                  category: valida ? editForm.category : "",
                });
              }}
              className={cn(
                "flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-all cursor-pointer",
                editForm.type === "income"
                  ? "bg-card text-income shadow-2xs ring-1 ring-income/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ArrowUpCircle className="h-4 w-4" />
              Entrada
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-description">Descrição</Label>
            <Input
              id="edit-description"
              value={editForm.description}
              onChange={(e) =>
                setEditForm({ ...editForm, description: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-amount">Valor</Label>
              <Input
                id="edit-amount"
                type="text"
                inputMode="numeric"
                placeholder="R$ 0,00"
                value={editForm.amount}
                onChange={handleEditAmountChange}
                maxLength={18}
                className={cn(
                  "font-semibold tabular-nums",
                  editForm.type === "income" ? "text-income" : "text-expense"
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-date">Data</Label>
              <Input
                id="edit-date"
                type="date"
                value={editForm.date}
                onChange={(e) =>
                  setEditForm({ ...editForm, date: e.target.value })
                }
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5 flex flex-col">
            <Label>Categoria</Label>
            <Popover open={catOpen} onOpenChange={setCatOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={catOpen}
                  className={cn(
                    "w-full justify-between font-normal",
                    !editForm.category && "text-muted-foreground"
                  )}
                >
                  <span className="flex items-center gap-2 truncate">
                    {editForm.category ? (
                      <>
                        <span className="text-muted-foreground">
                          {getCategoryIcon(editForm.category)}
                        </span>
                        <span className="truncate font-medium text-foreground">
                          {editForm.category}
                        </span>
                      </>
                    ) : (
                      "Selecione uma categoria..."
                    )}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0"
                align="start"
              >
                <Command>
                  <CommandInput
                    placeholder="Buscar ou criar categoria..."
                    value={catSearch}
                    onValueChange={setCatSearch}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {trimmedCatSearch ? (
                        <button
                          type="button"
                          className="flex w-full items-center rounded-sm px-2.5 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground cursor-pointer"
                          onClick={() => {
                            setEditForm({ ...editForm, category: trimmedCatSearch });
                            setCatSearch("");
                            setCatOpen(false);
                          }}
                        >
                          <Plus className="mr-2 h-4 w-4 text-primary" />
                          Usar &ldquo;{trimmedCatSearch}&rdquo;
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Nenhuma categoria encontrada.
                        </span>
                      )}
                    </CommandEmpty>
                    <CommandGroup>
                      {categoriasDisponiveis.map((cat) => (
                        <CommandItem
                          key={cat}
                          value={cat}
                          onSelect={() => {
                            setEditForm({ ...editForm, category: cat });
                            setCatSearch("");
                            setCatOpen(false);
                          }}
                        >
                          <span className="mr-2 text-muted-foreground">
                            {getCategoryIcon(cat)}
                          </span>
                          <span className="flex-1 truncate">{cat}</span>
                          <Check
                            className={cn(
                              "ml-2 h-4 w-4 text-primary",
                              editForm.category === cat ? "opacity-100" : "opacity-0"
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {isInvestment && (
            <div className="space-y-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>Tipo de investimento</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...INVESTMENT_TYPES, "Outro"].map((item) => {
                  const active = investmentType === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setInvestmentType(active ? "" : item)
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              {investmentType === "Outro" && (
                <Input
                  placeholder="Ex: LCI/LCA, Cripto, Poupança..."
                  value={customInvestmentType}
                  onChange={(e) => setCustomInvestmentType(e.target.value)}
                  className="h-9 bg-card text-sm"
                />
              )}
            </div>
          )}

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="destructive"
              onClick={() => transaction && onDelete(transaction.id)}
              className="sm:mr-auto"
              disabled={isSaving}
            >
              <Trash className="h-4 w-4 mr-2" />
              Excluir
            </Button>
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  isSaving ||
                  !editForm.description.trim() ||
                  !editForm.amount ||
                  !editForm.category
                }
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar alterações"
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
