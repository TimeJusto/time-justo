import type { DayMatch, DrawTeam } from "@/types";
import { Pencil, Trash2 } from "lucide-react";
import { teamName } from "@/lib/teamName";
import {
  buildScorers,
  buildStandings,
  type ScorerRow,
  type TeamStanding,
} from "@/lib/dayMatches";
import { Button } from "@/components/ui/button";

interface MatchListProps {
  matches: DayMatch[];
  onEdit?: (match: DayMatch) => void;
  onDelete?: (match: DayMatch) => void;
}

/** Lista Jogo 1, Jogo 2... com edição/exclusão opcionais. */
export function MatchList({ matches, onEdit, onDelete }: MatchListProps) {
  if (matches.length === 0) {
    return (
      <p className="rounded-lg border border-dashed bg-card p-4 text-center text-sm text-muted-foreground">
        Nenhuma partida registrada ainda.
      </p>
    );
  }

  return (
    <ol className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
      {matches.map((match, index) => (
        <li
          key={match.id}
          className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
        >
          <span className="w-14 shrink-0 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Jogo {index + 1}
          </span>
          <span className="min-w-0 flex-1 font-medium text-foreground">
            {teamName(match.homeTeam)}{" "}
            <span className="font-bold">
              {match.homeScore} x {match.awayScore}
            </span>{" "}
            {teamName(match.awayTeam)}
          </span>
          {onEdit || onDelete ? (
            <span className="flex shrink-0 items-center gap-1">
              {onEdit ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit(match)}
                  aria-label={`Editar jogo ${index + 1}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              ) : null}
              {onDelete ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onDelete(match)}
                  aria-label={`Excluir jogo ${index + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** Colunas: Pos, Time, P, J, V, E, D, GM, GS, SG. */
export function StandingsTable({ standings }: { standings: TeamStanding[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="bg-muted/60 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <th className="px-2 py-2 text-center">Pos</th>
            <th className="px-2 py-2 text-left">Time</th>
            <th className="px-2 py-2 text-center">P</th>
            <th className="px-2 py-2 text-center">J</th>
            <th className="px-2 py-2 text-center">V</th>
            <th className="px-2 py-2 text-center">E</th>
            <th className="px-2 py-2 text-center">D</th>
            <th className="px-2 py-2 text-center">GM</th>
            <th className="px-2 py-2 text-center">GS</th>
            <th className="px-2 py-2 text-center">SG</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row) => (
            <tr key={row.teamNumber} className="border-t border-border">
              <td className="px-2 py-1.5 text-center font-bold text-primary">
                {row.position}
              </td>
              <td className="px-2 py-1.5 font-medium text-foreground">
                {teamName(row.teamNumber)}
              </td>
              <td className="px-2 py-1.5 text-center font-bold">{row.points}</td>
              <td className="px-2 py-1.5 text-center">{row.played}</td>
              <td className="px-2 py-1.5 text-center">{row.wins}</td>
              <td className="px-2 py-1.5 text-center">{row.draws}</td>
              <td className="px-2 py-1.5 text-center">{row.losses}</td>
              <td className="px-2 py-1.5 text-center">{row.goalsFor}</td>
              <td className="px-2 py-1.5 text-center">{row.goalsAgainst}</td>
              <td className="px-2 py-1.5 text-center">
                {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ScorersList({ scorers }: { scorers: ScorerRow[] }) {
  if (scorers.length === 0) {
    return (
      <p className="rounded-lg border border-dashed bg-card p-4 text-center text-sm text-muted-foreground">
        Nenhum gol com autor informado.
      </p>
    );
  }

  return (
    <ol className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
      {scorers.map((scorer, index) => (
        <li
          key={`${scorer.teamNumber}:${scorer.playerId}`}
          className="flex items-center gap-2 px-3 py-2 text-sm"
        >
          <span className="w-6 shrink-0 text-center font-bold text-muted-foreground">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1 truncate font-medium text-foreground">
            {scorer.playerName}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {teamName(scorer.teamNumber)}
          </span>
          <span className="w-14 shrink-0 text-right font-bold text-foreground">
            {scorer.goals} {scorer.goals === 1 ? "gol" : "gols"}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Bloco completo (partidas + tabela + artilharia) de um sorteio. */
export function DaySummary({
  teams,
  matches,
}: {
  teams: DrawTeam[];
  matches: DayMatch[];
}) {
  const standings = buildStandings(
    teams.map((team) => team.teamNumber),
    matches,
  );
  const scorers = buildScorers(matches);

  return (
    <div className="space-y-3">
      <MatchList matches={matches} />
      <StandingsTable standings={standings} />
      <ScorersList scorers={scorers} />
    </div>
  );
}
