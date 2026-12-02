import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  ClipboardList,
  History,
  Lightbulb,
  Settings,
  Shuffle,
  Users,
} from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { hasSeenOnboarding, markOnboardingSeen } from "@/services/storage";
import { APP_LOGO, APP_NAME, DEFAULT_GROUP_NAME } from "@/lib/brand";
import { Logo } from "@/components/logo";
import { SyncBanner } from "@/components/sync-banner";
import { PremiumNoticeDialog } from "@/components/premium-notice";
import { UpdateBanner } from "@/components/update-banner";
import { SuggestionDialog } from "@/components/suggestion-dialog";
import { HowToStartDialog } from "@/components/how-to-start-dialog";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

// Ordem de uso: configuração, cadastro, elenco, times e histórico.
// "Como usar" e "Enviar sugestão" entram no fim da navegação.
const NAV_ITEMS: NavItem[] = [
  { to: "/configuracoes", label: "Configurações", icon: Settings },
  { to: "/cadastro", label: "Cadastro", icon: Users },
  { to: "/elenco", label: "Elenco do Dia", icon: ClipboardList },
  { to: "/times", label: "Times", icon: Shuffle },
  { to: "/historico", label: "Histórico", icon: History },
];

/** Cabeçalho + navegação (tabs no desktop, menu inferior no mobile). */
export function Layout() {
  const { settings, effectiveSettings, dataReady } = useApp();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const groupName = settings.groupName?.trim() || DEFAULT_GROUP_NAME;
  // A página pública de recrutamento mostra o app, não o grupo.
  const headerTitle = pathname === "/testar" ? APP_NAME : groupName;
  const groupLogo = effectiveSettings.groupLogo ?? APP_LOGO;
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // O guia só aparece depois de entrar ou criar conta.
  useEffect(() => {
    if (!user) {
      setGuideOpen(false);
      return;
    }
    if (!dataReady || settings.configured || hasSeenOnboarding(user.id)) return;
    const timer = setTimeout(() => {
      if (!hasSeenOnboarding(user.id)) setGuideOpen(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [user, dataReady, settings.configured]);

  const closeGuide = (open: boolean) => {
    setGuideOpen(open);
    if (!open && user) markOnboardingSeen(user.id);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 bg-primary text-primary-foreground shadow-md">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-1.5 px-4 pb-3 pt-3">
          {/* Assinatura do aplicativo */}
          <div className="flex items-center gap-1.5 text-white/65">
            <Logo src={APP_LOGO} size={18} className="bg-transparent" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em]">
              {APP_NAME}
            </span>
          </div>

          {/* Marca do grupo em destaque */}
          <div className="flex max-w-full items-center gap-3">
            <Logo
              src={groupLogo}
              size={46}
              className="bg-transparent ring-2 ring-white/25"
              alt={`Logo de ${headerTitle}`}
            />
            <h1 className="min-w-0 truncate text-center text-xl font-bold tracking-wide sm:text-2xl">
              {headerTitle}
            </h1>
          </div>
        </div>

        {/* Sem sessão válida não existe navegação: só Entrar / Criar conta. */}
        {user ? (
          <nav className="mx-auto hidden w-full max-w-6xl gap-1 px-4 pb-3 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-white/20 text-white"
                      : "text-white/80 hover:bg-white/10 hover:text-white",
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <BookOpen className="h-4 w-4" />
              Como usar
            </button>
            <button
              type="button"
              onClick={() => setSuggestionOpen(true)}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Lightbulb className="h-4 w-4" />
              Enviar sugestão
            </button>
          </nav>
        ) : null}
      </header>

      <main
        className={cn(
          "mx-auto w-full max-w-6xl flex-1 px-4 py-6",
          user ? "pb-24 md:pb-10" : "pb-10",
        )}
      >
        <UpdateBanner />
        <SyncBanner />
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 pt-2 text-center text-xs text-muted-foreground md:pb-6">
        {APP_NAME} © 2026
      </footer>

      {user ? (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.06)] md:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="grid grid-cols-7">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-0.5 px-0 py-2 text-center text-[8px] font-medium leading-tight transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )
                }
              >
                <item.icon className="h-5 w-5" />
                <span className="max-w-full">{item.label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 px-0 py-2 text-center text-[8px] font-medium leading-tight text-muted-foreground transition-colors"
            >
              <BookOpen className="h-5 w-5" />
              <span className="max-w-full">Como usar</span>
            </button>
            <button
              type="button"
              onClick={() => setSuggestionOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 px-0 py-2 text-center text-[8px] font-medium leading-tight text-muted-foreground transition-colors"
            >
              <Lightbulb className="h-5 w-5" />
              <span className="max-w-full">Enviar sugestão</span>
            </button>
          </div>
        </nav>
      ) : null}

      <PremiumNoticeDialog />
      {user ? (
        <>
          <SuggestionDialog
            open={suggestionOpen}
            onOpenChange={setSuggestionOpen}
          />
          <HowToStartDialog open={guideOpen} onOpenChange={closeGuide} />
        </>
      ) : null}
    </div>
  );
}
