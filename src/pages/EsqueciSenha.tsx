import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MailCheck, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ResetResponse {
  ok?: boolean;
  sent?: boolean;
  error?: string;
  retryAfterSeconds?: number;
}

const GENERIC_ERROR =
  "Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos ou escreva para timejusto.app@gmail.com.";

/** Traduz a resposta do backend de envio em uma mensagem clara. */
function sendErrorMessage(result: ResetResponse | null): string {
  const code = result?.error;

  if (code === "cooldown") {
    const seconds = Math.max(1, result?.retryAfterSeconds ?? 60);
    return `Aguarde ${seconds} segundos para pedir outro link para este e-mail.`;
  }
  if (code === "daily_limit") {
    return "Muitos pedidos para este e-mail hoje. Tente novamente amanhã ou use o último link recebido.";
  }
  if (code === "provider_limit") {
    return "O limite diário de envios de e-mail foi atingido. Tente novamente amanhã ou escreva para timejusto.app@gmail.com.";
  }
  if (code === "invalid_email") {
    return "Informe um e-mail válido.";
  }
  return GENERIC_ERROR;
}

export default function EsqueciSenha() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);

    // O link é gerado no backend e o e-mail sai pela Brevo, em português.
    const { data, error: invokeError } = await supabase.functions.invoke(
      "send-password-reset",
      { body: { email: email.trim().toLowerCase() } },
    );

    setBusy(false);

    if (invokeError) {
      setError(GENERIC_ERROR);
      return;
    }

    const result = (data ?? null) as ResetResponse | null;
    if (result && result.ok === false) {
      setError(sendErrorMessage(result));
      return;
    }

    setSent(true);
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <MailCheck className="h-5 w-5 text-success" />
            Link enviado
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Se existir uma conta para <strong>{email.trim()}</strong>, enviamos um
            link para redefinir a senha. Abra o link para criar uma nova senha.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            O envio pode levar alguns minutos. Se não chegar, confira a caixa de
            spam. Você pode pedir outro link após 1 minuto, até 5 pedidos por dia
            para o mesmo e-mail.
          </p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link to="/entrar">Voltar para Entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Esqueci minha senha</h2>
        <p className="text-sm text-muted-foreground">
          Informe seu e-mail para receber o link de redefinição.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-card p-5">
        <div className="grid gap-2">
          <Label htmlFor="reset-email">E-mail</Label>
          <Input
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
        </div>

        {error ? (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={busy}>
          <Send className="h-4 w-4" />
          {busy ? "Enviando..." : "Enviar link"}
        </Button>

        <Link
          className="block text-sm text-primary underline-offset-4 hover:underline"
          to="/entrar"
        >
          Voltar para Entrar
        </Link>
      </form>
    </div>
  );
}
