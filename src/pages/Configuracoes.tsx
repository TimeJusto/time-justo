import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ChevronDown,
  ImagePlus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { Settings } from "@/types";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import {
  DEFAULT_GAME_TERM,
  GAME_TERMS,
  getLabels,
  isGameTerm,
  type GameTerm,
} from "@/lib/labels";
import {
  DEFAULT_STAR_SCALE,
  STAR_SCALES,
  isStarScale,
  type StarScale,
} from "@/lib/scale";
import {
  APP_LOGO,
  APP_VERSION,
  DEFAULT_GROUP_NAME,
  GROUP_NAME_MAX_LENGTH,
} from "@/lib/brand";
import { fileToResizedDataUrl } from "@/lib/imageUtils";
import { applyPlanLimits } from "@/lib/planLimits";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Logo } from "@/components/logo";
import { AccountPanel } from "@/components/account-panel";
import { ConfirmDialog } from "@/components/confirm-dialog";

export default function Configuracoes() {
  const { settings, saveSettings, resetAll, clearAll, limits, isPremium } =
    useApp();
  const { isAdmin } = useAuth();
  const [form, setForm] = useState<Settings>(() =>
    applyPlanLimits(settings, limits),
  );
  const [resetOpen, setResetOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [teamsInput, setTeamsInput] = useState(() => {
    const initial = applyPlanLimits(settings, limits);
    return initial.configured ? String(initial.numberOfTeams) : "";
  });
  const [perTeamInput, setPerTeamInput] = useState(() => {
    const initial = applyPlanLimits(settings, limits);
    return initial.configured ? String(initial.playersPerTeam) : "";
  });
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const next = applyPlanLimits(settings, limits);
    setForm(next);
    setTeamsInput(next.configured ? String(next.numberOfTeams) : "");
    setPerTeamInput(next.configured ? String(next.playersPerTeam) : "");
  }, [settings, limits]);

  const formLabels = getLabels(
    isGameTerm(form.gameTerm) ? form.gameTerm : DEFAULT_GAME_TERM,
  );

  const liveTeams = teamsInput === "" ? null : Number(teamsInput);
  const livePerTeam = perTeamInput === "" ? null : Number(perTeamInput);
  const liveTotal =
    liveTeams !== null &&
    livePerTeam !== null &&
    liveTeams >= 2 &&
    livePerTeam >= 1
      ? liveTeams * livePerTeam
      : null;

  /** Campos numéricos: aceitam apenas dígitos (a validação acontece ao salvar). */
  const setNumber = (field: keyof Settings, raw: string) => {
    const digits = raw.replace(/[^\d]/g, "");
    setForm((prev) => ({ ...prev, [field]: digits === "" ? 0 : Number(digits) }));
  };

  const handleLogoChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      setForm((prev) => ({ ...prev, groupLogo: dataUrl }));
      toast.success("Logo do grupo carregado.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível usar a imagem.",
      );
    }
  };

  const handleSave = () => {
    if (form.maxAttempts < 1) {
      toast.error("O número de tentativas deve ser no mínimo 1.");
      return;
    }

    const teams = teamsInput === "" ? null : Math.round(Number(teamsInput));
    const perTeam =
      perTeamInput === "" ? null : Math.round(Number(perTeamInput));
    const hasConfig =
      teams !== null && teams >= 2 && perTeam !== null && perTeam >= 1;

    const normalized: Settings = {
      ...form,
      numberOfTeams:
        teams !== null && teams >= 2
          ? teams
          : Math.max(2, Math.round(settings.numberOfTeams)),
      playersPerTeam:
        perTeam !== null && perTeam >= 1
          ? perTeam
          : Math.max(1, Math.round(settings.playersPerTeam)),
      historyWindow: Math.max(0, Math.round(form.historyWindow)),
      maxStarDifference: Math.max(0, Math.round(form.maxStarDifference)),
      maxPositionDifference: Math.max(0, Math.round(form.maxPositionDifference)),
      maxAttempts: Math.max(1, Math.round(form.maxAttempts)),
      starScale: isStarScale(form.starScale) ? form.starScale : DEFAULT_STAR_SCALE,
      configured: hasConfig,
      groupName:
        form.groupName.trim().slice(0, GROUP_NAME_MAX_LENGTH) ||
        DEFAULT_GROUP_NAME,
    };

    saveSettings(normalized);
    setForm(normalized);
    setTeamsInput(hasConfig ? String(normalized.numberOfTeams) : "");
    setPerTeamInput(hasConfig ? String(normalized.playersPerTeam) : "");

    if (hasConfig) {
      toast.success("Configurações salvas com sucesso.");
    } else {
      toast.warning(
        "Defina quantos times e jogadores por time para liberar o sorteio.",
      );
    }
  };

  const handleReset = () => {
    resetAll();
    setResetOpen(false);
    toast.success("Dados iniciais restaurados com sucesso.");
  };

  const handleClear = () => {
    clearAll();
    setClearOpen(false);
    toast.success("Todos os dados foram apagados.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Configurações</h2>
        <p className="text-sm text-muted-foreground">
          Identidade do grupo, nome do jogo e parâmetros do sorteio.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <AccountPanel />

          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wide">
              Identidade do grupo
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="group-name">Nome do grupo</Label>
                <Input
                  id="group-name"
                  value={form.groupName}
                  maxLength={GROUP_NAME_MAX_LENGTH}
                  placeholder={DEFAULT_GROUP_NAME}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, groupName: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Até {GROUP_NAME_MAX_LENGTH} caracteres. Aparece no cabeçalho e
                  nas imagens compartilhadas.
                </p>
              </div>

              <div className="grid gap-2">
                <Label>Como seu grupo chama o jogo</Label>
                <Select
                  value={formLabels.term}
                  onValueChange={(v) =>
                    setForm((prev) => ({
                      ...prev,
                      gameTerm: (isGameTerm(v)
                        ? v
                        : DEFAULT_GAME_TERM) as GameTerm,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Termo do jogo" />
                  </SelectTrigger>
                  <SelectContent>
                    {GAME_TERMS.map((term) => (
                      <SelectItem key={term} value={term}>
                        {term}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Ex.: {formLabels.saveButton} · {formLabels.savedCountLabel} ·{" "}
                  {formLabels.lastDateLabel}
                </p>
              </div>

              <div className="grid gap-2 sm:col-span-2">
                <Label>Logo do grupo (opcional)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <Logo
                    src={
                      limits.allowGroupLogo
                        ? (form.groupLogo ?? APP_LOGO)
                        : APP_LOGO
                    }
                    size={56}
                    alt="Prévia do logo do grupo"
                  />
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleLogoChange(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!limits.allowGroupLogo}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <ImagePlus className="h-4 w-4" />
                    Escolher imagem
                  </Button>
                  {form.groupLogo && limits.allowGroupLogo ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, groupLogo: null }))
                      }
                    >
                      <X className="h-4 w-4" />
                      Remover logo
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {limits.allowGroupLogo
                    ? "Sem logo do grupo, os cards e o cabeçalho usam o logo do aplicativo."
                    : "No plano Grátis usamos o logo do Time Justo. Seu logo fica guardado para quando voltar ao Premium."}{" "}
                  {!limits.allowGroupLogo ? (
                    <Link
                      className="font-medium text-primary underline underline-offset-4"
                      to="/premium"
                    >
                      Ver Premium
                    </Link>
                  ) : null}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-1 text-sm font-bold uppercase tracking-wide">
              Parâmetros do sorteio
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              Ex.: 4 times de 7 = 28 jogadores. Você escolhe.
            </p>
            {!isPremium ? (
              <p className="mb-4 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                Plano Grátis: até {limits.maxTeams} times,{" "}
                {limits.maxPlayersPerTeam} por time, janela do histórico{" "}
                {limits.lockedHistoryWindow}, ajustes no padrão e escala 1–
                {limits.starScales[0]}.{" "}
                <Link
                  className="font-medium text-primary underline underline-offset-4"
                  to="/premium"
                >
                  Ver Premium
                </Link>
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="num-teams">Número de times</Label>
                <Input
                  id="num-teams"
                  type="number"
                  inputMode="numeric"
                  min={2}
                  max={limits.maxTeams ?? undefined}
                  placeholder="Ex.: 4"
                  value={teamsInput}
                  onChange={(e) =>
                    setTeamsInput(e.target.value.replace(/[^\d]/g, ""))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {limits.maxTeams !== null
                    ? `Mínimo de 2 times · Grátis: até ${limits.maxTeams}.`
                    : "Mínimo de 2 times, sem limite máximo."}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="per-team">Jogadores por time</Label>
                <Input
                  id="per-team"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={limits.maxPlayersPerTeam ?? undefined}
                  placeholder="Ex.: 7"
                  value={perTeamInput}
                  onChange={(e) =>
                    setPerTeamInput(e.target.value.replace(/[^\d]/g, ""))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {limits.maxPlayersPerTeam !== null
                    ? `Mínimo de 1 jogador por time · Grátis: até ${limits.maxPlayersPerTeam}.`
                    : "Mínimo de 1 jogador por time."}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="star-scale">Escala de notas</Label>
                <Select
                  value={String(form.starScale)}
                  onValueChange={(v) =>
                    setForm((prev) => ({
                      ...prev,
                      starScale: (isStarScale(Number(v))
                        ? Number(v)
                        : DEFAULT_STAR_SCALE) as StarScale,
                    }))
                  }
                >
                  <SelectTrigger id="star-scale">
                    <SelectValue placeholder="Escala" />
                  </SelectTrigger>
                  <SelectContent>
                    {STAR_SCALES.filter((scale) =>
                      limits.starScales.includes(scale),
                    ).map((scale) => (
                      <SelectItem key={scale} value={String(scale)}>
                        Notas de 1 a {scale}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {limits.starScales.length === 1
                    ? "No plano Grátis a escala é 1–5."
                    : "As notas já cadastradas não são convertidas ao trocar a escala."}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm font-medium text-foreground">
              Total no Elenco do Dia:{" "}
              <span className="font-bold">{liveTotal ?? "—"}</span>
              {liveTotal !== null ? " jogadores" : ""}
            </p>

            <Collapsible className="mt-4">
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-between text-muted-foreground"
                >
                  Ajustes avançados
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3">
                <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="window">{formLabels.windowLabel}</Label>
                <Input
                  id="window"
                  type="number"
                  min={0}
                  disabled={limits.lockedHistoryWindow !== null}
                  value={form.historyWindow}
                  onChange={(e) => setNumber("historyWindow", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {limits.lockedHistoryWindow !== null
                    ? `No plano Grátis a janela é fixa em ${limits.lockedHistoryWindow} partida (a última).`
                    : `${formLabels.windowHint} Use 0 para ignorar sorteios anteriores.`}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="star-diff">Diferença máxima de estrelas</Label>
                <Input
                  id="star-diff"
                  type="number"
                  min={0}
                  disabled={limits.maxStarDifference !== null}
                  value={form.maxStarDifference}
                  onChange={(e) =>
                    setNumber("maxStarDifference", e.target.value)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {limits.maxStarDifference !== null
                    ? `No plano Grátis fica em ${limits.maxStarDifference}.`
                    : "Diferença entre o maior e o menor total de estrelas dos times."}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="pos-diff">Diferença máxima por posição</Label>
                <Input
                  id="pos-diff"
                  type="number"
                  min={0}
                  disabled={limits.maxPositionDifference !== null}
                  value={form.maxPositionDifference}
                  onChange={(e) =>
                    setNumber("maxPositionDifference", e.target.value)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {limits.maxPositionDifference !== null
                    ? `No plano Grátis fica em ${limits.maxPositionDifference}.`
                    : "Diferença da quantidade de cada posição entre os times."}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="attempts">Tentativas do sorteio</Label>
                <Input
                  id="attempts"
                  type="number"
                  min={1}
                  disabled={limits.maxAttempts !== null}
                  value={form.maxAttempts}
                  onChange={(e) => setNumber("maxAttempts", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {limits.maxAttempts !== null
                    ? `No plano Grátis fica em ${limits.maxAttempts} tentativas.`
                    : "Número exato de tentativas, sem mínimo oculto."}
                </p>
              </div>
                </div>
              </CollapsibleContent>
            </Collapsible>

            <Button className="mt-5" onClick={handleSave}>
              <Save className="h-4 w-4" />
              Salvar configurações
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">
              Regras do sorteio
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                {form.maxAttempts}{" "}
                {form.maxAttempts === 1 ? "tentativa" : "tentativas"} por sorteio
              </li>
              <li>Parar quando encontrar score de repetição zero</li>
              <li>Parar após analisar 300 combinações válidas</li>
              <li>
                Notas de 1 a {form.starScale} no cadastro e na contagem
              </li>
            </ul>
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Modo rápido: testa combinações válidas e escolhe a de menor
              repetição entre elas.
            </p>
          </div>

          <div className="rounded-xl border border-destructive/30 bg-card p-4">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-destructive">
              Zona de perigo
            </h3>
            <p className="mb-3 text-sm text-muted-foreground">
              Restaurar volta aos dados iniciais. Apagar remove tudo da sua
              conta neste aparelho (e da nuvem, se você for Premium) e deixa o
              app vazio. Nenhuma das ações pode ser desfeita.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={() => setResetOpen(true)}
              >
                <RotateCcw className="h-4 w-4" />
                Restaurar dados iniciais
              </Button>
              <Button variant="destructive" onClick={() => setClearOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Apagar todos os dados
              </Button>
            </div>
          </div>

          {isAdmin ? (
            <div className="rounded-xl border border-primary/30 bg-card p-4">
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">
                Administração
              </h3>
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <ShieldCheck className="h-4 w-4" />
                Área admin — usuários e bonificações
              </Link>
            </div>
          ) : null}

          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">
              Sobre e privacidade
            </h3>
            <div className="flex flex-col items-start gap-2">
              <Link
                to="/sobre"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Sobre o app e versão
              </Link>
              <Link
                to="/privacidade"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <ShieldCheck className="h-4 w-4" />
                Política de Privacidade
              </Link>
              <Link
                to="/excluir-conta"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Excluir minha conta
              </Link>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Restaurar dados iniciais?"
        description="Todo o cadastro, as configurações e o histórico serão substituídos pelos dados iniciais. Esta ação não pode ser desfeita."
        confirmLabel="Restaurar"
        destructive
        onConfirm={handleReset}
      />

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Apagar todos os dados?"
        description="Isto remove o cadastro de jogadores, as configurações, o sorteio atual e o histórico da sua conta. Esta ação não pode ser desfeita."
        confirmLabel="Apagar tudo"
        destructive
        onConfirm={handleClear}
      />

      <p className="text-center text-xs text-muted-foreground">
        Versão {APP_VERSION}
      </p>
    </div>
  );
}
