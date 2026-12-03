import type { DayMatch } from "@/types";
import { APP_NAME, withStoreLine } from "@/lib/brand";
import { teamName } from "@/lib/teamName";

export interface TeamStanding {
  teamNumber: number;
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  /** Posição exibida; times empatados dividem a mesma posição. */
  position: number;
}

export interface ScorerRow {
  playerId: string;
  playerName: string;
  teamNumber: number;
  goals: number;
}

function emptyStanding(teamNumber: number): TeamStanding {
  return {
    teamNumber,
    points: 0,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    position: 0,
  };
}

/** Compara critérios fixos: pontos, vitórias, saldo e gols marcados. */
function baseCompare(a: TeamStanding, b: TeamStanding): number {
  if (a.points !== b.points) return b.points - a.points;
  if (a.wins !== b.wins) return b.wins - a.wins;
  if (a.goalDiff !== b.goalDiff) return b.goalDiff - a.goalDiff;
  return b.goalsFor - a.goalsFor;
}

function sameBase(a: TeamStanding, b: TeamStanding): boolean {
  return baseCompare(a, b) === 0;
}

/** Pontos conquistados nos jogos entre os times do grupo empatado. */
function headToHeadPoints(
  teamNumber: number,
  group: number[],
  matches: DayMatch[],
): number {
  const inGroup = new Set(group);
  let points = 0;

  for (const match of matches) {
    if (!inGroup.has(match.homeTeam) || !inGroup.has(match.awayTeam)) continue;
    if (match.homeTeam === match.awayTeam) continue;

    const isHome = match.homeTeam === teamNumber;
    const isAway = match.awayTeam === teamNumber;
    if (!isHome && !isAway) continue;

    const scored = isHome ? match.homeScore : match.awayScore;
    const conceded = isHome ? match.awayScore : match.homeScore;
    if (scored > conceded) points += 3;
    else if (scored === conceded) points += 1;
  }

  return points;
}

/**
 * Classificação do dia.
 * Desempate: pontos, vitórias, saldo, gols marcados e confronto direto.
 * Persistindo o empate, os times dividem a mesma posição.
 */
export function buildStandings(
  teamNumbers: number[],
  matches: DayMatch[],
): TeamStanding[] {
  const standings = new Map<number, TeamStanding>();
  for (const teamNumber of teamNumbers) {
    standings.set(teamNumber, emptyStanding(teamNumber));
  }

  for (const match of matches) {
    const home = standings.get(match.homeTeam);
    const away = standings.get(match.awayTeam);
    if (!home || !away || match.homeTeam === match.awayTeam) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.wins += 1;
      home.points += 3;
      away.losses += 1;
    } else if (match.homeScore < match.awayScore) {
      away.wins += 1;
      away.points += 3;
      home.losses += 1;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  const rows = [...standings.values()];
  for (const row of rows) row.goalDiff = row.goalsFor - row.goalsAgainst;

  const sorted = [...rows].sort(
    (a, b) => baseCompare(a, b) || a.teamNumber - b.teamNumber,
  );

  // Confronto direto apenas entre times com os mesmos critérios fixos.
  const headToHead = new Map<number, number>();
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (end + 1 < sorted.length && sameBase(sorted[index], sorted[end + 1])) {
      end += 1;
    }
    if (end > index) {
      const group = sorted.slice(index, end + 1).map((row) => row.teamNumber);
      for (const teamNumber of group) {
        headToHead.set(
          teamNumber,
          headToHeadPoints(teamNumber, group, matches),
        );
      }
      const ordered = sorted
        .slice(index, end + 1)
        .sort(
          (a, b) =>
            (headToHead.get(b.teamNumber) ?? 0) -
              (headToHead.get(a.teamNumber) ?? 0) ||
            a.teamNumber - b.teamNumber,
        );
      sorted.splice(index, ordered.length, ...ordered);
    }
    index = end + 1;
  }

  const sameRank = (a: TeamStanding, b: TeamStanding): boolean =>
    sameBase(a, b) &&
    (headToHead.get(a.teamNumber) ?? 0) === (headToHead.get(b.teamNumber) ?? 0);

  sorted.forEach((row, position) => {
    const previous = sorted[position - 1];
    if (position > 0 && previous && sameRank(previous, row)) {
      row.position = previous.position;
      return;
    }
    row.position = position + 1;
  });

  return sorted;
}

/** Artilharia do dia: só gols com jogador informado (sem gol contra). */
export function buildScorers(matches: DayMatch[]): ScorerRow[] {
  const scorers = new Map<string, ScorerRow>();

  for (const match of matches) {
    const sides: Array<{ teamNumber: number; goals: typeof match.homeGoals }> = [
      { teamNumber: match.homeTeam, goals: match.homeGoals },
      { teamNumber: match.awayTeam, goals: match.awayGoals },
    ];

    for (const side of sides) {
      for (const goal of side.goals) {
        if (goal.kind !== "player" || !goal.playerId) continue;
        const name = goal.playerName?.trim() || "Jogador";
        const key = `${side.teamNumber}:${goal.playerId}`;
        const current = scorers.get(key);
        if (current) {
          current.goals += 1;
        } else {
          scorers.set(key, {
            playerId: goal.playerId,
            playerName: name,
            teamNumber: side.teamNumber,
            goals: 1,
          });
        }
      }
    }
  }

  return [...scorers.values()].sort(
    (a, b) =>
      b.goals - a.goals ||
      a.playerName.localeCompare(b.playerName, "pt-BR") ||
      a.teamNumber - b.teamNumber,
  );
}

/** Texto do WhatsApp com placares, classificação, artilharia e link da loja. */
export function buildMatchesShareText(input: {
  dateLabel: string;
  matches: DayMatch[];
  standings: TeamStanding[];
  scorers: ScorerRow[];
}): string {
  const lines: string[] = [];
  lines.push(
    `${APP_NAME} – Partidas do dia${input.dateLabel ? ` (${input.dateLabel})` : ""}`,
  );
  lines.push("");

  if (input.matches.length === 0) {
    lines.push("Nenhuma partida registrada.");
  } else {
    input.matches.forEach((match, index) => {
      lines.push(
        `Jogo ${index + 1}: ${teamName(match.homeTeam)} ${match.homeScore} x ${match.awayScore} ${teamName(match.awayTeam)}`,
      );
    });
  }

  lines.push("");
  lines.push("CLASSIFICAÇÃO");
  if (input.standings.length === 0) {
    lines.push("Sem times para classificar.");
  } else {
    lines.push("Pos · Time · P · J · V · E · D · GM · GS · SG");
    for (const row of input.standings) {
      const diff = row.goalDiff > 0 ? `+${row.goalDiff}` : String(row.goalDiff);
      lines.push(
        `${row.position}. ${teamName(row.teamNumber)} · ${row.points} · ${row.played} · ${row.wins} · ${row.draws} · ${row.losses} · ${row.goalsFor} · ${row.goalsAgainst} · ${diff}`,
      );
    }
  }

  lines.push("");
  lines.push("ARTILHARIA");
  if (input.scorers.length === 0) {
    lines.push("Nenhum autor de gol informado.");
  } else {
    input.scorers.forEach((scorer, index) => {
      lines.push(
        `${index + 1}. ${scorer.playerName} (${teamName(scorer.teamNumber)}) – ${scorer.goals} ${scorer.goals === 1 ? "gol" : "gols"}`,
      );
    });
  }

  return withStoreLine(lines.join("\n"));
}

/** Link do WhatsApp com o texto pronto. */
export function matchesWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
