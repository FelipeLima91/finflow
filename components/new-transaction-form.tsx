"use client";

import * as React from "react";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { SOLID, isColorKey } from "@/lib/colors";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  CreditCard as CreditCardIcon,
  Layers,
  Loader2,
  Plus,
  Repeat,
  Settings2,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  CATEGORY_ICONS,
  INVESTMENT_TYPES,
  categoriesForType,
  formatInvestmentCategory,
  getCategoryIcon,
  isInvestmentCategory,
} from "@/lib/constants";
import { addMonthsClamped, formatCurrency } from "@/lib/period";
import {
  formatShortDate,
  invoiceClosingDate,
  invoiceDueDate,
  personName,
} from "@/lib/credit-card";
import { Button } from "@/components/ui/button";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { CreditCard, Profile, RecurringTemplate, Transaction } from "@/types";
import { Hint } from "@/components/ui/tooltip";

interface NewTransactionFormProps {
  /** "drawer": dentro do painel do celular (sem o cabeçalho próprio). */
  variant?: "card" | "drawer";
  /** Chamado depois de salvar com sucesso, com título e resumo para o toast. */
  onSaved?: (label: string, description: string) => void;
  /** Cartões cadastrados. Vazio = só aparece o atalho para cadastrar. */
  cards?: CreditCard[];
  /** Abre o gerenciador de cartões. */
  onManageCards?: () => void;
  /** Pessoas da conta (para mostrar o dono de cada cartão). */
  members?: Profile[];
  /** Quanto do limite de cada cartão já está ocupado (id → valor). */
  cardUsed?: Record<string, number>;
  onSave: (dados: Omit<Transaction, "id">) => Promise<void>;
  onSaveMany?: (dados: Omit<Transaction, "id">[]) => Promise<void>;
  onSaveRecurring?: (
    template: Omit<RecurringTemplate, "id" | "active">
  ) => Promise<void>;
}

const QUICK_EXPENSE_CATEGORIES = [
  "Mercado",
  "Alimentação",
  "Casa",
  "Transporte",
  "Investimento",
];

const QUICK_INCOME_CATEGORIES = [
  "Salário",
  "Freelance",
  "Reembolso",
  "Investimento",
];

/** "YYYY-MM-DD" de hoje, em horário LOCAL (toISOString() converteria pra UTC). */
function todayLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function NewTransactionForm({
  variant = "card",
  onSaved,
  cards = [],
  onManageCards,
  cardUsed = {},
  members = [],
  onSave,
  onSaveMany,
  onSaveRecurring,
}: NewTransactionFormProps) {
  const [amount, setAmount] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState("");
  const [inputValue, setInputValue] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [type, setType] = React.useState<"entrada" | "saida">("saida");
  const [date, setDate] = React.useState(todayLocal());
  const [installments, setInstallments] = React.useState(1);
  const [isRecurring, setIsRecurring] = React.useState(false);
  // Forma de pagamento da saída. Fica selecionada entre lançamentos — facilita
  // registrar várias compras da fatura em sequência.
  const [paymentMode, setPaymentMode] = React.useState<"conta" | "credito">("conta");
  const [cardId, setCardId] = React.useState<string | null>(null);

  // Campos específicos quando a categoria é Investimento
  const [investmentType, setInvestmentType] = React.useState<string>("CDB");
  const [customInvestmentType, setCustomInvestmentType] = React.useState("");
  const [investmentAsset, setInvestmentAsset] = React.useState("");

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);
  // Texto do botão no estado de sucesso ("Saída lançada!")
  const [savedLabel, setSavedLabel] = React.useState("");
  const savedTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
  }, []);

  const activeCategories = categoriesForType(
    type === "entrada" ? "income" : "expense"
  );
  const quickChips =
    type === "entrada" ? QUICK_INCOME_CATEGORIES : QUICK_EXPENSE_CATEGORIES;

  const isInvestment = isInvestmentCategory(category);
  // Cartão só vale para saída no crédito; sem escolha explícita (ou se o
  // escolhido foi removido), usa o primeiro cadastrado.
  const isCredit = type === "saida" && paymentMode === "credito";
  const selectedCard = isCredit
    ? cards.find((c) => c.id === cardId) ?? cards[0] ?? null
    : null;
  const cardLimit = selectedCard?.credit_limit ? Number(selectedCard.credit_limit) : null;
  const cardAvailable =
    selectedCard && cardLimit !== null
      ? cardLimit - (cardUsed[selectedCard.id] ?? 0)
      : null;
  const resolvedInvestmentType =
    investmentType === "Outro"
      ? customInvestmentType.trim()
      : investmentType.trim();

  const handleTypeChange = (next: "entrada" | "saida") => {
    setType(next);
    if (next === "entrada") {
      setInstallments(1);
    }
    const nextCategories = categoriesForType(
      next === "entrada" ? "income" : "expense"
    );
    if (category && !nextCategories.includes(category)) {
      setCategory("");
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanValue = value.replace(/\D/g, "");

    if (!cleanValue) {
      setAmount("");
      return;
    }

    const numericValue = Number(cleanValue) / 100;
    const formatted = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(numericValue);

    setAmount(formatted);
  };

  const numericAmount = amount ? Number(amount.replace(/\D/g, "")) / 100 : 0;
  const installmentAmount =
    installments > 1 && numericAmount > 0
      ? Math.round((numericAmount / installments) * 100) / 100
      : numericAmount;

  // Prévia de quando a compra sai da conta
  const invoicePreview = selectedCard
    ? {
        firstDue: invoiceDueDate(date, selectedCard, 0),
        lastDue: invoiceDueDate(date, selectedCard, installments - 1),
        closing: invoiceClosingDate(invoiceDueDate(date, selectedCard, 0), selectedCard),
      }
    : null;

  const hasValidDescription = isInvestment
    ? Boolean(
        description.trim() ||
          investmentAsset.trim() ||
          resolvedInvestmentType
      )
    : Boolean(description.trim());

  const isInvestmentTypeValid =
    !isInvestment ||
    investmentType !== "Outro" ||
    Boolean(customInvestmentType.trim());

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (
      !hasValidDescription ||
      numericAmount <= 0 ||
      !category ||
      !isInvestmentTypeValid ||
      (isCredit && !selectedCard)
    ) {
      return;
    }

    setIsSubmitting(true);

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    const localDate = `${date}T${time}`;
    const dbType = type === "entrada" ? "income" : "expense";

    const finalCategory = isInvestment
      ? formatInvestmentCategory(resolvedInvestmentType)
      : category;

    let finalDescription = description.trim();
    if (isInvestment) {
      const asset = investmentAsset.trim();
      if (finalDescription && asset && finalDescription.toLowerCase() !== asset.toLowerCase()) {
        finalDescription = `${finalDescription} — ${asset}`;
      } else if (!finalDescription && asset) {
        finalDescription = asset;
      } else if (!finalDescription) {
        finalDescription =
          dbType === "income"
            ? `Resgate ${resolvedInvestmentType || "Investimento"}`
            : `Aporte ${resolvedInvestmentType || "Investimento"}`;
      }
    }

    try {
      if (installments > 1 && dbType === "expense" && onSaveMany) {
        const baseParcel = Math.floor((numericAmount / installments) * 100) / 100;
        const remainder =
          Math.round((numericAmount - baseParcel * installments) * 100) / 100;

        const items: Omit<Transaction, "id">[] = Array.from(
          { length: installments },
          (_, i) => ({
            description: `${finalDescription} (${i + 1}/${installments})`,
            amount:
              i === 0 ? Number((baseParcel + remainder).toFixed(2)) : baseParcel,
            category: finalCategory,
            type: dbType,
            date: addMonthsClamped(localDate, i),
            // Parcela i cai i faturas depois da primeira
            ...(selectedCard && {
              card_id: selectedCard.id,
              card_due_date: invoiceDueDate(date, selectedCard, i),
            }),
          })
        );
        await onSaveMany(items);
      } else {
        await onSave({
          description: finalDescription,
          amount: numericAmount,
          category: finalCategory,
          type: dbType,
          date: localDate,
          ...(selectedCard && {
            card_id: selectedCard.id,
            card_due_date: invoiceDueDate(date, selectedCard, 0),
          }),
        });

        if (isRecurring && !selectedCard && onSaveRecurring) {
          const day = Number(date.split("-")[2]) || 5;
          await onSaveRecurring({
            description: finalDescription,
            amount: numericAmount,
            category: finalCategory,
            type: dbType,
            day_of_month: day,
          });
        }
      }

      setDescription("");
      setAmount("");
      setCategory("");
      setInputValue("");
      setType("saida");
      setDate(todayLocal());
      setInstallments(1);
      setIsRecurring(false);
      setInvestmentType("CDB");
      setCustomInvestmentType("");
      setInvestmentAsset("");
      const isInstallments = installments > 1 && dbType === "expense";
      setSavedLabel(
        isInstallments
          ? `Lançado em ${installments}x!`
          : dbType === "income"
          ? "Entrada lançada!"
          : "Saída lançada!"
      );
      setJustSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setJustSaved(false), 2600);
      onSaved?.(
        isInstallments
          ? `Lançado em ${installments}x`
          : dbType === "income"
          ? "Entrada adicionada"
          : "Saída adicionada",
        [
          finalDescription,
          formatCurrency(numericAmount),
          selectedCard ? `Cartão ${selectedCard.name}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      );
    } catch {
      // O erro já foi avisado (toast) por quem salvou; mantém os campos
      // preenchidos para a pessoa tentar de novo.
    } finally {
      setIsSubmitting(false);
    }
  }

  const trimmedInput = inputValue.trim();

  return (
    <div className="h-fit min-w-0">
      {variant === "card" && (
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Lançamento rápido
          </h2>
          <p className="text-xs text-muted-foreground">
            Registre uma entrada ou despesa
          </p>
        </div>
      </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Seletor de tipo com preenchimento semântico */}
        <SegmentedControl
          aria-label="Tipo de transação"
          value={type}
          onValueChange={handleTypeChange}
          className="grid w-full grid-cols-2 gap-1.5 rounded-xl p-1"
          itemClassName="gap-2 rounded-lg px-3 py-2 text-sm font-semibold"
          options={[
            {
              value: "saida",
              label: (
                <>
                  <ArrowDownCircle className="h-4 w-4" />
                  Saída
                </>
              ),
              className:
                "data-[state=on]:bg-expense data-[state=on]:text-expense-foreground data-[state=on]:shadow-xs",
            },
            {
              value: "entrada",
              label: (
                <>
                  <ArrowUpCircle className="h-4 w-4" />
                  Entrada
                </>
              ),
              className:
                "data-[state=on]:bg-income data-[state=on]:text-income-foreground data-[state=on]:shadow-xs",
            },
          ]}
        />

        {/* Valor em destaque */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="valor">
              {installments > 1 ? "Valor total da compra" : "Valor"}
            </Label>
            {installments > 1 && numericAmount > 0 && (
              <span className="text-[11px] font-medium text-primary tabular-nums">
                {installments}x de {formatCurrency(installmentAmount)}
              </span>
            )}
          </div>
          <Input
            id="valor"
            type="text"
            inputMode="numeric"
            placeholder="R$ 0,00"
            value={amount || ""}
            onChange={handleAmountChange}
            maxLength={18}
            className={cn(
              "h-11 text-lg font-bold tabular-nums",
              amount && (type === "entrada" ? "text-income" : "text-expense")
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="descricao">
              Descrição{isInvestment ? " (opcional)" : ""}
            </Label>
            <Input
              id="descricao"
              placeholder={
                isInvestment
                  ? "Ex: Aporte mensal..."
                  : type === "saida"
                  ? "Ex: Mercado, Luz..."
                  : "Ex: Salário..."
              }
              value={description || ""}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="data">Data</Label>
            <DatePicker
              id="data"
              value={date}
              max={todayLocal()}
              onChange={setDate}
            />
          </div>
        </div>

        <div className="space-y-2 flex flex-col">
          <Label>Categoria</Label>

          {/* Atalhos rápidos em 1 clique */}
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => {
              const selected = category === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setCategory(chip)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer [&_svg]:h-3 [&_svg]:w-3",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {CATEGORY_ICONS[chip]}
                  {chip}
                </button>
              );
            })}
          </div>

          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className={cn(
                  "w-full justify-between font-normal",
                  !category && "text-muted-foreground"
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  {category ? (
                    <>
                      <span className="text-muted-foreground">
                        {getCategoryIcon(category)}
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {category}
                      </span>
                    </>
                  ) : (
                    "Ou busque todas as categorias..."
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
                  value={inputValue}
                  onValueChange={setInputValue}
                />
                <CommandList>
                  <CommandEmpty>
                    {trimmedInput ? (
                      <button
                        type="button"
                        className="flex w-full items-center rounded-sm px-2.5 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground cursor-pointer"
                        onClick={() => {
                          setCategory(trimmedInput);
                          setInputValue("");
                          setOpen(false);
                        }}
                      >
                        <Plus className="mr-2 h-4 w-4 text-primary" />
                        Criar &ldquo;{trimmedInput}&rdquo;
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Digite para buscar ou criar...
                      </span>
                    )}
                  </CommandEmpty>
                  <CommandGroup>
                    {activeCategories.map((item) => (
                      <CommandItem
                        key={item}
                        value={item}
                        onSelect={() => {
                          setCategory(item);
                          setInputValue("");
                          setOpen(false);
                        }}
                      >
                        <span className="mr-2 text-muted-foreground">
                          {getCategoryIcon(item)}
                        </span>
                        <span className="flex-1 truncate">{item}</span>
                        <Check
                          className={cn(
                            "ml-2 h-4 w-4 text-primary",
                            category === item ? "opacity-100" : "opacity-0"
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

        {/* Sub-painel dedicado quando a categoria é Investimento */}
        {isInvestment && (
          <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5 animate-in fade-in">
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
                    onClick={() => setInvestmentType(item)}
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
              <div className="space-y-1">
                <Label htmlFor="custom-inv-type" className="text-xs">
                  Qual tipo de investimento?
                </Label>
                <Input
                  id="custom-inv-type"
                  placeholder="Ex: LCI/LCA, Cripto, Poupança, Debênture..."
                  value={customInvestmentType}
                  onChange={(e) => setCustomInvestmentType(e.target.value)}
                  className="h-9 bg-card text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="inv-asset" className="text-xs">
                Ativo / Instituição (para preencher)
              </Label>
              <Input
                id="inv-asset"
                placeholder={
                  investmentType === "CDB"
                    ? "Ex: CDB Inter 110% CDI, Nubank..."
                    : investmentType === "Tesouro Direto"
                    ? "Ex: Tesouro Selic 2029, IPCA+ 2035..."
                    : investmentType === "Ações"
                    ? "Ex: ITUB4, PETR4, WEGE3..."
                    : investmentType === "FII"
                    ? "Ex: MXRF11, HGLG11, XPML11..."
                    : "Ex: Bitcoin, LCI Banco do Brasil..."
                }
                value={investmentAsset}
                onChange={(e) => setInvestmentAsset(e.target.value)}
                className="h-9 bg-card text-sm"
              />
            </div>
          </div>
        )}

        {/* Forma de pagamento (só saída): Conta ou Crédito — os cartões só aparecem no Crédito */}
        {type === "saida" && (cards.length > 0 || onManageCards) && (
          <div className="space-y-2">
            <Label>Pagamento</Label>
            <SegmentedControl
              aria-label="Forma de pagamento"
              value={isCredit ? "credito" : "conta"}
              onValueChange={(mode) => {
                setPaymentMode(mode);
                if (mode === "credito") setIsRecurring(false);
              }}
              className="grid w-full grid-cols-2 gap-1.5 rounded-xl p-1"
              itemClassName="py-1.5 font-semibold [&_svg]:h-3.5 [&_svg]:w-3.5 data-[state=on]:text-primary data-[state=on]:ring-1 data-[state=on]:ring-primary/20 data-[state=on]:shadow-xs"
              options={[
                {
                  value: "conta",
                  label: (
                    <>
                      <Wallet /> Conta / Pix
                    </>
                  ),
                },
                {
                  value: "credito",
                  label: (
                    <>
                      <CreditCardIcon /> Crédito
                    </>
                  ),
                },
              ]}
            />

            {isCredit && (
              <div className="space-y-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3 animate-in fade-in">
                {cards.length === 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Nenhum cartão cadastrado.
                    </p>
                    {onManageCards && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onManageCards}
                        className="h-7 bg-card text-xs"
                      >
                        <Plus className="mr-1 h-3 w-3" /> Cadastrar cartão
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap gap-1.5">
                        {cards.map((card) => {
                          const active = selectedCard?.id === card.id;
                          const owner = members.find((m) => m.id === card.owner_id);
                          const ownerFirstName = owner
                            ? personName(owner).split(/\s+/)[0]
                            : null;
                          return (
                            <button
                              key={card.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setCardId(card.id)}
                              className={cn(
                                "inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                                active
                                  ? cn(
                                      "border-transparent text-white shadow-2xs",
                                      isColorKey(card.color) ? SOLID[card.color] : "bg-primary"
                                    )
                                  : "border-border bg-card text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {!active && (
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    isColorKey(card.color) ? SOLID[card.color] : "bg-primary"
                                  )}
                                />
                              )}
                              {card.name}
                              {ownerFirstName && (
                                <span className={cn("font-normal", active ? "opacity-80" : "opacity-70")}>
                                  {" "}
                                  · {ownerFirstName}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {onManageCards && (
                        <Hint label="Configurar cartões">
                          <button
                            type="button"
                            onClick={onManageCards}
                            aria-label="Configurar cartões"
                            className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-card hover:text-primary cursor-pointer"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                          </button>
                        </Hint>
                      )}
                    </div>

                    {invoicePreview && (
                      <p className="text-[11px] leading-snug text-primary">
                        {installments > 1 ? (
                          <>
                            Sai da conta em {installments} faturas: de{" "}
                            <strong className="tabular-nums">
                              {formatShortDate(invoicePreview.firstDue)}
                            </strong>{" "}
                            a{" "}
                            <strong className="tabular-nums">
                              {formatShortDate(invoicePreview.lastDue)}
                            </strong>
                            .
                          </>
                        ) : (
                          <>
                            Cai na fatura que vira em{" "}
                            <strong className="tabular-nums">
                              {formatShortDate(invoicePreview.closing)}
                            </strong>{" "}
                            e sai da conta em{" "}
                            <strong className="tabular-nums">
                              {formatShortDate(invoicePreview.firstDue)}
                            </strong>
                            .
                          </>
                        )}
                      </p>
                    )}

                    {cardAvailable !== null && (
                      <p
                        className={cn(
                          "text-[11px] tabular-nums",
                          numericAmount > cardAvailable
                            ? "font-semibold text-expense"
                            : "text-muted-foreground"
                        )}
                      >
                        {numericAmount > cardAvailable
                          ? `Passa do limite disponível (${formatCurrency(cardAvailable)})`
                          : `Limite disponível: ${formatCurrency(cardAvailable)}`}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Opções extras: Parcelamento (saída) e Fixa mensal */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {type === "saida" && onSaveMany && (
            <Select
              value={String(installments)}
              onValueChange={(v) => {
                const val = Number(v);
                setInstallments(val);
                if (val > 1) setIsRecurring(false);
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Número de parcelas"
                className="h-8 gap-1.5 rounded-lg border-border/70 bg-muted/40 px-2.5 text-xs text-muted-foreground shadow-none dark:bg-muted/40"
              >
                <Layers className="h-3.5 w-3.5 text-primary" />
                <span>Parcelas:</span>
                <span className="font-semibold text-foreground">
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">À vista (1x)</SelectItem>
                {[2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}x
                    {numericAmount > 0 && (
                      <span className="text-muted-foreground font-normal">
                        {" "}de {formatCurrency(Math.round((numericAmount / n) * 100) / 100)}
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {installments === 1 && !selectedCard && onSaveRecurring && (
            <button
              type="button"
              onClick={() => setIsRecurring((prev) => !prev)}
              aria-pressed={isRecurring}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                isRecurring
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
              )}
            >
              <Repeat className="h-3.5 w-3.5" />
              Fixa mensal
            </button>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={
            isSubmitting ||
            !hasValidDescription ||
            numericAmount <= 0 ||
            !category ||
            !isInvestmentTypeValid ||
            (isCredit && !selectedCard)
          }
          className={cn(
            "w-full transition-all duration-300",
            justSaved &&
              "bg-income text-income-foreground hover:bg-income disabled:opacity-100 animate-in zoom-in-95"
          )}
          aria-live="polite"
        >
          {justSaved ? (
            <>
              <CheckCircle2 className="mr-2 h-5 w-5 animate-in zoom-in-50 duration-300" />
              {savedLabel}
            </>
          ) : isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              {installments > 1
                ? `Lançar em ${installments}x`
                : type === "entrada"
                ? "Adicionar entrada"
                : "Adicionar saída"}
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
