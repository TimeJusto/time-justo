import type { DrawPlayer, DrawTeam, Position } from "@/types";
import { APP_LOGO, APP_NAME } from "@/lib/brand";
import { formatEsquema } from "@/lib/format";
import { teamLetter } from "@/lib/teamName";
import { nameInitials } from "@/lib/initials";
import { loadImage } from "@/lib/imageUtils";

const W = 1080;
const H = 1920;
const RENDER_SCALE = 2;

/** Campo: 380 a 1800, quase toda a largura (base 1000, topo 900). */
const HEADER_H = 380;
const PITCH_TOP = 380;
const PITCH_BOTTOM = 1800;
const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;
const PITCH_TOP_WIDTH = 900;
const PITCH_BOTTOM_WIDTH = 1000;

const PLAYER_DIAMETER = 190;
const PLAYER_MIN_DIAMETER = 150;
const PLAYER_RING = 8;
const MIN_SIDE_MARGIN = 150;
const MIN_GAP = 30;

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
/* Geometria do campo (perspectiva leve)                               */
/* ------------------------------------------------------------------ */

function fieldWidthAt(y: number): number {
  const ratio = (y - PITCH_TOP) / PITCH_HEIGHT;
  return PITCH_TOP_WIDTH + (PITCH_BOTTOM_WIDTH - PITCH_TOP_WIDTH) * ratio;
}

function fieldLeftAt(y: number): number {
  return W / 2 - fieldWidthAt(y) / 2;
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

/** Escolhe o nome que caiba: completo, reduzido ou "Nome S.". */
function fitName(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
): { text: string; size: number } {
  let size = 40;
  const measure = (value: string, fontSize: number) => {
    ctx.font = font("bold", fontSize);
    return ctx.measureText(value).width;
  };

  while (size > 30 && measure(name, size) > maxWidth) size -= 2;
  if (measure(name, size) <= maxWidth) return { text: name, size };

  const parts = name.trim().split(/\s+/).filter(Boolean);
  const short =
    parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`
      : parts[0] ?? name;

  let shortSize = 40;
  while (shortSize > 26 && measure(short, shortSize) > maxWidth) shortSize -= 2;

  return { text: short, size: shortSize };
}

function drawNameChip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  name: string,
  maxWidth: number,
): void {
  const { text, size } = fitName(ctx, name, maxWidth - 32);
  const textWidth = ctx.measureText(text).width;
  const boxWidth = Math.min(maxWidth, textWidth + 32);
  const boxHeight = size + 18;
  const boxX = Math.min(Math.max(6, cx - boxWidth / 2), W - 6 - boxWidth);

  const previousBaseline = ctx.textBaseline;
  ctx.save();
  roundRect(ctx, boxX, y, boxWidth, boxHeight, boxHeight / 2);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fill();

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = font("bold", size);
  ctx.fillText(text, boxX + boxWidth / 2, y + boxHeight / 2 + 1);
  ctx.restore();
  ctx.textBaseline = previousBaseline;
}

/**
 * Escalação do time para os Stories (1080x1920).
 * Campo com todas as marcações, jogadores nas faixas do esquema e nome em
 * etiqueta escura logo abaixo do círculo.
 */
export async function generateStoriesImage(
  input: StoriesImageInput,
): Promise<StoriesImageResult> {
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

  // Fundo (verde escuro fora do campo e no rodapé)
  ctx.fillStyle = "#0F2A20";
  ctx.fillRect(0, 0, W, H);

  /* ---------------------------------------------------------------- */
  /* Topo                                                              */
  /* ---------------------------------------------------------------- */
  ctx.fillStyle = "#243F35";
  ctx.fillRect(0, 0, W, HEADER_H);

  if (brandImg) {
    for (const cx of [112, W - 112]) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, 104, 70, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, brandImg, cx, 104, 140);
      ctx.restore();
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  let groupSize = 48;
  ctx.font = font("bold", groupSize);
  while (groupSize > 26 && ctx.measureText(input.groupName).width > 640) {
    groupSize -= 2;
    ctx.font = font("bold", groupSize);
  }
  ctx.fillText(input.groupName, W / 2, 118);

  // Faixa com a letra do time
  const pillW = 440;
  const pillH = 92;
  const pillX = W / 2 - pillW / 2;
  const pillY = 196;
  ctx.beginPath();
  const pillR = pillH / 2;
  ctx.moveTo(pillX + pillR, pillY);
  ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, pillR);
  ctx.arcTo(pillX + pillW, pillY + pillH, pillX, pillY + pillH, pillR);
  ctx.arcTo(pillX, pillY + pillH, pillX, pillY, pillR);
  ctx.arcTo(pillX, pillY, pillX + pillW, pillY, pillR);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = font("bold", 62);
  ctx.fillText(
    `TIME ${teamLetter(input.team.teamNumber)}`,
    W / 2,
    pillY + pillH / 2 + 22,
  );

  ctx.fillStyle = "#D9E4DD";
  ctx.font = font(600, 36);
  ctx.fillText(
    `Esquema ${formatEsquema(input.team)} · ${input.dateLabel}`,
    W / 2,
    352,
  );

  /* ---------------------------------------------------------------- */
  /* Campo                                                             */
  /* ---------------------------------------------------------------- */
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, "#2E7C4E");
  pitchGradient.addColorStop(0.5, "#2A7047");
  pitchGradient.addColorStop(1, "#1F5B3A");

  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(PITCH_TOP), PITCH_TOP);
  ctx.lineTo(
    fieldLeftAt(PITCH_TOP) + fieldWidthAt(PITCH_TOP),
    PITCH_TOP,
  );
  ctx.lineTo(
    fieldLeftAt(PITCH_BOTTOM) + fieldWidthAt(PITCH_BOTTOM),
    PITCH_BOTTOM,
  );
  ctx.lineTo(fieldLeftAt(PITCH_BOTTOM), PITCH_BOTTOM);
  ctx.closePath();
  ctx.fillStyle = pitchGradient;
  ctx.fill();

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

  // Contorno (linhas laterais e de fundo)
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

  // Linha do meio-campo
  const midY = (PITCH_TOP + PITCH_BOTTOM) / 2;
  ctx.beginPath();
  ctx.moveTo(fieldLeftAt(midY), midY);
  ctx.lineTo(fieldLeftAt(midY) + fieldWidthAt(midY), midY);
  ctx.stroke();

  // Círculo central com ponto
  ctx.beginPath();
  ctx.arc(W / 2, midY, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, midY, 8, 0, Math.PI * 2);
  ctx.fillStyle = lineColor;
  ctx.fill();

  // Grandes áreas e pequenas áreas (iguais em cima e embaixo)
  const areaWidth = 620;
  const areaDepth = 250;
  const goalAreaWidth = 320;
  const goalAreaDepth = 100;

  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const direction = isBottom ? -1 : 1;

    ctx.strokeRect(
      W / 2 - areaWidth / 2,
      isBottom ? lineY - areaDepth : lineY,
      areaWidth,
      areaDepth,
    );
    ctx.strokeRect(
      W / 2 - goalAreaWidth / 2,
      isBottom ? lineY - goalAreaDepth : lineY,
      goalAreaWidth,
      goalAreaDepth,
    );

    // Marca do pênalti
    const spotY = lineY + direction * 170;
    ctx.beginPath();
    ctx.arc(W / 2, spotY, 7, 0, Math.PI * 2);
    ctx.fillStyle = lineColor;
    ctx.fill();

    // Meia-lua
    ctx.beginPath();
    if (isBottom) {
      ctx.arc(W / 2, spotY, 120, Math.PI, Math.PI * 2);
    } else {
      ctx.arc(W / 2, spotY, 120, 0, Math.PI);
    }
    ctx.stroke();

    // Gol (trave e rede)
    const goalW = 240;
    const goalDepth = 50;
    const goalX = W / 2 - goalW / 2;
    const goalY = isBottom ? lineY - goalDepth : lineY;

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 7;
    ctx.strokeRect(goalX, goalY, goalW, goalDepth);

    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    for (let x = goalX + 28; x < goalX + goalW; x += 28) {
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

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 6;
  }

  // Arcos de escanteio
  const cornerRadius = 34;
  const corners: Array<[number, number, number, number]> = [
    [fieldLeftAt(PITCH_TOP), PITCH_TOP, 0, Math.PI / 2],
    [fieldLeftAt(PITCH_TOP) + fieldWidthAt(PITCH_TOP), PITCH_TOP, Math.PI / 2, Math.PI],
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

  // Faixas de linha: 1→centro; 2→30/70; 3→25/50/76 (do gol de baixo)
  const linePcts =
    outfield.length >= 3
      ? [0.25, 0.5, 0.76]
      : outfield.length === 2
        ? [0.3, 0.7]
        : [0.5];

  // Diâmetro igual para todos; diminui só se uma faixa tiver 5+ jogadores.
  let radius = PLAYER_DIAMETER / 2;
  for (const position of [...outfield, "Goleiro" as Position]) {
    const count = byPosition.get(position)?.length ?? 0;
    if (count < 5) continue;
    const width = fieldWidthAt(PITCH_TOP + PITCH_HEIGHT * 0.5) - 2 * MIN_SIDE_MARGIN;
    const step = width / (count - 1);
    radius = Math.min(radius, Math.max(PLAYER_MIN_DIAMETER / 2, (step - MIN_GAP) / 2));
  }

  const bands: Array<{ position: Position; y: number }> = [];

  const goalkeeper = byPosition.get("Goleiro") ?? [];
  if (goalkeeper.length > 0) {
    const y = PITCH_BOTTOM - PITCH_HEIGHT * 0.06;
    bands.push({
      position: "Goleiro",
      y: Math.max(PITCH_TOP + radius + 12, Math.min(PITCH_BOTTOM - radius - 4, y)),
    });
  }

  outfield.forEach((position, index) => {
    const y = PITCH_BOTTOM - PITCH_HEIGHT * linePcts[index];
    bands.push({
      position,
      y: Math.max(PITCH_TOP + radius + 12, Math.min(PITCH_BOTTOM - radius - 12, y)),
    });
  });

  const XPCT: Record<number, number[]> = {
    1: [0.5],
    2: [0.32, 0.68],
    3: [0.2, 0.5, 0.8],
    4: [0.15, 0.38, 0.62, 0.85],
  };
  const YOFFSET: Record<number, number[]> = {
    1: [0],
    2: [0, -22],
    3: [0, -25, 0],
    4: [0, -25, -25, 0],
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
      return Math.min(left + width - MIN_SIDE_MARGIN, Math.max(left + MIN_SIDE_MARGIN, x));
    });

    const offsets = YOFFSET[count] ?? new Array(count).fill(0);

    players.forEach((player, index) => {
      const x = xs[index];
      const y = band.y + (offsets[index] ?? 0);
      const photo = photos.get(player.playerId) ?? null;

      // Círculo branco com sombra
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.beginPath();
      ctx.arc(x, y, radius + PLAYER_RING, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      // Foto (ou iniciais)
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      if (photo) {
        drawCover(ctx, photo, x, y, radius * 2);
      } else {
        ctx.fillStyle = "#E8EFEA";
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        ctx.fillStyle = "#243F35";
        ctx.textAlign = "center";
        ctx.font = font("bold", Math.round(radius * 0.8));
        ctx.fillText(
          nameInitials(player.playerName),
          x,
          y + radius * 0.28,
        );
      }
      ctx.restore();

      // Nome em etiqueta escura
      const neighborGap = (() => {
        if (count === 1) return 420;
        const distances: number[] = [];
        if (index > 0) distances.push(Math.abs(x - xs[index - 1]));
        if (index < count - 1) distances.push(Math.abs(xs[index + 1] - x));
        return distances.length > 0 ? Math.min(...distances) : 420;
      })();
      const maxLabelWidth = Math.min(420, Math.max(160, neighborGap - 14));

      const chipY = y + radius + PLAYER_RING + 4;
      const chipHeightGuess = 58;
      const below =
        chipY + chipHeightGuess <= H - 8;

      drawNameChip(
        ctx,
        x,
        below ? chipY : y - radius - PLAYER_RING - 4 - chipHeightGuess,
        player.playerName,
        maxLabelWidth,
      );
    });
  }

  /* ---------------------------------------------------------------- */
  /* Rodapé                                                            */
  /* ---------------------------------------------------------------- */
  ctx.textAlign = "center";
  ctx.fillStyle = "#AFC4B8";
  ctx.font = font(500, 26);
  ctx.fillText(`Feito com o app ${APP_NAME}`, W / 2, H - 22);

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
