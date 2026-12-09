import type { GameTerm } from "@/lib/labels";
import type { StarScale } from "@/lib/scale";

export type Position = "Atacante" | "Meia" | "Zagueiro" | "Goleiro";

export interface Player {
  id: string;
  name: string;
  position: Position;
  stars: number;
  confirmed: boolean;
  /** Caminho da foto no armazenamento do Cloud (bucket privado). */
  photoPath?: string | null;
  /** O jogador autorizou o uso da foto. */
  photoConsent?: boolean;
}

export interface Settings {
  /** Quantidade de times do sorteio (inteiro >= 2). */
  numberOfTeams: number;
  /** Jogadores por time (inteiro >= 1). */
  playersPerTeam: number;
  /** Quantidade exata de sorteios anteriores considerados na repetição (inteiro >= 0). */
  historyWindow: number;
  /** Diferença máxima entre o maior e o menor total de estrelas (inteiro >= 0). */
  maxStarDifference: number;
  /** Diferença máxima da quantidade de cada posição entre os times (inteiro >= 0). */
  maxPositionDifference: number;
  /** Número exato de tentativas do sorteio (inteiro >= 1). */
  maxAttempts: number;
  /** Escala das notas: 1–5 ou 1–10. */
  starScale: StarScale;
  /** true quando o usuário já definiu times e jogadores por time. */
  configured: boolean;
  /** Nome do grupo exibido no cabeçalho (até 40 caracteres). */
  groupName: string;
  /** Logo do grupo (data URL) ou null para usar APP_LOGO. */
  groupLogo: string | null;
  /** Como o grupo chama o jogo. */
  gameTerm: GameTerm;
  /** Cor do colete de cada time (ids da paleta), por número do time. */
  jerseyColors: string[];
}

export interface DrawPlayer {
  playerId: string;
  playerName: string;
  position: Position;
  stars: number;
}

export interface DrawTeam {
  teamNumber: number;
  players: DrawPlayer[];
}

/** Autor de um gol: jogador do time, gol contra ou não informado. */
export type GoalKind = "player" | "own_goal" | "unknown";

export interface GoalAuthor {
  kind: GoalKind;
  /** Jogador que fez o gol (só quando kind = "player"). */
  playerId: string | null;
  /** Nome guardado junto para exibir mesmo se o jogador sair do cadastro. */
  playerName: string | null;
}

/** Partida do dia registrada depois do sorteio. */
export interface DayMatch {
  id: string;
  /** Número do time no sorteio (1 = Time A). */
  homeTeam: number;
  awayTeam: number;
  homeScore: number;
  awayScore: number;
  /** Um item por gol, na ordem do placar. */
  homeGoals: GoalAuthor[];
  awayGoals: GoalAuthor[];
  createdAt: string; // ISO
}

export interface Draw {
  id: string;
  babaNumber: number;
  date: string; // dd/mm/aaaa
  historyWindow: number;
  teams: DrawTeam[];
  repetitionScore: number;
  attempts: number;
  createdAt: string; // ISO
  /** Partidas do dia registradas neste sorteio. */
  matches?: DayMatch[];
}

export interface CurrentDraw {
  id: string;
  babaNumber: number | null;
  date: string | null;
  teams: DrawTeam[];
  repetitionScore: number;
  attempts: number;
  /** Partidas do dia registradas neste sorteio. */
  matches?: DayMatch[];
}

export type ProfileRole = "user" | "admin";
export type ProfilePlan = "free" | "premium";

export interface Profile {
  id: string;
  email: string | null;
  role: ProfileRole;
  plan: ProfilePlan;
  premiumUntil: string | null;
  trialDaysUsed: number;
  trialLastDay: string | null;
  createdAt: string;
}

/** Fotografia completa dos dados do app (aparelho ou nuvem). */
export interface AppDataSnapshot {
  players: Player[];
  settings: Settings;
  currentDraw: CurrentDraw | null;
  history: Draw[];
}

export type SyncStatus = "idle" | "syncing" | "offline" | "pending" | "error";

export interface DrawValidation {
  teams: number;
  playersPerTeam: number;
  playersPerTeamOk: boolean;
  goalkeepersDistributed: boolean;
  starDifferenceOk: boolean;
  starDifferenceValue: number;
  maxStarDifference: number;
  positionDifferenceOk: boolean;
  maxPositionDifference: number;
  repetitionScore: number;
  attempts: number;
}

export interface DrawDiagnostics {
  teams: number;
  players: number;
  goalkeepers: number;
  defenders: number;
  midfielders: number;
  attackers: number;
  totalStars: number;
  targetStarRange: string;
  attempts: number;
}

export interface DrawResult {
  valid: boolean;
  teams: DrawTeam[];
  repetitionScore: number;
  attempts: number;
  error?: string;
  diagnostics?: DrawDiagnostics;
}
