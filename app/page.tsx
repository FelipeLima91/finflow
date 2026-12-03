"use client";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { NewTransactionForm } from "@/components/new-transaction-form";
import { SummaryCards } from "@/components/summary-cards";
import { TransactionList } from "@/components/transaction-list";
import { PeriodFilter } from "@/components/period-filter";
import { MemberSummary } from "@/components/member-summary";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { RecurringModal } from "@/components/recurring-modal";
import { CreditCardsPanel } from "@/components/credit-cards-panel";
import {
  cardOutstanding,
  makePayerResolver,
  personName,
  filterByCashPeriod,
  isCardTransaction,
  pendingCardPurchases,
  todayKey,
} from "@/lib/credit-card";
import {
  currentMonthKey,
  defaultPeriod,
  filterByPeriod,
  monthOptions,
  periodLabel,
  previousPeriod,
  type Period,
} from "@/lib/period";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import {
  CategoryBudget,
  CreditCard,
  Profile,
  RecurringTemplate,
  Transaction,
} from "@/types";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LocalTransactionService,
  SupabaseTransactionService,
  TransactionService,
} from "@/services/transactionService";
import {
  LOCAL_CARDS_KEY,
  createCreditCard,
  createRecurringTemplate,
  deleteBudget,
  deleteCreditCard,
  deleteRecurringTemplate,
  getBudgets,
  getCreditCards,
  getHouseholdMembers,
  getRecurringTemplates,
  updateCreditCard,
  upsertBudget,
} from "@/services/householdExtrasService";
import { Button } from "@/components/ui/button";
import { Clock, LogOut, Plus, X } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsDesktop } from "@/hooks/use-media-query";
import { toast } from "sonner";

/**
 * Para montar a barra de meses: um mês aparece se tiver compra OU fatura
 * vencendo nele (ex: dezembro só com o pagamento da fatura de novembro).
 */
function withCashDates(list: Transaction[]): Transaction[] {
  const extras = list
    .filter((t) => t.card_due_date)
    .map((t) => ({ ...t, date: t.card_due_date as string }));
  return extras.length ? [...list, ...extras] : list;
}


export default function Home() {
  const router = useRouter();
  const [transacoes, setTransacoes] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [recurringTemplates, setRecurringTemplates] = useState<RecurringTemplate[]>([]);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [members, setMembers] = useState<Profile[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [period, setPeriod] = useState<Period>("all");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const hasInitializedPeriod = useRef(false);
  const idsRef = useRef<Set<string>>(new Set());

  // "Quem pagou": compra em cartão com dono conta para o dono; o resto, para
  // quem lançou. Usado no "Por pessoa" e no filtro por pessoa.
  const payerOf = useMemo(() => makePayerResolver(cards, members), [cards, members]);
  const memberKey = useCallback((t: Transaction) => payerOf(t).key, [payerOf]);
  const hasCardOwners = cards.some((c) => c.owner_id);

  // Meses disponíveis, derivados das transações existentes
  const mesesDisponiveis = useMemo(
    () => monthOptions(withCashDates(transacoes)),
    [transacoes]
  );

  // Transações do período selecionado e do período anterior
  const transacoesDoPeriodo = useMemo(
    () => filterByPeriod(transacoes, period),
    [transacoes, period]
  );

  // Filtro opcional por membro (clicando no card Por pessoa)
  const transacoesVisiveis = useMemo(() => {
    if (!selectedMemberId) return transacoesDoPeriodo;
    return transacoesDoPeriodo.filter((t) => memberKey(t) === selectedMemberId);
  }, [transacoesDoPeriodo, selectedMemberId, memberKey]);

  const selectedMemberName = useMemo(() => {
    if (!selectedMemberId) return null;
    const match = transacoesDoPeriodo.find((t) => memberKey(t) === selectedMemberId);
    return match ? personName(payerOf(match).author) : "Membro";
  }, [transacoesDoPeriodo, selectedMemberId, memberKey, payerOf]);

  const periodoAnterior = useMemo(() => previousPeriod(period), [period]);

  // SALDO = visão da conta: compra no cartão só conta no vencimento da fatura.
  // (A lista, as categorias e o "por pessoa" seguem a data da compra.)
  const transacoesCaixa = useMemo(() => {
    const base = filterByCashPeriod(transacoes, period);
    if (!selectedMemberId) return base;
    return base.filter((t) => memberKey(t) === selectedMemberId);
  }, [transacoes, period, selectedMemberId, memberKey]);

  const transacoesCaixaAnteriores = useMemo(() => {
    const base = periodoAnterior ? filterByCashPeriod(transacoes, periodoAnterior) : [];
    if (!selectedMemberId) return base;
    return base.filter((t) => memberKey(t) === selectedMemberId);
  }, [transacoes, periodoAnterior, selectedMemberId, memberKey]);

  // Limite ocupado por cartão (faturas que ainda não venceram)
  const cardUsed = useMemo(
    () => Object.fromEntries(cards.map((c) => [c.id, cardOutstanding(transacoes, c.id)])),
    [cards, transacoes]
  );

  // Cartão no período: faturas que já venceram (já saíram do saldo) e compras
  // que ainda vão sair — inclusive a fatura que vence mais adiante neste mês.
  const cardSummary = useMemo(() => {
    const today = todayKey();
    const paid = transacoesCaixa
      .filter((t) => t.type === "expense" && isCardTransaction(t))
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const pendingItems = pendingCardPurchases(transacoes, period, today).filter(
      (t) => !selectedMemberId || memberKey(t) === selectedMemberId
    );
    const pending = pendingItems.reduce((acc, t) => acc + Number(t.amount), 0);
    // Próximo vencimento ainda por vir (só faz sentido se for depois de hoje)
    const nextDue =
      pendingItems
        .map((t) => t.card_due_date as string)
        .filter((d) => d > today)
        .sort()[0] ?? null;
    return { paid, pending, nextDue };
  }, [transacoes, transacoesCaixa, period, selectedMemberId, memberKey]);

  // Quantidade de contas fixas pendentes no mês ativo/atual
  const pendingRecurringCount = useMemo(() => {
    const effectiveMonth = period === "all" ? currentMonthKey() : period;
    const existingKeys = new Set(
      transacoes
        .filter((t) => t.date.startsWith(effectiveMonth))
        .map((t) => `${t.type}::${t.description.trim().toLowerCase()}`)
    );
    return recurringTemplates.filter(
      (tpl) =>
        tpl.active &&
        !existingKeys.has(
          `${tpl.type}::${tpl.description.trim().toLowerCase()}`
        )
    ).length;
  }, [recurringTemplates, transacoes, period]);

  // Serviço dinâmico (será definido no useEffect)
  const [service, setService] = useState<TransactionService | null>(null);

  const fetchTransacoes = useCallback(async (svc: TransactionService) => {
    const data = await svc.getAll();
    const list = data || [];
    idsRef.current = new Set(list.map((t) => t.id));
    setTransacoes(list);
    if (!hasInitializedPeriod.current) {
      hasInitializedPeriod.current = true;
      setPeriod(defaultPeriod(withCashDates(list)));
    }
    return list;
  }, []);

  // Destaca na lista o que acabou de ser lançado (some sozinho em ~3s)
  const [highlightIds, setHighlightIds] = useState<Set<string>>(new Set());
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function createAndHighlight(svc: TransactionService, create: () => Promise<void>) {
    const before = new Set(idsRef.current);
    await create();
    const list = await fetchTransacoes(svc);
    const fresh = list.filter((t) => !before.has(t.id)).map((t) => t.id);
    setHighlightIds(new Set(fresh));
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightIds(new Set()), 3200);
  }

  const fetchExtras = useCallback(async (guest: boolean) => {
    const [bRes, rRes, cRes, mRes] = await Promise.all([
      getBudgets(guest),
      getRecurringTemplates(guest),
      getCreditCards(guest),
      getHouseholdMembers(guest),
    ]);
    setBudgets(bRes.items);
    setRecurringTemplates(rRes.items);
    setCards(cRes.items);
    setMembers(mRes);
  }, []);

  // Erros viram toast (o alert() nativo travava a tela e ignorava o tema).
  // As funções RELANÇAM o erro: assim o formulário/modal que chamou não limpa
  // os campos nem fecha como se tivesse dado certo.
  function notifyError(error: unknown, fallback: string): never {
    console.error(error);
    const message =
      error instanceof Error && error.message.includes("migration")
        ? error.message
        : fallback;
    toast.error(message);
    throw error;
  }

  async function handleSalvar(dadosDoFormulario: Omit<Transaction, "id">) {
    if (!service) return;
    try {
      await createAndHighlight(service, () => service.create(dadosDoFormulario));
    } catch (error) {
      notifyError(error, "Não foi possível salvar o lançamento");
    }
  }

  async function handleSalvarVarias(items: Omit<Transaction, "id">[]) {
    if (!service) return;
    try {
      await createAndHighlight(service, () => service.createMany(items));
    } catch (error) {
      notifyError(error, "Não foi possível salvar os lançamentos");
    }
  }

  async function handleExcluir(id: string) {
    if (!service) return;
    const removed = transacoes.find((t) => t.id === id);
    try {
      await service.delete(id);
      await fetchTransacoes(service);
      toast.success("Lançamento excluído", {
        description: removed?.description,
      });
    } catch (error) {
      notifyError(error, "Não foi possível excluir o lançamento");
    }
  }

  async function handleUpdate(id: string, transaction: Partial<Transaction>) {
    if (!service) return;
    try {
      await service.update(id, transaction);
      await fetchTransacoes(service);
      toast.success("Alterações salvas");
    } catch (error) {
      notifyError(error, "Não foi possível atualizar o lançamento");
    }
  }

  async function handleSaveBudget(category: string, monthlyLimit: number) {
    try {
      await upsertBudget(isGuest, category, monthlyLimit);
      await fetchExtras(isGuest);
      toast.success(`Limite de ${category} salvo`);
    } catch (error) {
      notifyError(error, "Não foi possível salvar o limite");
    }
  }

  async function handleDeleteBudget(id: string) {
    try {
      await deleteBudget(isGuest, id);
      await fetchExtras(isGuest);
    } catch (error) {
      notifyError(error, "Não foi possível remover o limite");
    }
  }

  async function handleCreateRecurring(
    tpl: Omit<RecurringTemplate, "id" | "active">
  ) {
    try {
      await createRecurringTemplate(isGuest, tpl);
      await fetchExtras(isGuest);
      toast.success("Conta fixa cadastrada", { description: tpl.description });
    } catch (error) {
      notifyError(error, "Não foi possível cadastrar a conta fixa");
    }
  }

  async function handleDeleteRecurring(id: string) {
    try {
      await deleteRecurringTemplate(isGuest, id);
      await fetchExtras(isGuest);
    } catch (error) {
      notifyError(error, "Não foi possível remover a conta fixa");
    }
  }

  // Cartões: o modal de configuração já mostra o erro no próprio formulário,
  // então aqui só confirmamos o sucesso.
  async function handleCreateCard(card: Omit<CreditCard, "id">) {
    await createCreditCard(isGuest, card);
    await fetchExtras(isGuest);
    toast.success(`Cartão ${card.name} cadastrado`);
  }

  async function handleUpdateCard(id: string, card: Omit<CreditCard, "id">) {
    await updateCreditCard(isGuest, id, card);
    await fetchExtras(isGuest);
    toast.success(`Cartão ${card.name} atualizado`);
  }

  async function handleDeleteCard(id: string) {
    const name = cards.find((c) => c.id === id)?.name;
    await deleteCreditCard(isGuest, id);
    // No banco, as compras perdem o card_id (on delete set null) — recarrega.
    await fetchExtras(isGuest);
    if (service) await fetchTransacoes(service);
    toast.success(name ? `Cartão ${name} removido` : "Cartão removido");
  }

  /** O mesmo formulário no card (desktop) ou no painel (celular). */
  function renderForm(variant: "card" | "drawer") {
    return (
      <NewTransactionForm
        variant={variant}
        cards={cards}
        members={members}
        onManageCards={() => setCardsOpen(true)}
        cardUsed={cardUsed}
        onSave={handleSalvar}
        onSaveMany={handleSalvarVarias}
        onSaveRecurring={handleCreateRecurring}
        onSaved={(label, description) => {
          toast.success(label, { description });
          // No celular, deixa ver o botão verde por um instante antes de fechar
          if (variant === "drawer") setTimeout(() => setFormOpen(false), 700);
        }}
      />
    );
  }

  const handleLogout = async () => {
    if (isGuest) {
      localStorage.removeItem("isGuest");
      localStorage.removeItem("finflow_guest_transactions");
      localStorage.removeItem("finflow_guest_session_start");
      localStorage.removeItem("finflow_budgets");
      localStorage.removeItem("finflow_recurring");
      localStorage.removeItem(LOCAL_CARDS_KEY);
      router.replace("/login");
    } else {
      await supabase.auth.signOut();
      router.replace("/login");
    }
  };

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let authSub: { unsubscribe: () => void } | null = null;

    async function checkUser() {
      // 1. Verifica se é visitante
      const guestMode = localStorage.getItem("isGuest") === "true";

      if (guestMode) {
        setIsGuest(true);
        const svc = LocalTransactionService;
        setService(svc);
        await Promise.all([fetchTransacoes(svc), fetchExtras(true)]);
        setIsLoadingUser(false);
        return;
      }

      // 2. Verifica se é usuário logado
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
      } else {
        const svc = SupabaseTransactionService;
        setService(svc);
        await Promise.all([fetchTransacoes(svc), fetchExtras(false)]);
        setIsLoadingUser(false);

        // Redireciona imediatamente se a sessão expirar ou for encerrada em outra aba
        const { data: authListener } = supabase.auth.onAuthStateChange(
          (event) => {
            if (event === "SIGNED_OUT") {
              router.replace("/login");
            }
          }
        );
        authSub = authListener.subscription;

        // Sincronização em tempo real entre os membros da conta conjunta
        channel = supabase
          .channel("finflow-transactions-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "transactions" },
            () => {
              fetchTransacoes(svc);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "credit_cards" },
            () => {
              fetchExtras(false);
            }
          )
          .subscribe();
      }
    }
    checkUser();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
      if (authSub) {
        authSub.unsubscribe();
      }
    };
  }, [router, fetchTransacoes, fetchExtras]);

  if (isLoadingUser) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="h-16 border-b border-border/70 bg-background/85 px-4 md:px-8 flex items-center">
          <div className="mx-auto w-full max-w-6xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <Skeleton className="h-5 w-24" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-8 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-md" />
            </div>
          </div>
        </div>

        <main className="flex-1 px-3 py-6 sm:px-4 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Skeleton className="h-7 w-44" />
              <Skeleton className="h-9 w-72 rounded-lg" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Skeleton className="lg:col-span-5 h-[160px] rounded-2xl" />
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Skeleton className="h-[160px] rounded-2xl" />
                <Skeleton className="h-[160px] rounded-2xl" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4">
                <Skeleton className="h-[420px] w-full rounded-2xl" />
              </div>
              <div className="lg:col-span-8">
                <Skeleton className="h-[420px] w-full rounded-2xl" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header
        isGuest={isGuest}
        onGuestLogout={handleLogout}
        onProfileUpdated={() => {
          if (service) fetchTransacoes(service);
          fetchExtras(isGuest);
        }}
      />

      <main className="flex-1 px-3 pt-6 pb-28 sm:px-4 md:px-8 md:pt-8 lg:pb-8">
        <div className="mx-auto max-w-6xl space-y-6 finflow-stagger">
          {isGuest && (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-300/60 dark:border-amber-700/50 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong className="font-semibold">Modo Visitante:</strong>{" "}
                  Seus dados ficam salvos apenas neste navegador e expiram em 24h.
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="shrink-0 self-start sm:self-auto border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-100 h-8"
              >
                <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sair
              </Button>
            </div>
          )}

          {/* BARRA DE CONTEXTO + FILTRO DE PERÍODO */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Visão geral
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {periodLabel(period)} · {transacoesVisiveis.length}{" "}
                  {transacoesVisiveis.length === 1 ? "lançamento" : "lançamentos"}
                </p>
              </div>

              {selectedMemberName && (
                <button
                  type="button"
                  onClick={() => setSelectedMemberId(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15 cursor-pointer"
                >
                  <span>Pessoa: {selectedMemberName}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <PeriodFilter
              value={period}
              onChange={(p) => {
                setPeriod(p);
                setSelectedMemberId(null);
              }}
              options={mesesDisponiveis}
            />
          </div>

          {/* CARDS DE RESUMO */}
          <SummaryCards
            transacoes={transacoesCaixa}
            previousTransacoes={transacoesCaixaAnteriores}
            cardSummary={cards.length > 0 || cardSummary.paid > 0 ? cardSummary : undefined}
            periodLabel={periodLabel(period)}
            previousLabel={periodoAnterior ? periodLabel(periodoAnterior) : null}
          />

          {/* ÁREA PRINCIPAL
              Desktop: coluna da esquerda (formulário, cartões, maiores gastos) e a
              lista à direita esticada até a mesma altura; "Por pessoa" embaixo,
              na largura toda. Celular: lista primeiro (o formulário vira painel). */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="order-2 space-y-6 lg:order-none lg:col-span-4">
              {isDesktop && (
                <div className="surface-card rounded-2xl p-5 md:p-6">
                  {renderForm("card")}
                </div>
              )}
              <CreditCardsPanel
                cards={cards}
                members={members}
                transacoes={transacoes}
                manageOpen={cardsOpen}
                onManageOpenChange={setCardsOpen}
                onCreate={handleCreateCard}
                onUpdate={handleUpdateCard}
                onDelete={handleDeleteCard}
              />
              <CategoryBreakdown
                transacoes={transacoesVisiveis}
                periodLabel={periodLabel(period)}
                budgets={budgets}
                onSaveBudget={handleSaveBudget}
                onDeleteBudget={handleDeleteBudget}
              />
            </div>

            {/* HISTÓRICO: no desktop ocupa a altura da coluna da esquerda
                (absolute) e rola por dentro, sem empurrar o layout. */}
            <div className="order-1 min-w-0 lg:relative lg:order-none lg:col-span-8">
              <div className="surface-card flex flex-col rounded-2xl p-5 md:p-6 lg:absolute lg:inset-0">
                <TransactionList
                  transacoes={transacoesVisiveis}
                  periodLabel={periodLabel(period)}
                  onDelete={handleExcluir}
                  onUpdate={handleUpdate}
                  onOpenRecurring={() => setRecurringOpen(true)}
                  pendingRecurringCount={pendingRecurringCount}
                  limit={isDesktop ? 30 : 8}
                  fill={isDesktop}
                  cards={cards}
                  highlightIds={highlightIds}
                />
              </div>
            </div>

            <div className="order-3 min-w-0 lg:col-span-12 empty:hidden">
              <MemberSummary
                transacoes={transacoesDoPeriodo}
                periodLabel={periodLabel(period)}
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                resolvePayer={payerOf}
                hasCardOwners={hasCardOwners}
              />
            </div>
          </div>
        </div>
      </main>

      <RecurringModal
        open={recurringOpen}
        onOpenChange={setRecurringOpen}
        templates={recurringTemplates}
        targetPeriod={period}
        allTransactions={transacoes}
        onCreateTemplate={handleCreateRecurring}
        onDeleteTemplate={handleDeleteRecurring}
        onApplyPending={handleSalvarVarias}
      />

      {/* CELULAR: botão flutuante + formulário em painel deslizante */}
      {!isDesktop && (
        <Drawer open={formOpen} onOpenChange={setFormOpen} repositionInputs={false}>
          <DrawerTrigger asChild>
            <Button
              size="lg"
              className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 h-12 rounded-full px-5 shadow-lg"
            >
              <Plus className="h-5 w-5" />
              Lançamento
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="pb-1">
              <DrawerTitle>Novo lançamento</DrawerTitle>
              <DrawerDescription className="sr-only">
                Registre uma entrada ou despesa
              </DrawerDescription>
            </DrawerHeader>
            <div className="overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              {renderForm("drawer")}
            </div>
          </DrawerContent>
        </Drawer>
      )}

      <Footer />
    </div>
  );
}
