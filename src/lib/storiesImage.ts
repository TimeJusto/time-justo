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

/** Nome do jogador: completo, reduzido ou "Nome S." — sem cortar. */
function layoutName(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
): NameLayout {
  const measure = (value: string, size: number) => {
    ctx.font = font("bold", size);
    return ctx.measureText(value).width;
  };

  let size = NAME_SIZE_MAX;
  while (size > NAME_SIZE_MIN && measure(name, size) > maxWidth - 24) size -= 1;

  let text = name;
  if (measure(text, size) > maxWidth - 24) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const short =
      parts.length > 1
        ? `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`
        : (parts[0] ?? name);
    text = short;
    size = NAME_SIZE_MAX;
    while (size > NAME_SIZE_MIN && measure(text, size) > maxWidth - 24) {
      size -= 1;
    }
  }

  const textWidth = Math.min(maxWidth - 24, measure(text, size));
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

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = NAME_TEXT;
  ctx.font = font("bold", layout.size);
  ctx.fillText(
    layout.text,
    x + layout.boxWidth / 2,
    topY + layout.boxHeight / 2 + 1,
  );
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
  const logoDiameter = 150;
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
  let groupSize = 42;
  ctx.font = font("bold", groupSize);
  while (groupSize > 24 && ctx.measureText(input.groupName).width > 620) {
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
  /* Campo (70..1010 x 460..1640)                                      */
  /* ---------------------------------------------------------------- */
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, PITCH_TOP_COLOR);
  pitchGradient.addColorStop(1, PITCH_BOTTOM_COLOR);
  ctx.fillStyle = pitchGradient;
  ctx.fillRect(PITCH_LEFT, PITCH_TOP, PITCH_W, PITCH_H);

  // Listras horizontais suaves
  const stripes = 12;
  const stripeH = PITCH_H / stripes;
  for (let index = 1; index < stripes; index += 2) {
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fillRect(
      PITCH_LEFT,
      PITCH_TOP + index * stripeH,
      PITCH_W,
      stripeH,
    );
  }

  // Marcações
  ctx.strokeStyle = LINE_COLOR;
  ctx.fillStyle = LINE_COLOR;
  ctx.lineWidth = 5;

  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_W, PITCH_H);

  const midY = PITCH_TOP + PITCH_H / 2;
  ctx.beginPath();
  ctx.moveTo(PITCH_LEFT, midY);
  ctx.lineTo(PITCH_RIGHT, midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, midY, CENTER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, midY, 7, 0, Math.PI * 2);
  ctx.fill();

  const penaltyW = PENALTY_AREA_WIDTH;
  const goalAreaW = GOAL_AREA_WIDTH;

  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const direction = isBottom ? -1 : 1;

    // Grande área
    ctx.strokeRect(
      W / 2 - penaltyW / 2,
      isBottom ? lineY - PENALTY_AREA_DEPTH : lineY,
      penaltyW,
      PENALTY_AREA_DEPTH,
    );
    // Pequena área
    ctx.strokeRect(
      W / 2 - goalAreaW / 2,
      isBottom ? lineY - GOAL_AREA_DEPTH : lineY,
      goalAreaW,
      GOAL_AREA_DEPTH,
    );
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
    [PITCH_LEFT, PITCH_TOP, 0, Math.PI / 2],
    [PITCH_RIGHT, PITCH_TOP, Math.PI / 2, Math.PI],
    [PITCH_LEFT, PITCH_BOTTOM, -Math.PI / 2, 0],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI, Math.PI * 1.5],
  ];
  for (const [x, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(x, cy, cornerR, start, end);
    ctx.stroke();
  }

  // Gols com rede desenhada para fora do campo
  const goalW = 240;
  const goalDepth = 36;
  for (const isBottom of [true, false]) {
    const lineY = isBottom ? PITCH_BOTTOM : PITCH_TOP;
    const netY = isBottom ? lineY : lineY - goalDepth;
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

  // Diâmetro único: diminui se uma faixa não couber (mínimo 150).
  let diameter = CIRCLE_DIAMETER;

  // Com 4 faixas (goleiro + 3 linhas) o goleiro sobe para o nome caber dentro
  // do campo; um diâmetro um pouco menor mantém os nomes vizinhos separados.
  const bandSpacing =
    orderedBands.length > 1
      ? (PITCH_H * (lastPct - firstPct)) / (orderedBands.length - 1)
      : PITCH_H;
  if (orderedBands.length >= 4) {
    diameter = Math.min(diameter, Math.floor(bandSpacing - 112));
  }
  const labelGap = orderedBands.length >= 4 ? 4 : 6;
  for (const position of orderedBands) {
    const count = byPosition.get(position)?.length ?? 0;
    if (count < 2) continue;
    const pcts = XPCT[count];
    if (pcts) {
      const minSpacing =
        Math.min(...pcts.slice(1).map((pct, index) => pct - pcts[index])) *
        PITCH_W;
      diameter = Math.min(diameter, minSpacing - MIN_LABEL_GAP);
    } else {
      const spacing = (0.6 * PITCH_W) / (count - 1);
      diameter = Math.min(diameter, spacing - MIN_LABEL_GAP);
    }
  }
  diameter = Math.max(CIRCLE_MIN_DIAMETER, Math.min(CIRCLE_DIAMETER, diameter));
  const radius = diameter / 2;

  orderedBands.forEach((position, bandIndex) => {
    const players = byPosition.get(position) ?? [];
    if (players.length === 0) return;

    const count = players.length;
    const centerY = PITCH_BOTTOM - PITCH_H * bandPcts[bandIndex];
    const pcts =
      XPCT[count] ??
      Array.from(
        { length: count },
        (_, index) => 0.2 + (0.6 * index) / (count - 1),
      );

    // Duplas na mesma altura; trio com o do meio 15 px à frente.
    const offsets =
      count === 3 ? [0, -15, 0] : new Array<number>(count).fill(0);

    const xs = pcts.map((pct) => PITCH_LEFT + pct * PITCH_W);

    players.forEach((player, index) => {
      const x = xs[index];
      // O goleiro sobe só o necessário para o nome ficar dentro do campo,
      // acima da linha de fundo.
      const gkMaxY =
        PITCH_BOTTOM -
        4 -
        (NAME_SIZE_MAX + 12) -
        labelGap -
        radius -
        CIRCLE_RING;
      const rawY = centerY + (offsets[index] ?? 0);
      const cy =
        position === "Goleiro" ? Math.min(rawY, gkMaxY) : rawY;
      const photo = photos.get(player.playerId) ?? null;

      // Círculo com sombra, borda branca e fundo claro
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.arc(x, cy, radius + CIRCLE_RING, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(x, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = PLAYER_FILL;
      ctx.fillRect(x - radius, cy - radius, radius * 2, radius * 2);
      if (photo) {
        drawCover(ctx, photo, x, cy, radius * 2);
      } else {
        ctx.fillStyle = PLAYER_INITIALS;
        ctx.textAlign = "center";
        ctx.font = font("bold", Math.round(radius * 0.78));
        ctx.fillText(nameInitials(player.playerName), x, cy + radius * 0.27);
      }
      ctx.restore();

      // Nome em etiqueta escura com borda dourada
      const neighborGap = (() => {
        if (count === 1) return PITCH_W * 0.45;
        const gaps: number[] = [];
        if (index > 0) gaps.push(x - xs[index - 1]);
        if (index < count - 1) gaps.push(xs[index + 1] - x);
        return gaps.length > 0 ? Math.min(...gaps) : PITCH_W * 0.45;
      })();
      const maxLabelWidth = Math.min(420, Math.max(150, neighborGap - 10));
      const layout = layoutName(ctx, player.playerName, maxLabelWidth);

      // Nome abaixo do círculo, como nos outros jogadores.
      const topY = cy + radius + CIRCLE_RING + labelGap;
      drawNameChip(ctx, layout, x, topY);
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
