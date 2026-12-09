import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  MessageCircle,
  Save,
  Share2,
  Trophy,
  Settings as SettingsIcon,
  Shuffle,
  UserPlus,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { DrawDiagnostics, DrawTeam } from "@/types";
import { buildValidation } from "@/algorithm/drawAlgorithm";
import { formatDateBR } from "@/lib/format";
import { sortTeamsByNumber, teamCardKey } from "@/lib/normalize";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TeamCard } from "@/components/team-card";
import { ValidationPanel } from "@/components/validation-panel";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ShareDialog } from "@/components/share-dialog";
import { StoriesDialog } from "@/components/stories-dialog";
import { buildStoriesImage } from "@/lib/storiesExport";
import { downloadBlob } from "@/lib/imageUtils";

function DiagnosticItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-1.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </div>
  );
}

export default function Times() {
  const {
    currentDraw,
    settings,
    effectiveSettings,
    players,
    labels,
    runDraw,
    saveBaba,
  } = useApp();
  const [saveOpen, setSaveOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DrawDiagnostics | null>(null);
  const [storiesTeam, setStoriesTeam] = useState<DrawTeam | null>(null);
  const [exportingStories, setExportingStories] = useState(false);
  const [canShareAll, setCanShareAll] = useState(false);

  // Web Share com vários arquivos (Instagram/WhatsApp) quando o navegador deixa.
  useEffect(() => {
    try {
      const probe = new File([new Blob(["x"], { type: "image/png" })], "teste.png", {
        type: "image/png",
      });
      setCanShareAll(
        typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [probe] }),
      );
    } catch {
      setCanShareAll(false);
    }
  }, []);

  const storiesDateLabel = currentDraw?.date ?? formatDateBR(new Date());

  const wait = (ms: number) =>
    new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const buildAllStories = async () => {
    const files: File[] = [];
    for (const team of teams) {
      const { blob, fileName } = await buildStoriesImage({
        team,
        players,
        groupName: settings.groupName,
        groupLogo: effectiveSettings.groupLogo,
        dateLabel: storiesDateLabel,
      });
      files.push(new File([blob], fileName, { type: "image/png" }));
    }
    return files;
  };

  const handleDownloadAllStories = async () => {
    if (teams.length === 0) return;
    setExportingStories(true);
    try {
      for (const team of teams) {
        const { blob, fileName } = await buildStoriesImage({
          team,
          players,
          groupName: settings.groupName,
          groupLogo: effectiveSettings.groupLogo,
          dateLabel: storiesDateLabel,
        });
        downloadBlob(blob, fileName, 15000);
        await wait(400);
      }
      toast.success(`${teams.length} escalações baixadas.`);
    } catch {
      toast.error("Não foi possível gerar as escalações.");
    } finally {
      setExportingStories(false);
    }
  };

  const handleShareAllStories = async () => {
    if (teams.length === 0) return;
    setExportingStories(true);
    try {
      const files = await buildAllStories();
      if (
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files })
      ) {
        await navigator.share({
          files,
          title: `Escalações do ${settings.groupName}`,
        });
        return;
      }
      toast.info("Compartilhamento não disponível: baixando as imagens.");
      files.forEach((file, index) => {
        window.setTimeout(
          () => downloadBlob(file, file.name, 15000),
          index * 400,
        );
      });
    } catch (shareError) {
      if (!(shareError instanceof Error && shareError.name === "AbortError")) {
        toast.error("Não foi possível compartilhar as escalações.");
      }
    } finally {
      setExportingStories(false);
    }
  };

  /** Só libera o sorteio depois de definir times e jogadores por time. */
  const ready = effectiveSettings.configured;

  const validation = useMemo(
    () =>
      currentDraw
        ? buildValidation(
            currentDraw.teams,
            effectiveSettings,
            currentDraw.repetitionScore,
            currentDraw.attempts,
          )
        : null,
    [currentDraw, effectiveSettings],
  );

  // Ordem fixa: Time 1, 2, 3... independente da ordem sorteada.
  const teams = useMemo(
    () => sortTeamsByNumber(currentDraw?.teams ?? []),
    [currentDraw],
  );

  // O compartilhamento só aparece com um sorteio válido (todos os times completos).
  const canShare = Boolean(
    currentDraw && teams.length > 0 && validation?.playersPerTeamOk,
  );

  const handleDraw = () => {
    const result = runDraw();
    if (!result.valid) {
      if (result.error) toast.error(result.error);
      setDiagnostics(result.diagnostics ?? null);
      return;
    }
    setDiagnostics(null);
    toast.success("Sorteio concluído e validado!");
  };

  const handleSaveConfirm = () => {
    const saved = saveBaba();
    setSaveOpen(false);
    if (saved) {
      toast.success(labels.savedToast(saved.babaNumber));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Times</h2>
        <p className="text-sm text-muted-foreground">
          Sorteio equilibrado por estrelas e posições, com menor repetição.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          onClick={handleDraw}
          className="text-base"
          disabled={!ready}
        >
          <Shuffle className="h-5 w-5" />
          SORTEAR TIMES
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={() => setSaveOpen(true)}
          disabled={!currentDraw}
          className="border-success/40 text-success hover:bg-success-light"
        >
          <Save className="h-5 w-5" />
          {labels.saveButton}
        </Button>
        {canShare ? (
          <Button
            size="lg"
            variant="secondary"
            onClick={() => setShareOpen(true)}
          >
            <MessageCircle className="h-5 w-5" />
            COMPARTILHAR NO WHATSAPP
          </Button>
        ) : null}
        {currentDraw?.babaNumber != null ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-light px-3 py-1.5 text-sm font-semibold text-success">
            <CheckCircle2 className="h-4 w-4" />
            {labels.savedBadge(currentDraw.babaNumber)}
          </span>
        ) : null}
      </div>

      {!ready ? (
        <p className="text-sm text-muted-foreground">
          Defina quantos times e jogadores por time em{" "}
          <Link
            to="/configuracoes"
            className="font-medium text-primary underline underline-offset-4"
          >
            Configurações
          </Link>
          .
        </p>
      ) : null}

      {diagnostics ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="mb-2 flex items-center gap-2 font-semibold text-amber-800">
            <AlertTriangle className="h-5 w-5" />
            Não foi possível encontrar uma combinação válida
          </div>
          <div className="grid gap-x-8 sm:grid-cols-2">
            <DiagnosticItem label="Times" value={diagnostics.teams} />
            <DiagnosticItem label="Jogadores" value={diagnostics.players} />
            <DiagnosticItem label="Goleiros" value={diagnostics.goalkeepers} />
            <DiagnosticItem label="Zagueiros" value={diagnostics.defenders} />
            <DiagnosticItem label="Meias" value={diagnostics.midfielders} />
            <DiagnosticItem label="Atacantes" value={diagnostics.attackers} />
            <DiagnosticItem label="Total de estrelas" value={diagnostics.totalStars} />
            <DiagnosticItem
              label="Intervalo de estrelas desejado"
              value={diagnostics.targetStarRange}
            />
            <DiagnosticItem label="Número de tentativas" value={diagnostics.attempts} />
          </div>
        </div>
      ) : null}

      {currentDraw ? (
        <div className="space-y-4">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {teams.map((team) => (
                <div key={teamCardKey(team)} className="flex flex-col gap-2">
                  <TeamCard team={team} />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setStoriesTeam(team)}
                  >
                    <Share2 className="h-4 w-4" />
                    Escalação para os Stories
                  </Button>
                </div>
              ))}
            </div>
            {validation ? (
              <div className="h-fit">
                <ValidationPanel validation={validation} />
              </div>
            ) : null}
          </div>
          {canShare ? (
            <Button size="lg" className="w-full text-base" asChild>
              <Link to="/partidas">
                <Trophy className="h-5 w-5" />
                Partidas do dia
              </Link>
            </Button>
          ) : null}
          {canShare ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                onClick={() => void handleDownloadAllStories()}
                disabled={exportingStories}
              >
                {exportingStories ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Download className="h-5 w-5" />
                )}
                Baixar escalação de todos os times
              </Button>
              {canShareAll ? (
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full"
                  onClick={() => void handleShareAllStories()}
                  disabled={exportingStories}
                >
                  <Share2 className="h-5 w-5" />
                  Compartilhar todas
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center">
          {!ready ? (
            <>
              <p className="text-base font-semibold text-foreground">
                Defina o tamanho do sorteio
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Escolha quantos times e quantos jogadores por time para começar.
              </p>
              <Button asChild className="mt-4">
                <Link to="/configuracoes">
                  <SettingsIcon className="h-4 w-4" />
                  Abrir Configurações
                </Link>
              </Button>
            </>
          ) : players.length === 0 ? (
            <>
              <p className="text-base font-semibold text-foreground">
                Cadastre os jogadores do seu grupo
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Adicione os jogadores e confirme quem vai jogar para sortear os
                times.
              </p>
              <Button asChild className="mt-4">
                <Link to="/cadastro">
                  <UserPlus className="h-4 w-4" />
                  Cadastrar jogadores
                </Link>
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground">
              Nenhum sorteio realizado ainda. Clique em SORTEAR TIMES.
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title={labels.saveConfirmTitle}
        description={labels.saveConfirmDescription}
        confirmLabel={labels.saveConfirmLabel}
        onConfirm={handleSaveConfirm}
      />

      {canShare ? (
        <ShareDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          teams={teams}
          dateLabel={currentDraw?.date ?? formatDateBR(new Date())}
        />
      ) : null}

      <StoriesDialog
        open={storiesTeam !== null}
        onOpenChange={(open) => {
          if (!open) setStoriesTeam(null);
        }}
        team={storiesTeam}
        dateLabel={currentDraw?.date ?? formatDateBR(new Date())}
      />
    </div>
  );
}
