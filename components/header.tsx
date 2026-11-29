'use client';

import { supabase } from "@/lib/supabase";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  LogOut,
  Sun,
  Moon,
  Wallet,
  BarChart3,
  LayoutDashboard,
  Pencil,
  Loader2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";
import Link from "next/link";
import { Profile } from "@/types";
import { AuthorBadge } from "./transactions/author-badge";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/tooltip";

export function Header({
  isGuest,
  onGuestLogout,
  onProfileUpdated,
}: {
  isGuest?: boolean;
  onGuestLogout?: () => void;
  onProfileUpdated?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (isGuest) return;
    let cancelled = false;
    async function getUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      const { data } = await supabase
        .from("profiles")
        .select("id, email, display_name")
        .eq("id", user.id)
        .maybeSingle();

      if (cancelled) return;
      if (data) {
        setProfile(data as Profile);
      } else {
        setProfile({
          id: user.id,
          email: user.email ?? null,
          display_name: null,
        });
      }
    }
    getUser();
    return () => {
      cancelled = true;
    };
  }, [isGuest]);

  async function handleLogout() {
    if (isGuest && onGuestLogout) {
      onGuestLogout();
      return;
    }
    if (isGuest) {
      localStorage.removeItem("isGuest");
      localStorage.removeItem("finflow_guest_transactions");
      localStorage.removeItem("finflow_guest_session_start");
      router.replace("/login");
      return;
    }
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const activeProfile = isGuest ? null : profile;
  const displayName =
    activeProfile?.display_name || activeProfile?.email?.split("@")[0] || null;

  const openProfileModal = () => {
    if (!activeProfile) return;
    setNameInput(activeProfile.display_name || displayName || "");
    setProfileError(null);
    setProfileOpen(true);
  };

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProfile || !nameInput.trim()) return;
    setSavingProfile(true);
    setProfileError(null);

    const trimmed = nameInput.trim();
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: trimmed })
      .eq("id", activeProfile.id);

    if (error) {
      setProfileError("Não foi possível atualizar seu nome.");
      setSavingProfile(false);
      return;
    }

    setProfile({ ...activeProfile, display_name: trimmed });
    setSavingProfile(false);
    setProfileOpen(false);
    onProfileUpdated?.();
  }

  const isDashboard = pathname === "/dashboard";

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:px-4 md:px-8">
          {/* Marca + Navegação */}
          <div className="flex items-center gap-4 md:gap-6 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs transition-transform duration-200 group-hover:scale-[1.03]">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight text-foreground">
                  FinFlow
                </span>
                <span className="hidden lg:inline-block text-xs text-muted-foreground font-normal">
                  Conta conjunta
                </span>
              </div>
            </Link>

            <nav
              aria-label="Navegação principal"
              className="hidden sm:flex items-center gap-1 rounded-lg bg-muted/70 p-1 border border-border/50"
            >
              <Link
                href="/"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                  !isDashboard
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Visão geral
              </Link>
              <Link
                href="/dashboard"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                  isDashboard
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Relatórios
              </Link>
            </nav>
          </div>

          {/* Ações do usuário */}
          <div className="flex items-center gap-2">
            {/* Atalho mobile entre Visão geral e Relatórios */}
            <Button
              variant="outline"
              size="sm"
              asChild
              className="sm:hidden h-8 px-2.5"
            >
              <Link href={isDashboard ? "/" : "/dashboard"}>
                {isDashboard ? (
                  <>
                    <LayoutDashboard className="mr-1.5 h-3.5 w-3.5" />
                    Início
                  </>
                ) : (
                  <>
                    <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                    Relatórios
                  </>
                )}
              </Link>
            </Button>

            {isGuest ? (
              <span className="hidden md:inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                Visitante
              </span>
            ) : activeProfile && displayName ? (
              <Hint label="Editar seu nome">
                <button
                  type="button"
                  onClick={openProfileModal}
                  className="group hidden md:flex items-center gap-2 rounded-full border border-border/70 bg-card px-2 py-1 pr-3 shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/40 cursor-pointer"
                >
                  <AuthorBadge author={activeProfile} size="sm" />
                  <span className="max-w-[140px] truncate text-xs font-medium text-foreground">
                    {displayName}
                  </span>
                  <Pencil className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              </Hint>
            ) : null}

            <Hint label={theme === "dark" ? "Modo claro" : "Modo escuro"}>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleTheme}
                className="text-muted-foreground hover:text-foreground"
                aria-label={
                  theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"
                }
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            </Hint>

            {!isGuest && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="h-8 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Sair</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Modal de edição de perfil */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="w-[95vw] max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Seu perfil</DialogTitle>
            <DialogDescription>
              Esse nome aparece na lista de movimentações e no resumo por pessoa.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <Input
                id="profile-email"
                value={activeProfile?.email ?? ""}
                disabled
                className="bg-muted/50"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Nome de exibição</Label>
              <Input
                id="profile-name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ex: Felipe"
                maxLength={40}
                required
              />
            </div>

            {profileError && (
              <p className="text-xs font-medium text-expense">{profileError}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileOpen(false)}
                disabled={savingProfile}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingProfile || !nameInput.trim()}
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar nome"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
