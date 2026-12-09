export interface TeamColorScheme {
  /** Cor forte (cabeçalho/títulos). */
  strong: string;
  /** Cor média (bordas/detalhes). */
  medium: string;
  /** Cor clara (fundo). */
  light: string;
  /** Cor do texto sobre as demais. */
  text: string;
}

/** Esquema de cores por time (definido na identidade visual). */
export const TEAM_COLORS: Record<number, TeamColorScheme> = {
  1: { strong: "#C8A24A", medium: "#EAD59D", light: "#FAF4E3", text: "#443612" },
  2: { strong: "#1F6B3A", medium: "#BFDCC8", light: "#EDF6F0", text: "#19482A" },
  3: { strong: "#E5E2DA", medium: "#F0EEE9", light: "#FFFFFF", text: "#333B37" },
  4: { strong: "#8B1E2D", medium: "#E8B8BE", light: "#FAECEE", text: "#6E1B27" },
};

export function teamColor(teamNumber: number): TeamColorScheme {
  return TEAM_COLORS[teamNumber] ?? TEAM_COLORS[1];
}

/** Verdadeiro quando a cor de fundo é clara (exige texto escuro). */
export function isLightColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}

/** Cor do texto sobre a cor forte do time (branco ou texto do esquema). */
export function headerTextColor(teamNumber: number): string {
  const scheme = teamColor(teamNumber);
  return isLightColor(scheme.strong) ? scheme.text : "#FFFFFF";
}

/* ------------------------------------------------------------------ */
/* Cor do colete (escolhida por time na aba Times)                     */
/* ------------------------------------------------------------------ */

export interface JerseyColor {
  id: string;
  label: string;
  hex: string;
}

/** Paleta fixa; a ordem define o padrão de A a F. */
export const JERSEY_COLORS: JerseyColor[] = [
  { id: "verde", label: "Verde", hex: "#1F7A45" },
  { id: "azul", label: "Azul", hex: "#1E5AA8" },
  { id: "vermelho", label: "Vermelho", hex: "#C0392B" },
  { id: "amarelo", label: "Amarelo", hex: "#F2C230" },
  { id: "laranja", label: "Laranja", hex: "#E07A1F" },
  { id: "roxo", label: "Roxo", hex: "#6B3FA0" },
];

export const DEFAULT_JERSEY_IDS = JERSEY_COLORS.map((color) => color.id);

/** Padrão por número do time: A verde, B azul, C vermelho... */
export function defaultJerseyId(teamNumber: number): string {
  const index = (Math.max(1, Math.round(teamNumber)) - 1) % JERSEY_COLORS.length;
  return JERSEY_COLORS[index].id;
}

export function isJerseyColorId(value: unknown): value is string {
  return (
    typeof value === "string" && JERSEY_COLORS.some((color) => color.id === value)
  );
}

/** Cor do time: usa a escolhida no grupo ou o padrão da paleta. */
export function jerseyColorFor(
  jerseyColors: string[] | undefined,
  teamNumber: number,
): JerseyColor {
  const id = jerseyColors?.[Math.max(1, Math.round(teamNumber)) - 1];
  return (
    JERSEY_COLORS.find((color) => color.id === id) ??
    JERSEY_COLORS.find((color) => color.id === defaultJerseyId(teamNumber)) ??
    JERSEY_COLORS[0]
  );
}
