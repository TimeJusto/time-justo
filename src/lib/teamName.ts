/** Nomes exibidos dos times: 1 → "Time A", 2 → "Time B"... */
export function teamLetter(teamNumber: number): string {
  const value = Math.floor(Number(teamNumber));
  if (!Number.isFinite(value) || value < 1) return "A";

  let remaining = value;
  let label = "";
  while (remaining > 0) {
    const letter = (remaining - 1) % 26;
    label = String.fromCharCode(65 + letter) + label;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return label;
}

/** Nome completo do time: "Time A". */
export function teamName(teamNumber: number): string {
  return `Time ${teamLetter(teamNumber)}`;
}
