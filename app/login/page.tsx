"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Moon,
  Sun,
  User,
  Wallet,
} from "lucide-react";
import { Footer } from "@/components/footer";
import { useTheme } from "@/components/theme-provider";
import { Hint } from "@/components/ui/tooltip";

const FLOATING_BUBBLES = [
  {
    className:
      "left-[6%] top-[14%] h-32 w-32 bg-primary/[0.06] dark:bg-primary/[0.11] border border-primary/15 animate-finflow-bubble",
    delay: "0s",
    duration: "15s",
  },
  {
    className:
      "right-[10%] top-[10%] h-44 w-44 bg-primary/[0.05] dark:bg-primary/[0.09] border border-primary/10 animate-finflow-bubble-slow",
    delay: "-3s",
    duration: "21s",
  },
  {
    className:
      "left-[18%] bottom-[16%] h-52 w-52 bg-income/[0.06] dark:bg-income/[0.08] border border-income/15 animate-finflow-bubble-slow",
    delay: "-6s",
    duration: "24s",
  },
  {
    className:
      "right-[16%] bottom-[14%] h-28 w-28 bg-primary/[0.07] dark:bg-primary/[0.12] border border-primary/15 animate-finflow-bubble",
    delay: "-2s",
    duration: "17s",
  },
  {
    className:
      "left-[38%] top-[8%] h-16 w-16 bg-primary/[0.08] dark:bg-primary/[0.13] border border-primary/15 animate-finflow-bubble",
    delay: "-5s",
    duration: "14s",
  },
  {
    className:
      "right-[32%] bottom-[22%] h-20 w-20 bg-income/[0.07] dark:bg-income/[0.10] border border-income/15 animate-finflow-bubble-slow",
    delay: "-8s",
    duration: "19s",
  },
  {
    className:
      "left-[8%] top-[52%] h-20 w-20 bg-primary/[0.05] dark:bg-primary/[0.09] border border-primary/10 animate-finflow-bubble",
    delay: "-4s",
    duration: "18s",
  },
  {
    className:
      "right-[6%] top-[48%] h-36 w-36 bg-income/[0.05] dark:bg-income/[0.08] border border-income/10 animate-finflow-bubble-slow",
    delay: "-9s",
    duration: "23s",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const isNetworkError =
        error.name === "AuthRetryableFetchError" ||
        error.message === "Failed to fetch" ||
        !error.status;

      console.error("[finflow] Falha no login:", error.message, error);

      setError(
        isNetworkError
          ? "Não foi possível conectar ao servidor. Verifique sua conexão e as configurações do app."
          : "Email ou senha incorreto."
      );
      setLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  async function handleGuestLogin() {
    localStorage.setItem("isGuest", "true");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-background overflow-hidden">
      {/* Fundo com luz ambiente suave + bolinhas translúcidas flutuando */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-x-0 -top-36 h-96 bg-[radial-gradient(ellipse_at_top,oklch(0.546_0.215_262.881/0.10),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,oklch(0.623_0.214_259.815/0.14),transparent_70%)]" />
        {FLOATING_BUBBLES.map((bubble, idx) => (
          <div
            key={idx}
            className={`absolute rounded-full backdrop-blur-[2px] ${bubble.className}`}
            style={{
              animationDelay: bubble.delay,
              animationDuration: bubble.duration,
            }}
          />
        ))}
      </div>

      {/* Botão de tema */}
      <div className="relative z-10 flex justify-end px-4 pt-4 sm:px-8">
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
      </div>

      {/* Tela centralizada de login */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-[400px] space-y-6">
          <div className="flex flex-col items-center gap-3 text-center animate-finflow-fade-up">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                FinFlow
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Controle financeiro em conjunto, simples e claro.
              </p>
            </div>
          </div>

          <Card
            className="w-full rounded-2xl border-border/80 bg-card/90 backdrop-blur-md shadow-lg animate-finflow-fade-up"
            style={{ animationDelay: "100ms" }}
          >
            <CardHeader className="space-y-1 pb-2">
              <CardTitle className="text-lg font-semibold text-center">
                Entrar na conta
              </CardTitle>
              <CardDescription className="text-center text-xs">
                Use seu email e senha cadastrados para acessar
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <div className="group relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="h-10 pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <div className="group relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="h-10 pl-9 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Ocultar senha" : "Mostrar senha"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="text-xs text-expense text-center font-medium bg-expense-muted border border-expense/20 p-2.5 rounded-lg">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="group relative w-full overflow-hidden shadow-sm transition-all hover:shadow-md"
                  disabled={loading}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-full skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-[380%]"
                  />
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      <LogIn className="mr-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      Entrar
                    </>
                  )}
                </Button>

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border/80" />
                  </div>
                  <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                    <span className="bg-card px-2.5 text-muted-foreground">
                      Ou teste agora
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleGuestLogin}
                  disabled={loading}
                >
                  <User className="mr-2 h-4 w-4" />
                  Entrar como Visitante
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}
