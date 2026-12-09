import type { DrawPlayer, DrawTeam, Position } from "@/types";
import { APP_LOGO, APP_NAME } from "@/lib/brand";
import { formatEsquema } from "@/lib/format";
import { teamLetter } from "@/lib/teamName";
import { APP_GREEN, isLightColor, teamJerseyColor } from "@/lib/teamColors";
import { nameInitials } from "@/lib/initials";
import { loadImage } from "@/lib/imageUtils";

const W = 1080;
const H = 1920;
const RENDER_SCALE = 2;

/** Área segura dos Stories. */
const SAFE_TOP = 140;
const SAFE_BOTTOM = H - 200;

/** Cabeçalho e campo. */
const HEADER_TOP = 150;
const PITCH_TOP = 470;
const PITCH_BOTTOM = 1640;
const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;
const PITCH_TOP_WIDTH = 860;
const PITCH_BOTTOM_WIDTH = 1040;

/** Proporções oficiais (campo 105 m x 68 m). */
const FIELD_LENGTH_PX = PITCH_HEIGHT;
const PENALTY_AREA_WIDTH_PCT = 0.59;
const PENALTY_AREA_DEPTH = FIELD_LENGTH_PX * 0.16;
const GOAL_AREA_WIDTH_PCT = 0.27;
const GOAL_AREA_DEPTH = FIELD_LENGTH_PX * 0.05;
const PENALTY_SPOT_DEPTH = FIELD_LENGTH_PX * 0.105;
const ARC_RADIUS = FIELD_LENGTH_PX * 0.087;

/** Pino do jogador. */
const PIN_RADIUS = 85;
const PIN_RING = 10;
const PIN_TIP = 34;
const MIN_SIDE_MARGIN = 150;
const MIN_GAP = 30;

const NAME_FILL = "#1F4D12";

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
  /** URL da foto por jogador (id → URL assinada). */
  photoUrls: Record<string, string | null>;
}

export interface StoriesImageResult {
  blob: Blob;
  fileName: string;
}

/* ------------------------------------------------------------------ */
/* Geometria do campo                                                  */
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

/** Nome em maiúsculas; longo vira "LUCAS P.". */
function fitName(
  ctx: CanvasRenderingContext2D,
  rawName: string,
  maxWidth: number,
): { text: string; size: number } {
  const name = rawName.trim().toUpperCase();
  const measure = (value: string, size: number) => {
    ctx.font = nameFont(size);
    return ctx.measureText(value).width;
  };

  if (measure(name, 46) <= maxWidth) return { text: name, size: 46 };
  if (measure(name, 40) <= maxWidth) return { text: name, size: 40 };

  const parts = name.split(/\s+/).filter(Boolean);
  const short =
    parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`
      : parts[0] ?? name;

  let size = 46;
  while (size > 34 && measure(short, size) > maxWidth) size -= 2;
  return { text: short, size };
}

/** Pino de mapa: ponta branca, foto redonda e nome sobre a ponta. */
function drawPlayerPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  player: DrawPlayer,
  photo: HTMLImageElement | null,
  jersey: string,
  maxNameWidth: number,
): void {
  const tipY = y + PIN_RADIUS + 34;

  // Sombra oval no gramado
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, tipY + 8, 38, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  ctx.restore();

  // Ponta triangular branca
  ctx.beginPath();
  ctx.moveTo(x - 26, y + PIN_RADIUS - 26);
  ctx.lineTo(x + 26, y + PIN_RADIUS - 26);
  ctx.lineTo(x, tipY);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  // Círculo branco
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.30)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.arc(x, y, PIN_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  // Foto (ou iniciais na cor do time)
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, PIN_RADIUS - PIN_RING, 0, Math.PI * 2);
  ctx.clip();
  if (photo) {
    drawCover(ctx, photo, x, y, (PIN_RADIUS - PIN_RING) * 2);
  } else {
    ctx.fillStyle = "#F3F6F4";
    ctx.fillRect(
      x - PIN_RADIUS,
      y - PIN_RADIUS,
      PIN_RADIUS * 2,
      PIN_RADIUS * 2,
    );
    ctx.fillStyle = jersey;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = font("bold", Math.round((PIN_RADIUS - PIN_RING) * 0.8));
    ctx.fillText(
      nameInitials(player.playerName),
      x,
      y + 2,
    );
  }
  ctx.restore();

  // Nome sobre a ponta do pino
  const { text, size } = fitName(ctx, player.playerName, maxNameWidth);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.font = nameFont(size);

  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 6;
  ctx.strokeText(text, x, y + PIN_RADIUS + 12);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = NAME_FILL;
  ctx.fillText(text, x, y + PIN_RADIUS + 12);
  ctx.restore();
  ctx.textBaseline = "alphabetic";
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
 * Escalação do time para os Stories (1080x1920), estilo arte de time amador:
 * campo alto, pinos com foto e nome, cabeçalho em caixas e fundo de estádio.
 */
export async function generateStoriesImage(
  input: StoriesImageInput,
): Promise<StoriesImageResult> {
  const jersey = teamJerseyColor(input.team.teamNumber);
  const lightJersey = isLightColor(jersey);
  const rightSmoke = input.team.teamNumber === 1 ? "#C0392B" : APP_GREEN;

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.load('46px "Bebas Neue"');
      await document.fonts.load('700 46px "Bebas Neue"');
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
  /* Fundo: estádio escuro, refletores e fumaça                        */
  /* ---------------------------------------------------------------- */
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#050E09");
  base.addColorStop(0.5, "#0B1F15");
  base.addColorStop(1, "#050E09");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Fumaça subindo dos lados
  for (const column of [0, 1]) {
    const color = column === 0 ? jersey : rightSmoke;
    const cx = column === 0 ? 90 : W - 90;
    for (const [offsetY, radius, alpha] of [
      [640, 300, 0.26],
      [940, 340, 0.22],
      [1240, 300, 0.18],
    ] as Array<[number, number, number]>) {
      const smoke = ctx.createRadialGradient(
        cx,
        offsetY,
        20,
        cx,
        offsetY,
        radius,
      );
      smoke.addColorStop(0, hexToRgba(color, alpha));
      smoke.addColorStop(1, hexToRgba(color, 0));
      ctx.fillStyle = smoke;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Refletores nos cantos de cima
  for (const cx of [74, W - 74]) {
    const glow = ctx.createRadialGradient(cx, 78, 10, cx, 78, 210);
    glow.addColorStop(0, "rgba(255,248,214,0.55)");
    glow.addColorStop(0.35, "rgba(255,248,214,0.14)");
    glow.addColorStop(1, "rgba(255,248,214,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.beginPath();
    ctx.arc(cx, 78, 20, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,252,235,0.95)";
    ctx.fill();
  }

  /* ---------------------------------------------------------------- */
  /* Cabeçalho: logos + 3 caixas empilhadas                            */
  /* ---------------------------------------------------------------- */
  if (brandImg) {
    for (const cx of [105, W - 105]) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, 280, 85, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, brandImg, cx, 280, 170);
      ctx.restore();
    }
  }

  const boxFill = "rgba(6,18,12,0.72)";

  // 1) TIME X na cor do time
  const timeBoxW = 250;
  roundRect(ctx, W / 2 - timeBoxW / 2, HEADER_TOP + 10, timeBoxW, 66, 16);
  ctx.fillStyle = jersey;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = lightJersey ? "#14251C" : "#FFFFFF";
  ctx.font = font("bold", 42);
  ctx.fillText(
    `TIME ${teamLetter(input.team.teamNumber)}`,
    W / 2,
    HEADER_TOP + 10 + 45,
  );

  // 2) Nome do grupo como título
  let nameSize = 46;
  ctx.font = font("bold", nameSize);
  while (nameSize > 24 && ctx.measureText(input.groupName).width > 560) {
    nameSize -= 2;
    ctx.font = font("bold", nameSize);
  }
  const nameWidth = Math.min(
    620,
    Math.max(320, ctx.measureText(input.groupName).width + 56),
  );
  roundRect(ctx, W / 2 - nameWidth / 2, HEADER_TOP + 88, nameWidth, 92, 18);
  ctx.fillStyle = boxFill;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(input.groupName, W / 2, HEADER_TOP + 88 + 60);

  // 3) Esquema e data
  const infoText = `Esquema ${formatEsquema(input.team)} · ${input.dateLabel}`;
  ctx.font = font(600, 26);
  const infoWidth = Math.min(560, ctx.measureText(infoText).width + 48);
  roundRect(ctx, W / 2 - infoWidth / 2, HEADER_TOP + 192, infoWidth, 58, 16);
  ctx.fillStyle = boxFill;
  ctx.fill();
  ctx.fillStyle = "#DCE7DF";
  ctx.fillText(infoText, W / 2, HEADER_TOP + 192 + 38);

  /* ---------------------------------------------------------------- */
  /* Campo alto com marcações discretas                                */
  /* ---------------------------------------------------------------- */
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, "#5DBB2F");
  pitchGradient.addColorStop(0.55, "#4FA926");
  pitchGradient.addColorStop(1, "#3E9A1F");

  // Sombra embaixo do campo
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    W / 2,
    PITCH_BOTTOM + 14,
    PITCH_BOTTOM_WIDTH / 2 - 20,
    22,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fill();
  ctx.restore();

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

  // Listras horizontais suaves
  const stripes = 12;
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
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
  }

  // Marcações finas e discretas
  const lineColor = "rgba(255,255,255,0.8)";
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 3;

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
  ctx.arc(W / 2, midY, 6, 0, Math.PI * 2);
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
    ctx.arc(W / 2, spotY, 5, 0, Math.PI * 2);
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

  // Vinheta leve
  const vignette = ctx.createRadialGradient(
    W / 2,
    H / 2,
    560,
    W / 2,
    H / 2,
    1200,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.26)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  /* ---------------------------------------------------------------- */
  /* Jogadores em pino                                                 */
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

  const bands: Array<{ position: Position; y: number }> = [];

  const goalkeeper = byPosition.get("Goleiro") ?? [];
  if (goalkeeper.length > 0) {
    bands.push({
      position: "Goleiro",
      y: PITCH_BOTTOM - PITCH_HEIGHT * 0.06,
    });
  }
  outfield.forEach((position, index) => {
    bands.push({
      position,
      y: PITCH_BOTTOM - PITCH_HEIGHT * linePcts[index],
    });
  });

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

      const neighborGap = (() => {
        if (count === 1) return 420;
        const distances: number[] = [];
        if (index > 0) distances.push(Math.abs(x - xs[index - 1]));
        if (index < count - 1) distances.push(Math.abs(xs[index + 1] - x));
        return distances.length > 0 ? Math.min(...distances) : 420;
      })();
      const maxNameWidth = Math.min(400, Math.max(150, neighborGap - 12));

      drawPlayerPin(ctx, x, y, player, photo, jersey, maxNameWidth);
    });
  }

  /* ---------------------------------------------------------------- */
  /* Rodapé                                                            */
  /* ---------------------------------------------------------------- */
  const footerText = `Feito com o app ${APP_NAME}`;
  ctx.font = font(500, 19);
  const footerWidth = ctx.measureText(footerText).width;
  ctx.textAlign = "left";
  ctx.fillStyle = "#A9BCAF";
  ctx.fillText(footerText, (W - footerWidth) / 2, SAFE_BOTTOM - 10);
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
