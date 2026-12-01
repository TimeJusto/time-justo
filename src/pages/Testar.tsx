import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Gift,
  Info,
  PlayCircle,
  Smartphone,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TESTAR_META, usePageMeta } from "@/lib/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const GROUP_URL = "https://groups.google.com/g/time-justo-testadores";
const PLAY_URL = "https://play.google.com/apps/testing/com.timejusto.app";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

const STEPS = [
  "Entre no grupo de testadores com o e-mail da conta Google.",
  "Instale pela Play Store pelo link de teste.",
  "Use nos seus jogos por 14 dias e mande feedback pela Play Store.",
];

export default function Testar() {
  usePageMeta(TESTAR_META.title, TESTAR_META.description, TESTAR_META.url);

  const [nome, setNome] = useState("");
  const [gmail, setGmail] = useState("");
  const [cidade, setCidade] = useState("");
  const [organiza, setOrganiza] = useState<boolean | null>(null);
  const [tamanho, setTamanho] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"sent" | "existing" | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (nome.trim().length < 2) {
      setError("Informe seu nome.");
      return;
    }
    if (!EMAIL_PATTERN.test(gmail.trim())) {
      setError("Use um e-mail válido.");
      return;
    }
    if (cidade.trim().length < 2) {
      setError("Informe sua cidade.");
      return;
    }
    if (organiza === null) {
      setError("Diga se você organiza o jogo.");
      return;
    }

    const tamanhoGrupo = Number(tamanho);
    if (!Number.isInteger(tamanhoGrupo) || tamanhoGrupo < 1) {
      setError("Informe quantas pessoas jogam no seu grupo.");
      return;
    }

    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc(
      "registrar_candidato_testador",
      {
        p_nome: nome.trim(),
        p_gmail: gmail.trim(),
        p_cidade: cidade.trim(),
        p_organiza: organiza,
        p_tamanho_grupo: tamanhoGrupo,
      },
    );
    setBusy(false);

    if (rpcError) {
      setError(
        "Não foi possível enviar agora. Tente novamente em alguns minutos.",
      );
      return;
    }

    if (data === "duplicado") {
      // Não grava de novo: mostra os passos para quem já está na lista.
      setResult("existing");
      return;
    }
    if (data !== "ok") {
      setError("Confira os dados e tente novamente.");
      return;
    }

    setResult("sent");
    toast.success("Cadastro enviado. Agora faça os dois passos.");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Gift className="h-6 w-6 text-primary" />
          Teste o Time Justo e ganhe 60 dias de Premium
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Estamos recrutando testadores na Play Store. São três passos simples.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <div
            key={step}
            className="rounded-xl border bg-card p-4 text-sm text-muted-foreground"
          >
            <span className="mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {index + 1}
            </span>
            {step}
          </div>
        ))}
      </div>

      {result ? (
        <div className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <CheckCircle2 className="h-5 w-5 text-success" />
            {result === "existing"
              ? "Você já está cadastrado! Faça os 2 passos abaixo"
              : "Cadastro enviado"}
          </div>
          <p className="text-sm text-muted-foreground">
            Agora faça os dois passos abaixo. Leva menos de 2 minutos.
          </p>

          <div className="grid gap-2">
            <Button asChild className="w-full justify-start">
              <a href={GROUP_URL} target="_blank" rel="noopener noreferrer">
                <Users className="h-4 w-4" />
                1. Entrar no grupo de testadores
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <a href={PLAY_URL} target="_blank" rel="noopener noreferrer">
                <PlayCircle className="h-4 w-4" />
                2. Instalar pela Play Store
              </a>
            </Button>
          </div>

          <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-sm font-medium text-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            {result === "existing"
              ? "Use o mesmo e-mail nos dois passos."
              : "Use o mesmo e-mail da conta Google nos dois passos."}
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border bg-card p-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <ClipboardCheck className="h-4 w-4" />
            Quero ser testador
          </div>

          <div className="grid gap-2">
            <Label htmlFor="testar-nome">Nome</Label>
            <Input
              id="testar-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="name"
              maxLength={120}
              placeholder="Seu nome"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="testar-gmail">
              E-mail da sua conta Google (o mesmo da Play Store)
            </Label>
            <Input
              id="testar-gmail"
              type="email"
              inputMode="email"
              value={gmail}
              onChange={(e) => setGmail(e.target.value)}
              autoComplete="email"
              maxLength={254}
              placeholder="voce@email.com"
              required
            />
            <p className="text-xs text-muted-foreground">
              Use o e-mail que aparece na Play Store do seu celular. Hotmail ou
              Outlook só funcionam se estiverem ligados a uma conta Google.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="testar-cidade">Cidade</Label>
            <Input
              id="testar-cidade"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              autoComplete="address-level2"
              maxLength={120}
              placeholder="Cidade onde você joga"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label>Você organiza o jogo?</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={organiza === true ? "default" : "outline"}
                onClick={() => setOrganiza(true)}
              >
                Sim
              </Button>
              <Button
                type="button"
                variant={organiza === false ? "default" : "outline"}
                onClick={() => setOrganiza(false)}
              >
                Não
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="testar-tamanho">
              Quantas pessoas jogam no seu grupo?
            </Label>
            <Input
              id="testar-tamanho"
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              value={tamanho}
              onChange={(e) => setTamanho(e.target.value)}
              placeholder="Ex.: 12"
              required
            />
          </div>

          {error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy}>
            <Smartphone className="h-4 w-4" />
            {busy ? "Enviando..." : "Quero participar do teste"}
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Ao enviar, guardamos nome, e-mail, cidade e tamanho do grupo apenas
        para organizar o teste. Para apagar seus dados, escreva para
        timejusto.app@gmail.com.
      </p>
    </div>
  );
}
