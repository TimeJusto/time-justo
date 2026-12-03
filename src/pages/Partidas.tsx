import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  CalendarDays,
  Lock,
  MessageCircle,
  Plus,
  Trophy,
} from "lucide-react";
import type { DayMatch } from "@/types";
import { useApp } from "@/context/AppContext";
import { sortTeamsByNumber } from "@/lib/normalize";
import { formatDateBR } from "@/lib/format";
import { buildScorers, buildStandings } from "@/lib/dayMatches";
import { teamName } from "@/lib/teamName";
import { Button } from "@/components/ui/button";
import { MatchDialog } from "@/components/match-dialog";
import { MatchList, ScorersList, StandingsTable } from "@/components/day-summary";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TableShareDialog } from "@/components/table-share-dialog";

function LockedCard({
  title,
  onShowPremium,
}: {
  title: string;
  onShowPremium: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground">
        <Lock className="h-4 w-4 text-muted-foreground" />
        Recurso Premium
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {title} faz parte do Premium. No Grátis você registra os placares e vê a
        lista de jogos do dia.
      </p>
      <Button
        size="sm"
        variant="outline"
        className="mt-3"
        onClick={onShowPremium}
      >
        Ver Premium
      </Button>
    </div>
  );
}

export default function Partidas() {
  const {
    currentDraw,
    dayMatches,
    saveDayMatches,
    isPremium,
    showPremiumNotice,
    settings,
    effectiveSettings,
  } = useApp();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DayMatch | null>(null);
  const [deleting, setDeleting] = useState<DayMatch | null>(null);
  const [tableShareOpen, setTableShareOpen] = useState(false);

  const teams = useMemo(
    () => sortTeamsByNumber(currentDraw?.teams ?? []),
    [currentDraw],
  );

  const teamNumbers = useMemo(
    () => teams.map((team) => team.teamNumber),
    [teams],
  );

  const standings = useMemo(
    () => buildStandings(teamNumbers, dayMatches),
    [teamNumbers, dayMatches],
  );

  const scorers = useMemo(() => buildScorers(dayMatches), [dayMatches]);

  const dateLabel = currentDraw?.date ?? formatDateBR(new Date());

  const openNewMatch = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEditMatch = (match: DayMatch) => {
    setEditing(match);
    setDialogOpen(true);
  };

  const handleSave = (match: DayMatch) => {
    const exists = dayMatches.some((item) => item.id === match.id);
    const next = exists
      ? dayMatches.map((item) => (item.id === match.id ? match : item))
      : [...dayMatches, match];

    saveDayMatches(next);
    setDialogOpen(false);
    setEditing(null);
    toast.success(exists ? "Partida atualizada." : "Partida registrada.");
  };

  const handleDelete = () => {
    if (!deleting) return;
    saveDayMatches(dayMatches.filter((item) => item.id !== deleting.id));
    setDeleting(null);
    toast.success("Partida excluída.");
  };

  const handleShare = () => {
    if (!isPremium) {
      showPremiumNotice("matches");
      return;
    }
    setTableShareOpen(true);
  };

  if (!currentDraw) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Partidas do dia</h2>
          <p className="text-sm text-muted-foreground">
            Registre os placares dos jogos de hoje e acompanhe a classificação.
          </p>
        </div>
        <div className="rounded-xl border border-dashed bg-card p-10 text-center">
          <p className="text-base font-semibold text-foreground">
            Faça o sorteio primeiro
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            As partidas usam os times sorteados na aba Times.
          </p>
          <Button asChild className="mt-4">
            <Link to="/times">Ir para Times</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Trophy className="h-6 w-6 text-primary" />
          Partidas do dia
        </h2>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
          {dateLabel} · {teams.map((team) => teamName(team.teamNumber)).join(", ")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={openNewMatch}>
          <Plus className="h-5 w-5" />
          Nova partida
        </Button>
        <Button
          size="lg"
          variant="secondary"
          onClick={handleShare}
          disabled={dayMatches.length === 0}
        >
          <MessageCircle className="h-5 w-5" />
          Compartilhar tabela
        </Button>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
          Jogos do dia ({dayMatches.length})
        </h3>
        <MatchList
          matches={dayMatches}
          onEdit={openEditMatch}
          onDelete={setDeleting}
        />
      </section>

      {isPremium ? (
        <>
          <section className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
              Classificação
            </h3>
            <StandingsTable standings={standings} />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
              Artilharia do dia
            </h3>
            <ScorersList scorers={scorers} />
          </section>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <LockedCard
            title="A tabela de classificação"
            onShowPremium={() => showPremiumNotice("matches")}
          />
          <LockedCard
            title="A artilharia do dia"
            onShowPremium={() => showPremiumNotice("matches")}
          />
        </div>
      )}

      <MatchDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        teams={teams}
        match={editing}
        allowAuthors={isPremium}
        onSave={handleSave}
      />

      {isPremium ? (
        <TableShareDialog
          open={tableShareOpen}
          onOpenChange={setTableShareOpen}
          groupName={settings.groupName}
          groupLogo={effectiveSettings.groupLogo}
          dateLabel={dateLabel}
          matches={dayMatches}
          standings={standings}
          scorers={scorers}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Excluir partida?"
        description={
          deleting
            ? `${teamName(deleting.homeTeam)} ${deleting.homeScore} x ${deleting.awayScore} ${teamName(deleting.awayTeam)} será removida do dia.`
            : undefined
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
