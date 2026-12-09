import type { DrawPlayer, DrawTeam, Position } from "@/types";
import { APP_LOGO, APP_NAME } from "@/lib/brand";
import { formatEsquema } from "@/lib/format";
import { teamLetter } from "@/lib/teamName";
import { isLightColor } from "@/lib/teamColors";
import { nameInitials } from "@/lib/initials";
import { loadImage } from "@/lib/imageUtils";

const W = 1080;
const H = 1920;
const RENDER_SCALE = 2;

/** Área segura dos Stories: nada importante nos 140 de cima e 200 de baixo. */
const SAFE_TOP = 140;
const SAFE_BOTTOM = H - 200;

/** Cabeçalho, campo e rodapé. */
const HEADER_TOP = SAFE_TOP + 10;
const HEADER_BG_H = 418;
const PITCH_TOP = 450;
const PITCH_BOTTOM = 1580;
const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;
const PITCH_TOP_WIDTH = 900;
const PITCH_BOTTOM_WIDTH = 1000;

/** Referências oficiais: campo de 105 m x 68 m. */
const FIELD_LENGTH_PX = PITCH_HEIGHT;
const PENALTY_AREA_WIDTH_PCT = 0.59;
const PENALTY_AREA_DEPTH = FIELD_LENGTH_PX * 0.16;
const GOAL_AREA_WIDTH_PCT = 0.27;
const GOAL_AREA_DEPTH = FIELD_LENGTH_PX * 0.05;
const PENALTY_SPOT_DEPTH = FIELD_LENGTH_PX * 0.105;
const ARC_RADIUS = FIELD_LENGTH_PX * 0.087;

const PLAYER_DIAMETER = 190;
const PLAYER_MIN_DIAMETER = 150;
const PLAYER_RING = 8;
const NAME_HALF_CHIP = 26;
const MIN_SIDE_MARGIN = 150;
const MIN_GAP = 30;
const GOLD = "#C9A24B";

const FONT_STACK =
  'Aptos, Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const NAME_STACK =
  '"Bebas Neue", "Oswald", "Arial Narrow", Impact, sans-serif';

function font(weight: number | string, size: number): string {
  return `${weight} ${size}px ${FONT_STACK}`;
}

function nameFont(size: number): string {
  return `700 ${size}px ${NAME_STACK}`;
}

export interface StoriesImageInput {
  groupName: string;
  groupLogo: string | null;
  team: DrawTeam;
  dateLabel: string;
  /** Cor do colete do time (hex). */
  jerseyColor: string;
  /** URL da foto por jogador (id → URL assinada). */
  photoUrls: Record<string, string | null>;
}

export interface StoriesImageResult {
  blob: Blob;
  fileName: string;
}

/* ------------------------------------------------------------------ */
/* Geometria do campo (perspectiva leve)                               */
/* ------------------------------------------------------------------ */

function fieldWidthAt(y: number): number {
  const ratio = (y - PITCH_TOP) / PITCH_HEIGHT;
  return PITCH_TOP_WIDTH + (PITCH_BOTTOM_WIDTH - PITCH_TOP_WIDTH) * ratio;
}

function fieldLeftAt(y: number): number {
  return W / 2 - fieldWidthAt(y) / 2;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ------------------------------------------------------------------ */
/* Desenho                                                             */
/* ------------------------------------------------------------------ */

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

/** Texto com espaçamento entre letras. */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  spacing: number,
): void {
  const chars = [...text];
  const width =
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    spacing * (chars.length - 1);
  let x = centerX - width / 2;
  ctx.textAlign = "left";
  for (const char of chars) {
    ctx.fillText(char, x, y);
    x += ctx.measureText(char).width + spacing;
  }
  ctx.textAlign = "center";
}

/** Nome em maiúsculas: completo, reduzido ou "LUCAS P.". */
function fitName(
  ctx: CanvasRenderingContext2D,
  rawName: string,
  maxWidth: number,
): { text: string; size: number } {
  const name = rawName.trim().toUpperCase();
  let size = 40;
  const measure = (value: string, fontSize: number) => {
    ctx.font = nameFont(fontSize);
    return ctx.measureText(value).width;
  };

  while (size > 30 && measure(name, size) > maxWidth) size -= 2;
  if (measure(name, size) <= maxWidth) return { text: name, size };

  const parts = name.split(/\s+/).filter(Boolean);
  const short =
    parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`
      : parts[0] ?? name;

  let shortSize = 40;
  while (shortSize > 26 && measure(short, shortSize) > maxWidth) shortSize -= 2;

  return { text: short, size: shortSize };
}

/** Etiqueta presa na base do círculo (metade para dentro, metade para fora). */
function drawNameChip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  circleBottomY: number,
  playerName: string,
  maxWidth: number,
): void {
  const { text, size } = fitName(ctx, playerName, maxWidth - 26);
  const textWidth = ctx.measureText(text).width;
  const boxWidth = Math.min(maxWidth, textWidth + 26);
  const boxHeight = size + 12;
  const boxX = Math.min(Math.max(6, cx - boxWidth / 2), W - 6 - boxWidth);
  const boxY = circleBottomY - boxHeight / 2;

  const previousBaseline = ctx.textBaseline;
  ctx.save();
  roundRect(ctx, boxX, boxY, boxWidth, boxHeight, boxHeight / 2);
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.lineWidth = 2;
  ctx.font = nameFont(size);
  ctx.strokeText(text, boxX + boxWidth / 2, boxY + boxHeight / 2 + 1);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(text, boxX + boxWidth / 2, boxY + boxHeight / 2 + 1);
  ctx.restore();
  ctx.textBaseline = previousBaseline;
}

/** Curva suave da faixa: pontas 20 px mais recuadas, simétrica. */
function bandOffset(index: number, count: number): number {
  if (count < 3) return 0;
  const depth = Math.min(index, count - 1 - index);
  if (depth === 0) return 20;
  if (depth === 1) return 10;
  return 0;
}

/**
 * Escalação do time para os Stories (1080x1920).
 * Fundo de estádio desenhado por código, campo com marcações oficiais e
 * jogadores nas faixas do esquema, com a cor de colete do time.
 */
export async function generateStoriesImage(
  input: StoriesImageInput,
): Promise<StoriesImageResult> {
  const jersey = input.jerseyColor;
  const lightJersey = isLightColor(jersey);

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.load('40px "Bebas Neue"');
      await document.fonts.load('700 40px "Bebas Neue"');
    } catch {
      // Sem a fonte condensada, usa a pilha de fallback.
    }
  }

  const [groupImg, appImg] = await Promise.all([
    input.groupLogo ? loadImage(input.groupLogo) : Promise.resolve(null),
    loadImage(APP_LOGO),
  ]);
  const brandImg = groupImg ?? appImg;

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

  /* ---------------------------------------------------------------- */
  /* Estádio: fundo escuro, refletores e névoa na cor do time          */
  /* ---------------------------------------------------------------- */
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#04120C");
  base.addColorStop(0.45, "#0A2118");
  base.addColorStop(1, "#04120C");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  for (const direction of [1, -1]) {
    const originX = direction === 1 ? 0 : W;
    const beam = ctx.createLinearGradient(
      originX,
      0,
      originX + direction * 620,
      1320,
    );
    beam.addColorStop(0, "rgba(255,255,255,0.20)");
    beam.addColorStop(0.45, "rgba(255,255,255,0.07)");
    beam.addColorStop(1, "rgba(255,255,255,0)");

    ctx.beginPath();
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX + direction * 200, 0);
    ctx.lineTo(originX + direction * 780, 1340);
    ctx.lineTo(originX + direction * 110, 1340);
    ctx.closePath();
    ctx.fillStyle = beam;
    ctx.fill();
  }

  const fog = ctx.createRadialGradient(540, 980, 120, 540, 980, 820);
  fog.addColorStop(0, hexToRgba(jersey, 0.30));
  fog.addColorStop(0.55, hexToRgba(jersey, 0.12));
  fog.addColorStop(1, hexToRgba(jersey, 0));
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(540, 760, 40, 540, 760, 620);
  glow.addColorStop(0, hexToRgba(jersey, 0.22));
  glow.addColorStop(1, hexToRgba(jersey, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  /* ---------------------------------------------------------------- */
  /* Cabeçalho (abaixo dos 140 px)                                     */
  /* ---------------------------------------------------------------- */
  ctx.fillStyle = "rgba(6,22,15,0.55)";
  ctx.fillRect(0, 0, W, HEADER_BG_H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, HEADER_BG_H, W, 2);

  if (brandImg) {
    for (const cx of [112, W - 112]) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, HEADER_TOP + 70, 70, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, brandImg, cx, HEADER_TOP + 70, 140);
      ctx.restore();
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  let groupSize = 44;
  ctx.font = font("bold", groupSize);
  while (groupSize > 24 && ctx.measureText(input.groupName).width > 620) {
    groupSize -= 2;
    ctx.font = font("bold", groupSize);
  }
  ctx.fillText(input.groupName, W / 2, HEADER_TOP + 86);

  ctx.fillStyle = GOLD;
  ctx.font = font("bold", 20);
  drawTracked(ctx, "ESCALAÇÃO", W / 2, HEADER_TOP + 156, 7);

  // Faixa com a letra do time na cor do colete
  const pillW = 400;
  const pillH = 68;
  const pillX = W / 2 - pillW / 2;
  const pillY = HEADER_TOP + 168;
  ctx.beginPath();
  const pillR = pillH / 2;
  ctx.moveTo(pillX + pillR, pillY);
  ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, pillR);
  ctx.arcTo(pillX + pillW, pillY + pillH, pillX, pillY + pillH, pillR);
  ctx.arcTo(pillX, pillY + pillH, pillX, pillY, pillR);
  ctx.arcTo(pillX, pillY, pillX + pillW, pillY, pillR);
  ctx.closePath();
  ctx.fillStyle = jersey;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = lightJersey ? "#14251C" : "#FFFFFF";
  ctx.font = font("bold", 50);
  ctx.fillText(
    `TIME ${teamLetter(input.team.teamNumber)}`,
    W / 2,
    pillY + pillH / 2 + 16,
  );

  ctx.fillStyle = "#D9E4DD";
  ctx.font = font(600, 26);
  ctx.fillText(
    `Esquema ${formatEsquema(input.team)} · ${input.dateLabel}`,
    W / 2,
    HEADER_TOP + 260,
  );

  /* ---------------------------------------------------------------- */
  /* Campo                                                             */
  /* ---------------------------------------------------------------- */
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, "#2E7C4E");
  pitchGradient.addColorStop(0.5, "#2A7047");
  pitchGradient.addColorStop(1, "#1F5B3A");

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(PITCH_TOP), PITCH_TOP);
  ctx.lineTo(fieldLeftAt(PITCH_TOP) + fieldWidthAt(PITCH_TOP), PITCH_TOP);
  ctx.lineTo(
    fieldLeftAt(PITCH_BOTTOM) + fieldWidthAt(PITCH_BOTTOM),
    PITCH_BOTTOM,
  );
  ctx.lineTo(fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM);
  ctx.closePath();
  ctx.fillStyle = pitchGradient;
  ctx.fill();
  ctx.restore();

  // Faixas de grama
  const stripes = 10;
  const stripeHeight = PITCH_HEIGHT / stripes;
  for (let index = 1; index < stripes; index += 2) {
    const y0 = PITCH_TOP + index * stripeHeight;
    const y1 = y0 + stripeHeight;
    ctx.beginPath();
    ctx.moveTo(fieldLeftAt(y0), y0);
    ctx.lineTo(fieldLeftAt(y0) + fieldWidthAt(y0), y0);
    ctx.lineTo(fieldLeftAt(y1) + fieldWidthAt(y1), y1);
    ctx.lineTo(fieldLeftAt(y1), y1);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fill();
  }

  // Marcações
  const lineColor = "rgba(255,255,255,0.55)";
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(PITCH_TOP), PITCH_TOP);
  ctx.lineTo(fieldLeftAt(PITCH_TOP) + fieldWidthAt(PITCH_TOP), PITCH_TOP);
  ctx.lineTo(
    fieldLeftAt(PITCH_BOTTOM) + fieldWidthAt(PITCH_BOTTOM),
    PITCH_BOTTOM,
  );
  ctx.lineTo(fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM);
  ctx.closePath();
  ctx.stroke();

  const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;
  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(midY), midY);
  ctx.lineTo(fieldLeftAt(midY) + fieldWidthAt(midY), midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, midY, ARC_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, midY, 8, 0, Math.PI * 2);
  ctx.fillStyle = lineColor;
  ctx.fill();

  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const direction = isBottom ? -1 : 1;

    const backY = lineY + direction * PENALTY_AREA_DEPTH;
    const areaFrontW = PENALTY_AREA_WIDTH_PCT * fieldWidthAt(lineY);
    const areaBackW = PENALTY_AREA_WIDTH_PCT * fieldWidthAt(backY);

    ctx.beginPath();
    ctx.moveTo(W / 2 - areaFrontW / 2, lineY);
    ctx.lineTo(W / 2 + areaFrontW / 2, lineY);
    ctx.lineTo(W / 2 + areaBackW / 2, backY);
    ctx.lineTo(W / 2 - areaBackW / 2, backY);
    ctx.closePath();
    ctx.stroke();

    const goalAreaBackY = lineY + direction * GOAL_AREA_DEPTH;
    const goalAreaFrontW = GOAL_AREA_WIDTH_PCT * fieldWidthAt(lineY);
    const goalAreaBackW = GOAL_AREA_WIDTH_PCT * fieldWidthAt(goalAreaBackY);

    ctx.beginPath();
    ctx.moveTo(W / 2 - goalAreaFrontW / 2, lineY);
    ctx.lineTo(W / 2 + goalAreaFrontW / 2, lineY);
    ctx.lineTo(W / 2 + goalAreaBackW / 2, goalAreaBackY);
    ctx.lineTo(W / 2 - goalAreaBackW / 2, goalAreaBackY);
    ctx.closePath();
    ctx.stroke();

    const spotY = lineY + direction * PENALTY_SPOT_DEPTH;
    ctx.beginPath();
    ctx.arc(W / 2, spotY, 7, 0, Math.PI * 2);
    ctx.fillStyle = lineColor;
    ctx.fill();

    const dy = Math.abs(backY - spotY);
    const dx = Math.sqrt(Math.max(0, ARC_RADIUS * ARC_RADIUS - dy * dy));
    if (dx > 0) {
      const angleA = Math.atan2(isBottom ? -dy : dy, dx);
      const angleB = Math.atan2(isBottom ? -dy : dy, -dx);
      ctx.beginPath();
      if (isBottom) {
        ctx.arc(W / 2, spotY, ARC_RADIUS, angleA, angleB, true);
      } else {
        ctx.arc(W / 2, spotY, ARC_RADIUS, angleA, angleB, false);
      }
      ctx.stroke();
    }
  }

  const cornerRadius = 34;
  const corners: Array<[number, number, number, number]> = [
    [fieldLeftAt(PITCH_TOP), PITCH_TOP, 0, Math.PI / 2],
    [
      fieldLeftAt(PITCH_TOP) + fieldWidthAt(PITCH_TOP),
      PITCH_TOP,
      Math.PI / 2,
      Math.PI,
    ],
    [fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM, -Math.PI / 2, 0],
    [
      fieldLeftAt(PITCH_BOTTOM) + fieldWidthAt(PITCH_BOTTOM),
      PITCH_BOTTOM,
      Math.PI,
      Math.PI * 1.5,
    ],
  ];
  for (const [x, y, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, cornerRadius, start, end);
    ctx.stroke();
  }

  // Gols: redes fora do campo
  const goalW = 260;
  const goalDepth = 28;
  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const goalX = W / 2 - goalW / 2;
    const goalY = isBottom ? lineY : lineY - goalDepth;

    ctx.fillStyle = "rgba(8,26,18,0.55)";
    ctx.fillRect(goalX, goalY, goalW, goalDepth);

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 6;
    ctx.strokeRect(goalX, goalY, goalW, goalDepth);

    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    for (let x = goalX + 25; x < goalX + goalW; x += 25) {
      ctx.beginPath();
      ctx.moveTo(x, goalY);
      ctx.lineTo(x, goalY + goalDepth);
      ctx.stroke();
    }
    for (let y = goalY + 18; y < goalY + goalDepth; y += 18) {
      ctx.beginPath();
      ctx.moveTo(goalX, y);
      ctx.lineTo(goalX + goalW, y);
      ctx.stroke();
    }
  }

  // Vinheta leve nos cantos
  const vignette = ctx.createRadialGradient(
    W / 2,
    H / 2,
    520,
    W / 2,
    H / 2,
    1180,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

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

  const linePcts =
    outfield.length >= 3
      ? [0.25, 0.5, 0.76]
      : outfield.length === 2
        ? [0.3, 0.7]
        : [0.5];

  let radius = PLAYER_DIAMETER / 2;
  for (const position of [...outfield, "Goleiro" as Position]) {
    const count = byPosition.get(position)?.length ?? 0;
    if (count < 5) continue;
    const width =
      fieldWidthAt(PITCH_TOP + PITCH_HEIGHT * 0.5) - 2 * MIN_SIDE_MARGIN;
    const step = width / (count - 1);
    radius = Math.min(
      radius,
      Math.max(PLAYER_MIN_DIAMETER / 2, (step - MIN_GAP) / 2),
    );
  }

  const lineBands = outfield.map((position, index) => ({
    position,
    y: Math.max(
      PITCH_TOP + radius + 12,
      Math.min(PITCH_BOTTOM - radius - 12, PITCH_BOTTOM - PITCH_HEIGHT * linePcts[index]),
    ),
  }));

  const bands: Array<{ position: Position; y: number }> = [];

  const goalkeeper = byPosition.get("Goleiro") ?? [];
  if (goalkeeper.length > 0) {
    const naturalY = PITCH_BOTTOM - PITCH_HEIGHT * 0.06;
    const lastChipBottom = lineBands.length
      ? Math.max(
          ...lineBands.map(
            (band) => band.y + radius + NAME_HALF_CHIP + 20,
          ),
        )
      : 0;
    const y = Math.max(naturalY, lastChipBottom + 4 + radius);
    bands.push({ position: "Goleiro", y });
  }
  bands.push(...lineBands);

  const XPCT: Record<number, number[]> = {
    1: [0.5],
    2: [0.32, 0.68],
    3: [0.2, 0.5, 0.8],
    4: [0.15, 0.38, 0.62, 0.85],
  };

  for (const band of bands) {
    const players = byPosition.get(band.position) ?? [];
    if (players.length === 0) continue;

    const count = players.length;
    const width = fieldWidthAt(band.y);
    const left = fieldLeftAt(band.y);

    const xPcts =
      XPCT[count] ??
      Array.from(
        { length: count },
        (_, index) => 0.15 + (0.7 * index) / (count - 1),
      );

    const xs = xPcts.map((pct) => {
      const x = left + pct * width;
      return Math.min(
        left + width - MIN_SIDE_MARGIN,
        Math.max(left + MIN_SIDE_MARGIN, x),
      );
    });

    players.forEach((player, index) => {
      const x = xs[index];
      const y = band.y + bandOffset(index, count);
      const photo = photos.get(player.playerId) ?? null;

      // Borda do círculo na cor do colete, com contorno branco fino
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.beginPath();
      ctx.arc(x, y, radius + PLAYER_RING, 0, Math.PI * 2);
      ctx.fillStyle = jersey;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(x, y, radius + PLAYER_RING + 1, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Foto (ou iniciais na cor do colete)
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      if (photo) {
        drawCover(ctx, photo, x, y, radius * 2);
      } else {
        ctx.fillStyle = "#F3F6F4";
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        ctx.fillStyle = lightJersey ? "#6B5A18" : jersey;
        ctx.textAlign = "center";
        ctx.font = font("bold", Math.round(radius * 0.8));
        ctx.fillText(nameInitials(player.playerName), x, y + radius * 0.28);
      }
      ctx.restore();

      // Nome preso na base do círculo
      const neighborGap = (() => {
        if (count === 1) return 420;
        const distances: number[] = [];
        if (index > 0) distances.push(Math.abs(x - xs[index - 1]));
        if (index < count - 1) distances.push(Math.abs(xs[index + 1] - x));
        return distances.length > 0 ? Math.min(...distances) : 420;
      })();
      const maxLabelWidth = Math.min(420, Math.max(170, neighborGap - 6));

      drawNameChip(
        ctx,
        x,
        y + radius + PLAYER_RING,
        player.playerName,
        maxLabelWidth,
      );
    });
  }

  /* ---------------------------------------------------------------- */
  /* Rodapé (termina acima dos 200 px finais)                          */
  /* ---------------------------------------------------------------- */
  const footerText = `Feito com o app ${APP_NAME}`;
  const logoSize = 22;
  const gap = 10;
  ctx.font = font(500, 20);
  const textWidth = ctx.measureText(footerText).width;
  const totalWidth = logoSize + gap + textWidth;
  const startX = (W - totalWidth) / 2;
  const footerCenterY = SAFE_BOTTOM - 14;

  if (appImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      startX + logoSize / 2,
      footerCenterY,
      logoSize / 2,
      0,
      Math.PI * 2,
    );
    ctx.clip();
    drawCover(ctx, appImg, startX + logoSize / 2, footerCenterY, logoSize);
    ctx.restore();
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#AFC4B8";
  ctx.font = font(500, 20);
  ctx.fillText(footerText, startX + logoSize + gap, footerCenterY + 7);
  ctx.textAlign = "center";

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
