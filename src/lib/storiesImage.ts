import type { DrawPlayer, DrawTeam, Position } from "@/types";
import { APP_LOGO, APP_NAME } from "@/lib/brand";
import { formatEsquema } from "@/lib/format";
import { teamLetter } from "@/lib/teamName";
import { isLightColor, teamJerseyColor } from "@/lib/teamColors";
import { nameInitials } from "@/lib/initials";
import { loadImage } from "@/lib/imageUtils";

const W = 1080;
const H = 1920;
const RENDER_SCALE = 2;

/** Paleta fixa da arte. */
const BG_TOP = "#1F3A2E";
const BG_BOTTOM = "#14261E";
const GOLD = "#C9A24B";
const PITCH_TOP_COLOR = "#2E7D4F";
const PITCH_BOTTOM_COLOR = "#24663F";
const LINE_COLOR = "rgba(255,255,255,0.6)";
const PLAYER_FILL = "#E8EEEA";
const PLAYER_INITIALS = "#14261E";
const NAME_FILL = "#14261E";
const NAME_TEXT = "#FFFFFF";

/** Anel do time no medalhão/pino (não muda a faixa TIME X). */
const RING_COLORS: Record<number, string> = {
  1: "#2E9E4F",
  2: "#2F6FD6",
  3: "#D64545",
  4: "#E8B923",
};
const APP_GREEN_RING = "#2E7D4F";

function ringColor(teamNumber: number): string {
  return RING_COLORS[teamNumber] ?? APP_GREEN_RING;
}


/** Área segura dos Stories: nada importante nos 140 px de cima e 200 de baixo. */
const HEADER_TOP = 150;
const HEADER_BOTTOM = 400;
const GOLD_LINE_Y = 410;

/** Campo de x=70 a x=1010. */
const PITCH_LEFT = 70;
const PITCH_RIGHT = 1010;
const PITCH_TOP = 460;
const PITCH_BOTTOM = 1640;
const PITCH_W = PITCH_RIGHT - PITCH_LEFT;
const PITCH_H = PITCH_BOTTOM - PITCH_TOP;

/** Perspectiva leve: fundo de cima com 92% da largura do de baixo. */
const PITCH_TOP_SCALE = 0.92;
/** Espessura de tabuleiro. */
const BOARD_SIDE = 6;
const BOARD_BOTTOM = 22;
const BOARD_COLOR = "#1B4D30";
const BOARD_COLOR_DARK = "#163F27";

function fieldWidthAt(y: number): number {
  const t = (y - PITCH_TOP) / PITCH_H;
  return PITCH_W * (1 - (1 - PITCH_TOP_SCALE) * t);
}
function fieldLeftAt(y: number): number {
  return W / 2 - fieldWidthAt(y) / 2;
}
function fieldRightAt(y: number): number {
  return W / 2 + fieldWidthAt(y) / 2;
}

/** Marcações oficiais (proporções do campo 105 x 68 m). */
const PENALTY_AREA_WIDTH = PITCH_W * 0.59;
const PENALTY_AREA_DEPTH = PITCH_H * 0.178;
const GOAL_AREA_WIDTH = PITCH_W * 0.27;
const GOAL_AREA_DEPTH = PITCH_H * 0.052;
const PENALTY_SPOT_DEPTH = PITCH_H * 0.105;
const ARC_RADIUS = PITCH_H * 0.087;
const CENTER_RADIUS = PITCH_H * 0.087;

/** Jogador. */
const CIRCLE_DIAMETER = 190;
const CIRCLE_MIN_DIAMETER = 150;
const CIRCLE_RING = 8;
const MIN_LABEL_GAP = 12;
const NAME_SIZE_MAX = 30;
const NAME_SIZE_MIN = 22;

/** Medalhão: círculo + pino + sombra + nome (alturas a partir do centro). */
const PIN_TIP_HALF_WIDTH = 22;
const PIN_TIP_HEIGHT = 26;
const PIN_RING = 4;
const PIN_APEX_OFFSET = CIRCLE_RING + PIN_TIP_HEIGHT + PIN_RING; // 38
const SHADOW_CENTER_OFFSET = PIN_APEX_OFFSET + 8; // 46
const SHADOW_RADIUS_Y = 8;
const NAME_TOP_OFFSET = SHADOW_CENTER_OFFSET + SHADOW_RADIUS_Y + 4; // 58
/** Trio: o jogador do meio fica 15 px à frente. */
const TRIO_FORWARD = 15;

const FONT_STACK =
  'Aptos, Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function font(weight: number | string, size: number): string {
  return `${weight} ${size}px ${FONT_STACK}`;
}

export interface StoriesImageInput {
  groupName: string;
  groupLogo: string | null;
  team: DrawTeam;
  dateLabel: string;
  /** URL da foto por jogador (id → URL assinada). */
  photoUrls: Record<string, string | null>;
}

export interface StoriesImageResult {
  blob: Blob;
  fileName: string;
}

/* ------------------------------------------------------------------ */
/* Auxiliares de desenho                                               */
/* ------------------------------------------------------------------ */

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  size: number,
): void {
  const scale = Math.max(size / img.width, size / img.height);
  const width = img.width * scale;
  const height = img.height * scale;
  ctx.drawImage(img, cx - width / 2, cy - height / 2, width, height);
}

function drawCircularLogo(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  diameter: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, diameter / 2, 0, Math.PI * 2);
  ctx.clip();
  drawCover(ctx, img, cx, cy, diameter);
  ctx.restore();
}

/** Texto com espaçamento entre letras, centralizado. */
function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  spacing: number,
): void {
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) + spacing * (chars.length - 1);
  let x = centerX - total / 2;
  ctx.textAlign = "left";
  chars.forEach((char, index) => {
    ctx.fillText(char, x, baselineY);
    x += widths[index] + spacing;
  });
  ctx.textAlign = "center";
}

interface NameLayout {
  text: string;
  size: number;
  boxWidth: number;
  boxHeight: number;
}

/** Largura do texto em maiúsculas com 1 px entre letras. */
function measureSpaced(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
): number {
  ctx.font = font("bold", size);
  const chars = [...text];
  return (
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    (chars.length - 1)
  );
}

/** Nome em MAIÚSCULAS: completo, 80% ou "NOME S." — sem cortar. */
function layoutName(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
): NameLayout {
  const value = name.trim().toUpperCase();
  const limit = maxWidth - 24;

  // Reduz até 80% do tamanho original antes de abreviar.
  const minSize = Math.round(NAME_SIZE_MAX * 0.8);
  let size = NAME_SIZE_MAX;
  while (size > minSize && measureSpaced(ctx, value, size) > limit) {
    size -= 1;
  }

  let text = value;
  if (measureSpaced(ctx, text, size) > limit) {
    const parts = value.split(/\s+/).filter(Boolean);
    text =
      parts.length > 1
        ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`
        : (parts[0] ?? value);
    size = NAME_SIZE_MAX;
    while (size > 20 && measureSpaced(ctx, text, size) > limit) size -= 1;
  }

  const textWidth = Math.min(limit, measureSpaced(ctx, text, size));
  return {
    text,
    size,
    boxWidth: textWidth + 24,
    boxHeight: size + 12,
  };
}

function drawNameChip(
  ctx: CanvasRenderingContext2D,
  layout: NameLayout,
  centerX: number,
  topY: number,
): void {
  const x = Math.min(
    Math.max(6, centerX - layout.boxWidth / 2),
    W - 6 - layout.boxWidth,
  );

  ctx.save();
  roundRect(ctx, x, topY, layout.boxWidth, layout.boxHeight, 12);
  ctx.fillStyle = NAME_FILL;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Texto em maiúsculas com 1 px entre letras
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = NAME_TEXT;
  ctx.font = font("bold", layout.size);
  const chars = [...layout.text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) + (chars.length - 1);
  let cx = x + layout.boxWidth / 2 - total / 2;
  const textY = topY + layout.boxHeight / 2 + 1;
  chars.forEach((char, index) => {
    ctx.fillText(char, cx, textY);
    cx += widths[index] + 1;
  });
  ctx.restore();
  ctx.textBaseline = "alphabetic";
}

/* ------------------------------------------------------------------ */
/* Geração                                                             */
/* ------------------------------------------------------------------ */

export async function generateStoriesImage(
  input: StoriesImageInput,
): Promise<StoriesImageResult> {
  const [groupImg, appImg] = await Promise.all([
    input.groupLogo ? loadImage(input.groupLogo) : Promise.resolve(null),
    loadImage(APP_LOGO),
  ]);

  const photos = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    input.team.players.map(async (player) => {
      const url = input.photoUrls[player.playerId];
      if (!url) return;
      photos.set(player.playerId, await loadImage(url));
    }),
  );

  const canvas = document.createElement("canvas");
  canvas.width = W * RENDER_SCALE;
  canvas.height = H * RENDER_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar a imagem.");

  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";

  // Fundo verde muito escuro
  const background = ctx.createLinearGradient(0, 0, 0, H);
  background.addColorStop(0, BG_TOP);
  background.addColorStop(1, BG_BOTTOM);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);

  /* ---------------------------------------------------------------- */
  /* Cabeçalho (150 a 400)                                             */
  /* ---------------------------------------------------------------- */
  const logoDiameter = 190;
  const logoY = (HEADER_TOP + HEADER_BOTTOM) / 2;
  const brandImg = groupImg ?? appImg;

  if (brandImg) {
    drawCircularLogo(
      ctx,
      brandImg,
      PITCH_LEFT + logoDiameter / 2,
      logoY,
      logoDiameter,
    );
    drawCircularLogo(
      ctx,
      brandImg,
      PITCH_RIGHT - logoDiameter / 2,
      logoY,
      logoDiameter,
    );
  }

  const blockName = 46;
  const blockSpaced = 34;
  const blockBand = 76;
  const blockScheme = 34;
  const gaps = 16;
  const totalHeight =
    blockName + blockSpaced + blockBand + blockScheme + gaps * 3;
  let y = HEADER_TOP + (HEADER_BOTTOM - HEADER_TOP - totalHeight) / 2;

  // Nome do grupo
  // Espaço entre as logos (260..820), com folga: o texto não encosta nelas.
  const groupMaxWidth = 544;
  let groupSize = 42;
  ctx.font = font("bold", groupSize);
  while (
    groupSize > 24 &&
    ctx.measureText(input.groupName).width > groupMaxWidth
  ) {
    groupSize -= 2;
    ctx.font = font("bold", groupSize);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(input.groupName, W / 2, y + 34);
  y += blockName + gaps;

  // ESCALAÇÃO em dourado, com espaçamento
  ctx.fillStyle = GOLD;
  ctx.font = font(600, 28);
  drawSpacedText(ctx, "ESCALAÇÃO", W / 2, y + 25, 9);
  y += blockSpaced + gaps;

  // Faixa do time
  const teamColor = teamJerseyColor(input.team.teamNumber);
  const bandW = 400;
  const bandX = W / 2 - bandW / 2;
  roundRect(ctx, bandX, y, bandW, blockBand, blockBand / 2);
  ctx.fillStyle = teamColor;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.fillStyle = isLightColor(teamColor) ? "#14261E" : "#FFFFFF";
  ctx.font = font("bold", 44);
  ctx.fillText(
    `TIME ${teamLetter(input.team.teamNumber)}`,
    W / 2,
    y + blockBand / 2 + 1,
  );
  ctx.textBaseline = "alphabetic";
  y += blockBand + gaps;

  // Esquema e data
  ctx.fillStyle = "#E8EEEA";
  ctx.font = font(500, 30);
  ctx.fillText(
    `Esquema ${formatEsquema(input.team)} · ${input.dateLabel}`,
    W / 2,
    y + 25,
  );

  // Linha dourada
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PITCH_LEFT, GOLD_LINE_Y);
  ctx.lineTo(PITCH_RIGHT, GOLD_LINE_Y);
  ctx.stroke();

  /* ---------------------------------------------------------------- */
  /* Campo em tabuleiro, com perspectiva leve                          */
  /* ---------------------------------------------------------------- */
  const pitchPath = () => {
    ctx.beginPath();
    ctx.moveTo(fieldLeftAt(PITCH_TOP), PITCH_TOP);
    ctx.lineTo(fieldRightAt(PITCH_TOP), PITCH_TOP);
    ctx.lineTo(fieldRightAt(PITCH_BOTTOM), PITCH_BOTTOM);
    ctx.lineTo(fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM);
    ctx.closePath();
  };

  // Luz suave atrás da metade de cima do campo
  ctx.save();
  ctx.translate(W / 2, PITCH_TOP + PITCH_H * 0.25);
  ctx.scale(1, 700 / 1100);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 550);
  glow.addColorStop(0, "rgba(63,166,106,0.22)");
  glow.addColorStop(1, "rgba(63,166,106,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 550, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sombra projetada do campo no fundo
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#0B1A13";
  pitchPath();
  ctx.fill();
  ctx.restore();

  // Espessura do tabuleiro (laterais e faixa de baixo)
  const boardGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  boardGradient.addColorStop(0, BOARD_COLOR);
  boardGradient.addColorStop(1, BOARD_COLOR_DARK);

  ctx.fillStyle = boardGradient;
  for (const side of [-1, 1] as const) {
    const xTop = side < 0 ? fieldLeftAt(PITCH_TOP) : fieldRightAt(PITCH_TOP);
    const xBottom =
      side < 0 ? fieldLeftAt(PITCH_BOTTOM) : fieldRightAt(PITCH_BOTTOM);
    ctx.beginPath();
    ctx.moveTo(xTop, PITCH_TOP);
    ctx.lineTo(xTop + side * BOARD_SIDE, PITCH_TOP);
    ctx.lineTo(xBottom + side * BOARD_SIDE, PITCH_BOTTOM);
    ctx.lineTo(xBottom, PITCH_BOTTOM);
    ctx.closePath();
    ctx.fill();
  }

  const boardBottomGradient = ctx.createLinearGradient(
    0,
    PITCH_BOTTOM,
    0,
    PITCH_BOTTOM + BOARD_BOTTOM,
  );
  boardBottomGradient.addColorStop(0, BOARD_COLOR);
  boardBottomGradient.addColorStop(1, BOARD_COLOR_DARK);
  ctx.fillStyle = boardBottomGradient;
  ctx.fillRect(
    fieldLeftAt(PITCH_BOTTOM) - BOARD_SIDE,
    PITCH_BOTTOM,
    fieldWidthAt(PITCH_BOTTOM) + BOARD_SIDE * 2,
    BOARD_BOTTOM,
  );

  // Grama
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, PITCH_TOP_COLOR);
  pitchGradient.addColorStop(1, PITCH_BOTTOM_COLOR);
  ctx.fillStyle = pitchGradient;
  pitchPath();
  ctx.fill();

  // Listras horizontais suaves (acompanham a perspectiva)
  const stripes = 12;
  const stripeH = PITCH_H / stripes;
  for (let index = 1; index < stripes; index += 2) {
    const y0 = PITCH_TOP + index * stripeH;
    const y1 = y0 + stripeH;
    ctx.beginPath();
    ctx.moveTo(fieldLeftAt(y0), y0);
    ctx.lineTo(fieldRightAt(y0), y0);
    ctx.lineTo(fieldRightAt(y1), y1);
    ctx.lineTo(fieldLeftAt(y1), y1);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fill();
  }

  // Marcações
  ctx.strokeStyle = LINE_COLOR;
  ctx.fillStyle = LINE_COLOR;
  ctx.lineWidth = 5;

  pitchPath();
  ctx.stroke();

  const midY = PITCH_TOP + PITCH_H / 2;
  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(midY), midY);
  ctx.lineTo(fieldRightAt(midY), midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, midY, CENTER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, midY, 7, 0, Math.PI * 2);
  ctx.fill();

  /** Área como trapézio, acompanhando a perspectiva. */
  const strokeArea = (
    lineY: number,
    direction: -1 | 1,
    widthRatio: number,
    depth: number,
  ) => {
    const farY = lineY + direction * depth;
    const nearWidth = fieldWidthAt(lineY) * widthRatio;
    const farWidth = fieldWidthAt(farY) * widthRatio;
    ctx.beginPath();
    ctx.moveTo(W / 2 - nearWidth / 2, lineY);
    ctx.lineTo(W / 2 + nearWidth / 2, lineY);
    ctx.lineTo(W / 2 + farWidth / 2, farY);
    ctx.lineTo(W / 2 - farWidth / 2, farY);
    ctx.closePath();
    ctx.stroke();
  };

  const penaltyRatio = PENALTY_AREA_WIDTH / PITCH_W;
  const goalAreaRatio = GOAL_AREA_WIDTH / PITCH_W;

  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const direction: -1 | 1 = isBottom ? -1 : 1;

    strokeArea(lineY, direction, penaltyRatio, PENALTY_AREA_DEPTH);
    strokeArea(lineY, direction, goalAreaRatio, GOAL_AREA_DEPTH);

    // Marca do pênalti
    const spotY = lineY + direction * PENALTY_SPOT_DEPTH;
    ctx.beginPath();
    ctx.arc(W / 2, spotY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Meia-lua (só a parte fora da área)
    const outside = PENALTY_AREA_DEPTH - PENALTY_SPOT_DEPTH;
    const offset = Math.sqrt(
      Math.max(0, ARC_RADIUS * ARC_RADIUS - outside * outside),
    );
    const startAngle = Math.atan2(direction * outside, offset);
    const endAngle = Math.atan2(direction * outside, -offset);
    ctx.beginPath();
    if (isBottom) {
      ctx.arc(W / 2, spotY, ARC_RADIUS, startAngle, endAngle, true);
    } else {
      ctx.arc(W / 2, spotY, ARC_RADIUS, startAngle, endAngle, false);
    }
    ctx.stroke();
  }

  // Arcos de escanteio
  const cornerR = 30;
  const corners: Array<[number, number, number, number]> = [
    [fieldLeftAt(PITCH_TOP), PITCH_TOP, 0, Math.PI / 2],
    [fieldRightAt(PITCH_TOP), PITCH_TOP, Math.PI / 2, Math.PI],
    [fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM, -Math.PI / 2, 0],
    [fieldRightAt(PITCH_BOTTOM), PITCH_BOTTOM, Math.PI, Math.PI * 1.5],
  ];
  for (const [x, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(x, cy, cornerR, start, end);
    ctx.stroke();
  }

  // Gols com rede desenhada para fora do campo
  const goalDepth = 36;
  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const netY = isBottom ? lineY : lineY - goalDepth;
    const goalW = 240 * (fieldWidthAt(lineY) / PITCH_W);
    const goalX = W / 2 - goalW / 2;

    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(goalX, lineY);
    ctx.lineTo(goalX, netY);
    ctx.lineTo(goalX + goalW, netY);
    ctx.lineTo(goalX + goalW, lineY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 1.5;
    for (let x = goalX + 24; x < goalX + goalW; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, netY);
      ctx.lineTo(x, lineY);
      ctx.stroke();
    }
    for (let netLine = 12; netLine < goalDepth; netLine += 12) {
      const yLine = isBottom ? lineY + netLine : lineY - netLine;
      ctx.beginPath();
      ctx.moveTo(goalX, yLine);
      ctx.lineTo(goalX + goalW, yLine);
      ctx.stroke();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Jogadores                                                         */
  /* ---------------------------------------------------------------- */
  const byPosition = new Map<Position, DrawPlayer[]>();
  for (const player of input.team.players) {
    const raw = (player.position ?? "").trim().toLowerCase();
    const position: Position =
      raw === "goleiro"
        ? "Goleiro"
        : raw === "zagueiro"
          ? "Zagueiro"
          : raw === "atacante"
            ? "Atacante"
            : "Meia";
    const list = byPosition.get(position) ?? [];
    list.push(player);
    byPosition.set(position, list);
  }

  const outfield = (["Zagueiro", "Meia", "Atacante"] as Position[]).filter(
    (position) => (byPosition.get(position)?.length ?? 0) > 0,
  );
  const hasGoalkeeper = (byPosition.get("Goleiro")?.length ?? 0) > 0;

  const orderedBands: Position[] = hasGoalkeeper
    ? ["Goleiro", ...outfield]
    : [...outfield];

  // Faixas com a mesma distância vertical: goleiro 9%, atacantes 80%.
  const firstPct = hasGoalkeeper ? 0.09 : 0.2;
  const lastPct = 0.8;
  const bandPcts =
    orderedBands.length <= 1
      ? [0.5]
      : orderedBands.map(
          (_, index) =>
            firstPct + ((lastPct - firstPct) * index) / (orderedBands.length - 1),
        );

  const XPCT: Record<number, number[]> = {
    1: [0.5],
    2: [0.35, 0.65],
    3: [0.25, 0.5, 0.75],
    4: [0.2, 0.4, 0.6, 0.8],
  };

  const ring = ringColor(input.team.teamNumber);

  // Diâmetro único: limitado pelo espaço horizontal (círculo + pino).
  let diameter = CIRCLE_DIAMETER;
  orderedBands.forEach((position, bandIndex) => {
    const count = byPosition.get(position)?.length ?? 0;
    if (count < 2) return;
    const bandWidth = fieldWidthAt(
      PITCH_BOTTOM - PITCH_H * bandPcts[bandIndex],
    );
    const pcts = XPCT[count];
    const minSpacing = pcts
      ? Math.min(...pcts.slice(1).map((pct, index) => pct - pcts[index])) *
        bandWidth
      : (0.6 * bandWidth) / (count - 1);
    diameter = Math.min(
      diameter,
      minSpacing - (2 * (CIRCLE_RING + PIN_RING) + 8),
    );
  });
  diameter = Math.max(CIRCLE_MIN_DIAMETER, Math.min(CIRCLE_DIAMETER, diameter));

  // Encaixe vertical: precisa caber o pino do jogador de baixo e o nome do de cima.
  const maxChipHeight = NAME_SIZE_MAX + 12;
  // Inclui o avanço do trio (o do meio sobe 15 px).
  const requiredGap = (r: number) =>
    2 * r +
    (CIRCLE_RING + PIN_RING) +
    NAME_TOP_OFFSET +
    maxChipHeight +
    TRIO_FORWARD +
    6;

  const nominalYs = bandPcts.map((pct) => PITCH_BOTTOM - PITCH_H * pct);
  const bottomLimit = (r: number) =>
    PITCH_BOTTOM - 6 - (r + NAME_TOP_OFFSET + maxChipHeight);

  const layoutFor = (r: number): number[] => {
    const ys = [...nominalYs];
    ys[0] = Math.min(ys[0], bottomLimit(r));
    for (let index = 1; index < ys.length; index += 1) {
      ys[index] = Math.min(ys[index], ys[index - 1] - requiredGap(r));
    }
    return ys;
  };

  // Primeiro diminui os círculos; só depois desloca as faixas.
  let radius = diameter / 2;
  let bandYs = layoutFor(radius);
  if (bandYs.some((value, index) => index > 0 && value < nominalYs[index] - 0.5)) {
    radius = CIRCLE_MIN_DIAMETER / 2;
    bandYs = layoutFor(radius);
  }

  orderedBands.forEach((position, bandIndex) => {
    const players = byPosition.get(position) ?? [];
    if (players.length === 0) return;

    const count = players.length;
    const centerY = bandYs[bandIndex];
    const pcts =
      XPCT[count] ??
      Array.from(
        { length: count },
        (_, index) => 0.2 + (0.6 * index) / (count - 1),
      );

    // Duplas na mesma altura; trio com o do meio 15 px à frente.
    const offsets =
      count === 3 ? [0, -TRIO_FORWARD, 0] : new Array<number>(count).fill(0);

    const bandLeft = fieldLeftAt(centerY);
    const bandWidth = fieldWidthAt(centerY);
    const xs = pcts.map((pct) => bandLeft + pct * bandWidth);

    players.forEach((player, index) => {
      const x = xs[index];
      const cy = centerY + (offsets[index] ?? 0);
      const photo = photos.get(player.playerId) ?? null;
      // Jogadores de cima com até 95% do tamanho dos de baixo.
      const sizeScale = 1 - 0.05 * ((PITCH_BOTTOM - cy) / PITCH_H);
      const playerRadius = radius * sizeScale;
      const outerRadius = playerRadius + CIRCLE_RING;
      const ringRadius = outerRadius + PIN_RING;

      // Medalhão: anel fino do time em volta do círculo e da ponta, com sombra
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.beginPath();
      ctx.arc(x, cy, ringRadius, 0, Math.PI * 2);
      ctx.moveTo(x - (PIN_TIP_HALF_WIDTH + PIN_RING), cy + playerRadius - 14);
      ctx.lineTo(x, cy + playerRadius + PIN_APEX_OFFSET);
      ctx.lineTo(x + (PIN_TIP_HALF_WIDTH + PIN_RING), cy + playerRadius - 14);
      ctx.closePath();
      ctx.fillStyle = ring;
      ctx.fill();
      ctx.restore();

      // Borda branca (8 px) que termina na ponta triangular do pino
      ctx.beginPath();
      ctx.arc(x, cy, outerRadius, 0, Math.PI * 2);
      ctx.moveTo(x - PIN_TIP_HALF_WIDTH, cy + playerRadius - 10);
      ctx.lineTo(x, cy + playerRadius + CIRCLE_RING + PIN_TIP_HEIGHT);
      ctx.lineTo(x + PIN_TIP_HALF_WIDTH, cy + playerRadius - 10);
      ctx.closePath();
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();

      // Foto (ou iniciais na cor do time) + brilho de vidro
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, cy, playerRadius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = PLAYER_FILL;
      ctx.fillRect(x - playerRadius, cy - playerRadius, playerRadius * 2, playerRadius * 2);
      if (photo) {
        drawCover(ctx, photo, x, cy, playerRadius * 2);
      } else {
        ctx.fillStyle = ring;
        ctx.textAlign = "center";
        ctx.font = font("bold", Math.round(playerRadius * 0.78));
        ctx.fillText(
          nameInitials(player.playerName),
          x,
          cy + playerRadius * 0.27,
        );
      }

      // Brilho: arco no terço de cima, branco 25% -> 0%
      const chord = playerRadius / 3;
      const chordX = Math.sqrt(
        Math.max(0, playerRadius * playerRadius - chord * chord),
      );
      ctx.beginPath();
      ctx.moveTo(x + chordX, cy - chord);
      ctx.arc(
        x,
        cy,
        playerRadius,
        Math.atan2(-chord, chordX),
        Math.atan2(-chord, -chordX),
        true,
      );
      ctx.closePath();
      const shine = ctx.createLinearGradient(
        0,
        cy - playerRadius,
        0,
        cy - chord,
      );
      shine.addColorStop(0, "rgba(255,255,255,0.25)");
      shine.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = shine;
      ctx.fill();
      ctx.restore();

      // Sombra no gramado, logo abaixo da ponta
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.ellipse(
        x,
        cy + playerRadius + SHADOW_CENTER_OFFSET,
        35,
        SHADOW_RADIUS_Y,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fill();
      ctx.restore();

      // Nome (etiqueta) abaixo da sombra, para todos
      const neighborGap = (() => {
        if (count === 1) return PITCH_W * 0.45;
        const gaps: number[] = [];
        if (index > 0) gaps.push(x - xs[index - 1]);
        if (index < count - 1) gaps.push(xs[index + 1] - x);
        return gaps.length > 0 ? Math.min(...gaps) : PITCH_W * 0.45;
      })();
      const maxLabelWidth = Math.min(420, Math.max(150, neighborGap - 10));
      const layout = layoutName(ctx, player.playerName, maxLabelWidth);
      drawNameChip(ctx, layout, x, cy + playerRadius + NAME_TOP_OFFSET);
    });
  });

  /* ---------------------------------------------------------------- */
  /* Rodapé (acima dos 200 px finais)                                  */
  /* ---------------------------------------------------------------- */
  const footerY = 1698;
  const footerText = `Feito com o app ${APP_NAME}`;
  ctx.font = font(500, 24);
  const footerTextWidth = ctx.measureText(footerText).width;
  const logoSize = 30;
  const totalFooter = logoSize + 12 + footerTextWidth;
  const footerStart = (W - totalFooter) / 2;

  if (appImg) {
    drawCircularLogo(
      ctx,
      appImg,
      footerStart + logoSize / 2,
      footerY,
      logoSize,
    );
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#AFC4B8";
  ctx.fillText(footerText, footerStart + logoSize + 12, footerY + 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Vinheta: cantos da imagem 15% mais escuros
  const cornerDistance = Math.hypot(W / 2, H / 2);
  const vignette = ctx.createRadialGradient(
    W / 2,
    H / 2,
    cornerDistance * 0.5,
    W / 2,
    H / 2,
    cornerDistance,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.15)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Não foi possível gerar a imagem."));
    }, "image/png");
  });

  const dateSlug = input.dateLabel
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return {
    blob,
    fileName: `escalacao-time-${teamLetter(input.team.teamNumber).toLowerCase()}${
      dateSlug ? `-${dateSlug}` : ""
    }.png`,
  };
}
