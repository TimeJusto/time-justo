import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { LogIn, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { authErrorMessage } from "@/lib/authMessages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Entrar() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/configuracoes" replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (signInError) {
      setError(authErrorMessage(signInError.message));
      return;
    }
    toast.success("Você entrou na sua conta.");
    navigate("/configuracoes");
  };

  return (
    <div className="mx-auto max-w-md space-y-6">
      {/* Ação principal: criar conta */}
      <div className="space-y-2">
        <Button
          asChild
          className="h-14 w-full text-base font-bold shadow-md [&_svg]:size-5"
        >
          <Link to="/criar-conta">
            <UserPlus className="h-5 w-5" />
            Criar conta grátis
          </Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Leva menos de um minuto. Você começa com 3 partidas Premium grátis.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Já tenho conta
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border bg-card p-5"
      >
        <div>
          <h2 className="text-lg font-bold text-foreground">Entrar</h2>
          <p className="text-xs text-muted-foreground">
            Entre para acessar o cadastro, as configurações e o histórico do
            grupo.
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="login-email">E-mail</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="login-password">Senha</Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sua senha"
          />
        </div>

        {error ? (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="outline"
          className="w-full"
          disabled={busy}
        >
          <LogIn className="h-4 w-4" />
          {busy ? "Entrando..." : "Entrar"}
        </Button>

        <Link
          className="block text-sm text-primary underline-offset-4 hover:underline"
          to="/esqueci-senha"
        >
          Esqueci minha senha
        </Link>
      </form>
    </div>
  );
}
