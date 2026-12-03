import { useEffect, useMemo, useState } from "react";
import type { DayMatch, DrawPlayer, DrawTeam, GoalAuthor } from "@/types";
import { sortTeamPlayers } from "@/lib/normalize";
import { teamName } from "@/lib/teamName";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface MatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teams: DrawTeam[];
  match: DayMatch | null;
  /** Premium: escolhe o autor de cada gol. */
  allowAuthors: boolean;
  onSave: (match: DayMatch) => void;
}

const UNKNOWN_GOAL: GoalAuthor = {
  kind: "unknown",
  playerId: null,
  playerName: null,
};

const OWN_GOAL: GoalAuthor = {
  kind: "own_goal",
  playerId: null,
  playerName: null,
};

/** Garante um autor para cada gol do placar (padrão: não informado). */
function resizeGoals(goals: GoalAuthor[], size: number): GoalAuthor[] {
  const next = goals.slice(0, size);
  while (next.length < size) next.push({ ...UNKNOWN_GOAL });
  return next;
}

function goalValue(goal: GoalAuthor | undefined): string {
  if (!goal) return "unknown";
  if (goal.kind === "own_goal") return "own";
  if (goal.kind === "player" && goal.playerId) return goal.playerId;
  return "unknown";
}

function goalFromValue(value: string, players: DrawPlayer[]): GoalAuthor {
  if (value === "own") return { ...OWN_GOAL };
  if (value === "unknown") return { ...UNKNOWN_GOAL };
  const player = players.find((item) => item.playerId === value);
  if (!player) return { ...UNKNOWN_GOAL };
  return {
    kind: "player",
    playerId: player.playerId,
    playerName: player.playerName,
  };
}

function parseScore(raw: string): number {
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(99, value));
}

export function MatchDialog({
  open,
  onOpenChange,
  teams,
  match,
  allowAuthors,
  onSave,
}: MatchDialogProps) {
  const [homeTeam, setHomeTeam] = useState(1);
  const [awayTeam, setAwayTeam] = useState(2);
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [homeGoals, setHomeGoals] = useState<GoalAuthor[]>([]);
  const [awayGoals, setAwayGoals] = useState<GoalAuthor[]>([]);
  const [error, setError] = useState<string | null>(null);

  const teamNumbers = useMemo(
    () => teams.map((team) => team.teamNumber),
    [teams],
  );

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (match) {
      setHomeTeam(match.homeTeam);
      setAwayTeam(match.awayTeam);
      setHomeScore(match.homeScore);
      setAwayScore(match.awayScore);
      setHomeGoals(resizeGoals(match.homeGoals ?? [], match.homeScore));
      setAwayGoals(resizeGoals(match.awayGoals ?? [], match.awayScore));
      return;
    }

    const first = teamNumbers[0] ?? 1;
    const second = teamNumbers[1] ?? 2;
    setHomeTeam(first);
    setAwayTeam(second);
    setHomeScore(0);
    setAwayScore(0);
    setHomeGoals([]);
    setAwayGoals([]);
  }, [open, match, teamNumbers]);

  const homePlayers = useMemo<DrawPlayer[]>(() => {
    const team = teams.find((item) => item.teamNumber === homeTeam);
    return team ? sortTeamPlayers(team.players) : [];
  }, [teams, homeTeam]);

  const awayPlayers = useMemo<DrawPlayer[]>(() => {
    const team = teams.find((item) => item.teamNumber === awayTeam);
    return team ? sortTeamPlayers(team.players) : [];
  }, [teams, awayTeam]);

  const changeHomeScore = (raw: string) => {
    const value = parseScore(raw);
    setHomeScore(value);
    setHomeGoals((goals) => resizeGoals(goals, value));
  };

  const changeAwayScore = (raw: string) => {
    const value = parseScore(raw);
    setAwayScore(value);
    setAwayGoals((goals) => resizeGoals(goals, value));
  };

  const updateGoal = (
    side: "home" | "away",
    index: number,
    value: string,
    players: DrawPlayer[],
  ) => {
    const nextGoal = goalFromValue(value, players);
    const setter = side === "home" ? setHomeGoals : setAwayGoals;
    setter((goals) => {
      const next = resizeGoals(goals, side === "home" ? homeScore : awayScore);
      next[index] = nextGoal;
      return next;
    });
  };

  const handleSubmit = () => {
    if (homeTeam === awayTeam) {
      setError("Escolha dois times diferentes.");
      return;
    }

    const saved: DayMatch = {
      id: match?.id ?? crypto.randomUUID(),
      homeTeam,
      awayTeam,
      homeScore,
      awayScore,
      homeGoals: resizeGoals(homeGoals, homeScore),
      awayGoals: resizeGoals(awayGoals, awayScore),
      createdAt: match?.createdAt ?? new Date().toISOString(),
    };

    onSave(saved);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{match ? "Editar partida" : "Nova partida"}</DialogTitle>
          <DialogDescription>
            Escolha os times sorteados hoje e informe o placar.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="match-home">Primeiro time</Label>
            <Select
              value={String(homeTeam)}
              onValueChange={(value) => {
                // Troca de time: os autores precisam ser escolhidos de novo.
                setHomeTeam(Number(value));
                setHomeGoals((goals) => resizeGoals([], goals.length));
              }}
            >
              <SelectTrigger id="match-home">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {teamNumbers.map((teamNumber) => (
                  <SelectItem
                    key={teamNumber}
                    value={String(teamNumber)}
                    disabled={teamNumber === awayTeam}
                  >
                    {teamName(teamNumber)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="match-away">Segundo time</Label>
            <Select
              value={String(awayTeam)}
              onValueChange={(value) => {
                setAwayTeam(Number(value));
                setAwayGoals((goals) => resizeGoals([], goals.length));
              }}
            >
              <SelectTrigger id="match-away">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {teamNumbers.map((teamNumber) => (
                  <SelectItem
                    key={teamNumber}
                    value={String(teamNumber)}
                    disabled={teamNumber === homeTeam}
                  >
                    {teamName(teamNumber)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="match-home-score" className="truncate text-xs">
              {teamName(homeTeam)}
            </Label>
            <Input
              id="match-home-score"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={homeScore}
              onChange={(event) => changeHomeScore(event.target.value)}
            />
          </div>
          <span className="pb-2 text-sm font-bold text-muted-foreground">x</span>
          <div className="grid gap-1.5">
            <Label htmlFor="match-away-score" className="truncate text-xs">
              {teamName(awayTeam)}
            </Label>
            <Input
              id="match-away-score"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={awayScore}
              onChange={(event) => changeAwayScore(event.target.value)}
            />
          </div>
        </div>

        {allowAuthors ? (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Autores dos gols (opcional)
            </p>

            {homeScore > 0 ? (
              <div className="space-y-2">
                {Array.from({ length: homeScore }).map((_, index) => (
                  <div key={`home-${index}`} className="grid gap-1">
                    <Label className="text-xs">
                      Gol {index + 1} do {teamName(homeTeam)}
                    </Label>
                    <Select
                      value={goalValue(homeGoals[index])}
                      onValueChange={(value) =>
                        updateGoal("home", index, value, homePlayers)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unknown">Não informado</SelectItem>
                        <SelectItem value="own">Gol contra</SelectItem>
                        {homePlayers.map((player) => (
                          <SelectItem
                            key={player.playerId}
                            value={player.playerId}
                          >
                            {player.playerName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            ) : null}

            {awayScore > 0 ? (
              <div className="space-y-2">
                {Array.from({ length: awayScore }).map((_, index) => (
                  <div key={`away-${index}`} className="grid gap-1">
                    <Label className="text-xs">
                      Gol {index + 1} do {teamName(awayTeam)}
                    </Label>
                    <Select
                      value={goalValue(awayGoals[index])}
                      onValueChange={(value) =>
                        updateGoal("away", index, value, awayPlayers)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unknown">Não informado</SelectItem>
                        <SelectItem value="own">Gol contra</SelectItem>
                        {awayPlayers.map((player) => (
                          <SelectItem
                            key={player.playerId}
                            value={player.playerId}
                          >
                            {player.playerName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            ) : null}

            {homeScore === 0 && awayScore === 0 ? (
              <p className="text-xs text-muted-foreground">
                Informe o placar para escolher os autores dos gols.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            Autores dos gols e artilharia são recursos Premium. No Grátis você
            registra o placar normalmente.
          </p>
        )}

        {error ? (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit}>
            {match ? "Salvar alterações" : "Salvar partida"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
