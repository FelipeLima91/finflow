"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Loader2,
  Pencil,
  Plus,
  Trash,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/period";
import {
  Invoice,
  InvoiceStatus,
  cardOutstanding,
  formatShortDate,
  invoicesForCard,
  personName,
  todayKey,
} from "@/lib/credit-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { AuthorBadge } from "@/components/transactions/author-badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ColorPicker } from "@/components/color-picker";
import { SOLID, cardTone, isColorKey, type ColorKey } from "@/lib/colors";
import { CreditCard, Profile, Transaction } from "@/types";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface CreditCardsPanelProps {
  cards: CreditCard[];
  /** Pessoas da conta conjunta (para o dono de cada cartão). Vazio no modo visitante. */
  members?: Profile[];
  /** Todas as transações (sem filtro de período): faturas atravessam meses. */
  transacoes: Transaction[];
  manageOpen: boolean;
  onManageOpenChange: (open: boolean) => void;
  onCreate: (card: Omit<CreditCard, "id">) => Promise<void>;
  onUpdate: (id: string, card: Omit<CreditCard, "id">) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  paga: "Vencida",
  fechada: "Fechada",
  aberta: "Aberta",
  futura: "Futura",
};

const STATUS_VARIANT: Record<InvoiceStatus, "muted" | "expense" | "info"> = {
  paga: "muted",
  fechada: "expense",
  aberta: "info",
  futura: "muted",
};

export function CreditCardsPanel({
  cards,
  members = [],
  transacoes,
  manageOpen,
  onManageOpenChange,
  onCreate,
  onUpdate,
  onDelete,
}: CreditCardsPanelProps) {
  const today = todayKey();
  const [detail, setDetail] = useState<{
    cardId: string;
    dueDate: string;
  } | null>(null);

  const summaries = useMemo(
    () =>
      cards.map((card) => {
        const invoices = invoicesForCard(transacoes, card, today);
        const pending = invoices.filter((i) => i.status !== "paga");
        const next = pending[0] ?? null;
        const later = pending.slice(1).reduce((acc, i) => acc + i.total, 0);
        const used = cardOutstanding(transacoes, card.id, today);
        return { card, invoices, next, later, used };
      }),
    [cards, transacoes, today],
  );

  // Agrupa por dono (Felipe, Patricia...). Cartões sem dono ficam no fim.
  const groups = useMemo(() => {
    const memberById = new Map(members.map((m) => [m.id, m]));
    const map = new Map<
      string,
      { owner: Profile | null; items: typeof summaries }
    >();
    for (const s of summaries) {
      const owner = s.card.owner_id
        ? (memberById.get(s.card.owner_id) ?? null)
        : null;
      const key = owner?.id ?? "__sem_dono__";
      const group = map.get(key) ?? { owner, items: [] };
      group.items.push(s);
      map.set(key, group);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.owner && !b.owner
        ? -1
        : !a.owner && b.owner
          ? 1
          : personName(a.owner).localeCompare(personName(b.owner)),
    );
  }, [summaries, members]);
  const showGroups = groups.some((g) => g.owner);

  const totalPending = summaries.reduce(
    (acc, s) => acc + (s.next?.total ?? 0) + s.later,
    0,
  );

  const detailSummary = detail
    ? (summaries.find((s) => s.card.id === detail.cardId) ?? null)
    : null;

  return (
    <>
      <div className="surface-card rounded-2xl p-5 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <CreditCardIcon className="h-4 w-4 shrink-0 text-primary" />
            <h2 className="whitespace-nowrap text-base font-semibold text-foreground">
              Cartões
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onManageOpenChange(true)}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-primary"
          >
            {cards.length === 0 ? (
              <>
                <Plus className="mr-1 h-3 w-3" /> Cadastrar
              </>
            ) : (
              <>
                <Pencil className="mr-1 h-3 w-3" /> Gerenciar
              </>
            )}
          </Button>
        </div>

        {cards.length === 0 ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Cadastre seu cartão com o dia da virada, o dia de pagar a fatura e o
            limite. As compras no crédito entram no relatório no dia da compra,
            mas só saem do saldo no vencimento da fatura.
          </p>
        ) : (
          <>
            <div className="space-y-4">
              {groups.map((group) => {
                const groupPending = group.items.reduce(
                  (acc, s) => acc + (s.next?.total ?? 0) + s.later,
                  0,
                );
                return (
                  <div
                    key={group.owner?.id ?? "sem-dono"}
                    className="space-y-2"
                  >
                    {showGroups && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {group.owner && (
                            <AuthorBadge author={group.owner} size="sm" />
                          )}
                          <span className="truncate text-xs font-semibold text-foreground">
                            {group.owner ? personName(group.owner) : "Sem dono"}
                          </span>
                        </div>
                        {groupPending > 0 && (
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                            a pagar{" "}
                            <strong className="font-semibold text-foreground">
                              {formatCurrency(groupPending)}
                            </strong>
                          </span>
                        )}
                      </div>
                    )}
                    <ul className="space-y-2.5">
                      {group.items.map(
                        ({ card, next, later, invoices, used }) => (
                          <li key={card.id}>
                            <button
                              type="button"
                              onClick={() =>
                                setDetail({
                                  cardId: card.id,
                                  dueDate:
                                    next?.dueDate ??
                                    invoices[invoices.length - 1]?.dueDate ??
                                    "",
                                })
                              }
                              disabled={invoices.length === 0}
                              className="group w-full rounded-xl border border-border/70 bg-muted/30 p-3 text-left transition-colors enabled:hover:border-primary/30 enabled:hover:bg-muted/60 enabled:cursor-pointer disabled:cursor-default"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    "inline-flex min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-sm font-semibold ring-1 ring-inset",
                                    cardTone(card.color),
                                  )}
                                >
                                  <CreditCardIcon className="h-3.5 w-3.5 shrink-0" />
                                  <span className="truncate">{card.name}</span>
                                </span>
                                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                  vira {card.closing_day} · paga {card.due_day}
                                </span>
                              </div>

                              {next ? (
                                <div className="mt-2 flex items-end justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                      <Badge
                                        variant={STATUS_VARIANT[next.status]}
                                        size="xs"
                                        className="font-semibold"
                                      >
                                        {STATUS_LABEL[next.status]}
                                      </Badge>
                                      <span className="tabular-nums">
                                        vence {formatShortDate(next.dueDate)}
                                      </span>
                                    </div>
                                    <div className="mt-1 text-lg font-bold tabular-nums text-foreground">
                                      {formatCurrency(next.total)}
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1 text-right text-[11px] text-muted-foreground">
                                    {later > 0 && (
                                      <span className="tabular-nums">
                                        + {formatCurrency(later)} depois
                                      </span>
                                    )}
                                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                                  </div>
                                </div>
                              ) : (
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                  Nenhuma fatura a pagar.
                                </p>
                              )}

                              {card.credit_limit ? (
                                <LimitBar
                                  used={used}
                                  limit={Number(card.credit_limit)}
                                />
                              ) : null}
                            </button>
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                );
              })}
            </div>

            {totalPending > 0 && (
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                <span className="text-muted-foreground">
                  Total a pagar nos cartões
                </span>
                <span className="font-semibold tabular-nums text-expense">
                  {formatCurrency(totalPending)}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <InvoiceDialog
        open={Boolean(detailSummary)}
        onOpenChange={(open) => !open && setDetail(null)}
        card={detailSummary?.card ?? null}
        invoices={detailSummary?.invoices ?? []}
        dueDate={detail?.dueDate ?? ""}
        onSelectDueDate={(dueDate) =>
          setDetail((prev) => (prev ? { ...prev, dueDate } : prev))
        }
        cards={cards}
      />

      <ManageCardsDialog
        open={manageOpen}
        onOpenChange={onManageOpenChange}
        cards={cards}
        members={members}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />
    </>
  );
}

function LimitBar({ used, limit }: { used: number; limit: number }) {
  const pct = Math.min(100, (used / limit) * 100);
  const available = limit - used;
  return (
    <div className="mt-2.5 space-y-1">
      <Progress
        value={pct}
        aria-label={`Limite usado: ${Math.round(pct)}%`}
        indicatorClassName={
          pct >= 100 ? "bg-expense" : pct >= 80 ? "bg-amber-500" : "bg-primary"
        }
      />
      <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-muted-foreground">
        <span>
          Disponível{" "}
          <strong
            className={cn(
              "font-semibold",
              available < 0 ? "text-expense" : "text-foreground",
            )}
          >
            {formatCurrency(available)}
          </strong>
        </span>
        <span>de {formatCurrency(limit)}</span>
      </div>
    </div>
  );
}

// --- Detalhe da fatura --------------------------------------------------------

function InvoiceDialog({
  open,
  onOpenChange,
  card,
  invoices,
  dueDate,
  onSelectDueDate,
  cards,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CreditCard | null;
  invoices: Invoice[];
  dueDate: string;
  onSelectDueDate: (dueDate: string) => void;
  cards: CreditCard[];
}) {
  const index = invoices.findIndex((i) => i.dueDate === dueDate);
  const invoice: Invoice | null = index >= 0 ? invoices[index] : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-[620px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCardIcon className="h-5 w-5 text-primary" />
            Fatura · {card?.name}
          </DialogTitle>
        </DialogHeader>

        {invoice ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/30 p-2">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Fatura anterior"
                disabled={index <= 0}
                onClick={() => onSelectDueDate(invoices[index - 1].dueDate)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="min-w-0 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Badge
                    variant={STATUS_VARIANT[invoice.status]}
                    size="xs"
                    className="font-semibold"
                  >
                    {STATUS_LABEL[invoice.status]}
                  </Badge>
                  <span className="tabular-nums">
                    fecha {formatShortDate(invoice.closingDate)} · vence{" "}
                    {formatShortDate(invoice.dueDate)}
                  </span>
                </div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                  {formatCurrency(invoice.total)}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Próxima fatura"
                disabled={index >= invoices.length - 1}
                onClick={() => onSelectDueDate(invoices[index + 1].dueDate)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              {invoice.items.length}{" "}
              {invoice.items.length === 1 ? "lançamento" : "lançamentos"}.
              Confira com a fatura do banco — para corrigir algo, edite o
              lançamento na lista de movimentações.
            </p>

            <TransactionTable
              transactions={invoice.items}
              isEditing={false}
              onEdit={() => {}}
              cards={cards}
              readOnly
            />
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma compra neste cartão ainda.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

// --- Cadastro de cartões ----------------------------------------------------

function ManageCardsDialog({
  open,
  onOpenChange,
  cards,
  members,
  onCreate,
  onUpdate,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards: CreditCard[];
  members: Profile[];
  onCreate: (card: Omit<CreditCard, "id">) => Promise<void>;
  onUpdate: (id: string, card: Omit<CreditCard, "id">) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [closingDay, setClosingDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [limit, setLimit] = useState("");
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [colorInput, setColorInput] = useState<ColorKey | null>(null);
  const memberById = new Map(members.map((m) => [m.id, m]));
  // Com 2+ pessoas, o dono é obrigatório (as compras contam para ele no "Por pessoa")
  const ownerRequired = members.length >= 2;
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const closing = Number(closingDay);
  const due = Number(dueDay);
  const validDay = (n: number) => Number.isInteger(n) && n >= 1 && n <= 31;
  const isValid =
    name.trim().length > 0 &&
    validDay(closing) &&
    validDay(due) &&
    (!ownerRequired || Boolean(ownerId));

  function resetForm() {
    setEditingId(null);
    setName("");
    setClosingDay("");
    setDueDay("");
    setLimit("");
    setOwnerId(null);
    setColorInput(null);
    setError(null);
  }

  function startEdit(card: CreditCard) {
    setEditingId(card.id);
    setName(card.name);
    setClosingDay(String(card.closing_day));
    setDueDay(String(card.due_day));
    setLimit(
      card.credit_limit ? formatCurrency(Number(card.credit_limit)) : "",
    );
    setOwnerId(card.owner_id ?? null);
    setColorInput(isColorKey(card.color) ? card.color : null);
    setConfirmDeleteId(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    setSaving(true);
    setError(null);
    const limitValue = Number(limit.replace(/\D/g, "")) / 100;
    const payload = {
      name: name.trim(),
      closing_day: closing,
      due_day: due,
      credit_limit: limitValue > 0 ? limitValue : null,
      // No modo visitante não há membros: não envia o campo
      ...(members.length > 0 && { owner_id: ownerId }),
      color: colorInput,
    };
    try {
      if (editingId) await onUpdate(editingId, payload);
      else await onCreate(payload);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar o cartão");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setSaving(true);
    setError(null);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover o cartão");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          resetForm();
          setConfirmDeleteId(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[95vw] max-w-[460px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCardIcon className="h-5 w-5 text-primary" />
            Configurar cartões
          </DialogTitle>
        </DialogHeader>

        {cards.length > 0 && (
          <ul className="divide-y divide-border/50 rounded-xl border border-border/70">
            {cards.map((card) => (
              <li
                key={card.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-8 w-1.5 shrink-0 rounded-full",
                      isColorKey(card.color) ? SOLID[card.color] : "bg-primary",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {card.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {card.owner_id && memberById.get(card.owner_id)
                        ? `${personName(memberById.get(card.owner_id))} · `
                        : ""}
                      Vira dia {card.closing_day} · paga dia {card.due_day}
                      {card.credit_limit
                        ? ` · limite ${formatCurrency(Number(card.credit_limit))}`
                        : ""}
                    </p>
                  </div>
                </div>
                {confirmDeleteId === card.id ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={saving}
                      onClick={() => handleDelete(card.id)}
                    >
                      Remover
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Cancelar"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar ${card.name}`}
                      onClick={() => startEdit(card)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remover ${card.name}`}
                      className="hover:text-expense"
                      onClick={() => setConfirmDeleteId(card.id)}
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {confirmDeleteId && (
          <p className="text-[11px] text-muted-foreground">
            As compras já lançadas nesse cartão continuam no histórico e saindo
            do saldo na data da fatura.
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-3.5"
        >
          <p className="text-xs font-semibold text-foreground">
            {editingId ? "Editar cartão" : "Novo cartão"}
          </p>
          <div className="space-y-1">
            <Label htmlFor="card-name" className="text-xs">
              Nome
            </Label>
            <Input
              id="card-name"
              placeholder="Ex: Nubank, Itaú Black..."
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 bg-card text-sm"
            />
          </div>
          {members.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs">De quem é o cartão?</Label>
              <ToggleGroup
                type="single"
                value={ownerId ?? ""}
                onValueChange={(v) => v && setOwnerId(v)}
                aria-label="Dono do cartão"
                className="flex flex-wrap gap-1.5"
              >
                {members.map((m) => (
                  <ToggleGroupItem
                    key={m.id}
                    value={m.id}
                    className="h-auto gap-1.5 rounded-full border border-border bg-card py-0.5 pl-0.5 pr-2.5 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
                  >
                    <AuthorBadge author={m} size="sm" withTooltip={false} />
                    {personName(m)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-xs">Cor da etiqueta</Label>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                  cardTone(colorInput),
                )}
              >
                <CreditCardIcon className="h-3 w-3" />
                {name.trim() || "Cartão"}
              </span>
              <ColorPicker
                aria-label="Cor da etiqueta do cartão"
                value={colorInput}
                onChange={setColorInput}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="card-closing" className="text-xs">
                Dia da virada
              </Label>
              <Input
                id="card-closing"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                placeholder="Ex: 3"
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="h-9 bg-card text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="card-due" className="text-xs">
                Dia de pagar a fatura
              </Label>
              <Input
                id="card-due"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                placeholder="Ex: 10"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="h-9 bg-card text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="card-limit" className="text-xs">
              Limite{" "}
              <span className="font-normal text-muted-foreground">
                (opcional)
              </span>
            </Label>
            <Input
              id="card-limit"
              type="text"
              inputMode="numeric"
              placeholder="R$ 0,00"
              maxLength={18}
              value={limit}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, "");
                setLimit(clean ? formatCurrency(Number(clean) / 100) : "");
              }}
              className="h-9 bg-card text-sm tabular-nums"
            />
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Compras a partir do dia da virada vão para a fatura seguinte.
            {editingId &&
              " Mudar os dias vale para os próximos lançamentos; os já feitos mantêm a fatura."}
          </p>

          {error && <p className="text-xs font-medium text-expense">{error}</p>}

          <div className="flex justify-end gap-2">
            {editingId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetForm}
              >
                Cancelar
              </Button>
            )}
            <Button type="submit" size="sm" disabled={!isValid || saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-3.5 w-3.5" />
              )}
              {editingId ? "Salvar" : "Adicionar cartão"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
