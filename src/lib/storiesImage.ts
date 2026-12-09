import type { DrawPlayer, DrawTeam, Position } from "@/types";
import { APP_LOGO, APP_NAME } from "@/lib/brand";
import { formatEsquema } from "@/lib/format";
import { teamLetter, teamName } from "@/lib/teamName";
import { nameInitials } from "@/lib/initials";
import { loadImage } from "@/lib/imageUtils";

const W = 1080;
const H = 1920;
const RENDER_SCALE = 2;
const HEADER_H = 330;
const FOOTER_H = 96;
const PITCH_TOP = HEADER_H;
const PITCH_BOTTOM = H - FOOTER_H;
const PITCH_TOP_WIDTH = 780;
const PITCH_BOTTOM_WIDTH = 1060;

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

function widthAt(y: number): number {
  const ratio = (y - PITCH_TOP) / (PITCH_BOTTOM - PITCH_TOP);
  return PITCH_TOP_WIDTH + (PITCH_BOTTOM_WIDTH - PITCH_TOP_WIDTH) * ratio;
}

interface Slot {
  x: number;
  y: number;
}

/** Distribui os jogadores da faixa sem sobrepor fotos nem nomes. */
function bandSlots(count: number, y: number): Slot[] {
  if (count <= 0) return [];
  if (count === 1) return [{ x: W / 2, y }];

  const usable = widthAt(y) - 90;
  const step = usable / (count - 1);
  const offsets = [0, 24, -16, 12, -26, 18, -8, 22];

  return Array.from({ length: count }, (_, index) => ({
    x: W / 2 - usable / 2 + index * step,
    y: y + offsets[index % offsets.length],
  }));
}

function bandRadius(count: number, y: number): number {
  if (count <= 1) return 62;
  const step = (widthAt(y) - 90) / (count - 1);
  return Math.max(30, Math.min(60, step / 2 - 8));
}

function normalizePosition(position: string | undefined): Position {
  const value = (position ?? "").trim().toLowerCase();
  if (value === "goleiro") return "Goleiro";
  if (value === "zagueiro") return "Zagueiro";
  if (value === "atacante") return "Atacante";
  return "Meia";
}

/**
 * Escalação do time para os Stories: 1080x1920 (9:16), campo em perspectiva
 * com o gol embaixo, jogadores nas faixas do esquema e foto redonda com nome.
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

  // Fundo geral
  ctx.fillStyle = "#0F2A20";
  ctx.fillRect(0, 0, W, H);

  /* ---------------------------------------------------------------- */
  /* Cabeçalho                                                         */
  /* ---------------------------------------------------------------- */
  ctx.fillStyle = "#243F35";
  ctx.fillRect(0, 0, W, HEADER_H);

  if (brandImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(74, 78, 42, 0, Math.PI * 2);
    ctx.clip();
    drawCover(ctx, brandImg, 74, 78, 84);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(W - 74, 78, 42, 0, Math.PI * 2);
    ctx.clip();
    drawCover(ctx, brandImg, W - 74, 78, 84);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = font("bold", 40);
  const groupFitWidth = W - 300;
  let groupSize = 40;
  while (
    groupSize > 22 &&
    ctx.measureText(input.groupName).width > groupFitWidth
  ) {
    groupSize -= 2;
    ctx.font = font("bold", groupSize);
  }
  ctx.fillText(input.groupName, W / 2, 92);

  // Faixa com a letra do time
  const pillW = 380;
  const pillH = 76;
  const pillX = W / 2 - pillW / 2;
  const pillY = 150;
  ctx.beginPath();
  ctx.moveTo(pillX + 38, pillY);
  ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, 38);
  ctx.arcTo(pillX + pillW, pillY + pillH, pillX, pillY + pillH, 38);
  ctx.arcTo(pillX, pillY + pillH, pillX, pillY, 38);
  ctx.arcTo(pillX, pillY, pillX + pillW, pillY, 38);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = font("bold", 54);
  ctx.fillText(`TIME ${teamLetter(input.team.teamNumber)}`, W / 2, pillY + 56);

  ctx.fillStyle = "#D9E4DD";
  ctx.font = font(600, 30);
  ctx.fillText(`Esquema ${formatEsquema(input.team)}`, W / 2, 282);

  ctx.fillStyle = "#AFC4B8";
  ctx.font = font(500, 26);
  ctx.fillText(input.dateLabel, W / 2, 316);

  /* ---------------------------------------------------------------- */
  /* Campo em perspectiva (gol embaixo)                                */
  /* ---------------------------------------------------------------- */
  const pitchGradient = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOTTOM);
  pitchGradient.addColorStop(0, "#2F7D4F");
  pitchGradient.addColorStop(1, "#1F5B3A");

  ctx.beginPath();
  ctx.moveTo(W / 2 - PITCH_TOP_WIDTH / 2, PITCH_TOP);
  ctx.lineTo(W / 2 + PITCH_TOP_WIDTH / 2, PITCH_TOP);
  ctx.lineTo(W / 2 + PITCH_BOTTOM_WIDTH / 2, PITCH_BOTTOM);
  ctx.lineTo(W / 2 - PITCH_BOTTOM_WIDTH / 2, PITCH_BOTTOM);
  ctx.closePath();
  ctx.fillStyle = pitchGradient;
  ctx.fill();

  // Faixas de grama
  const stripes = 9;
  const stripeH = (PITCH_BOTTOM - PITCH_TOP) / stripes;
  for (let index = 0; index < stripes; index += 1) {
    if (index % 2 === 0) continue;
    const y0 = PITCH_TOP + index * stripeH;
    const y1 = y0 + stripeH;
    ctx.beginPath();
    ctx.moveTo(W / 2 - widthAt(y0) / 2, y0);
    ctx.lineTo(W / 2 + widthAt(y0) / 2, y0);
    ctx.lineTo(W / 2 + widthAt(y1) / 2, y1);
    ctx.lineTo(W / 2 - widthAt(y1) / 2, y1);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fill();
  }

  // Linhas do campo
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 4;

  const goalLineY = PITCH_BOTTOM - 8;
  ctx.beginPath();
  ctx.moveTo(W / 2 - widthAt(goalLineY) / 2 + 6, goalLineY);
  ctx.lineTo(W / 2 + widthAt(goalLineY) / 2 - 6, goalLineY);
  ctx.stroke();

  // Área: trapézio em frente ao gol
  const areaTopY = PITCH_BOTTOM - 340;
  const areaWidthTop = 470;
  const areaWidthBottom = 620;
  ctx.beginPath();
  ctx.moveTo(W / 2 - areaWidthTop / 2, areaTopY);
  ctx.lineTo(W / 2 + areaWidthTop / 2, areaTopY);
  ctx.lineTo(W / 2 + areaWidthBottom / 2, goalLineY);
  ctx.lineTo(W / 2 - areaWidthBottom / 2, goalLineY);
  ctx.stroke();

  // Gol (traves e rede)
  const goalW = 300;
  const goalH = 130;
  const goalLeft = W / 2 - goalW / 2;
  const goalRight = W / 2 + goalW / 2;
  const goalTop = goalLineY - goalH;

  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(goalLeft, goalLineY);
  ctx.lineTo(goalLeft, goalTop);
  ctx.lineTo(goalRight, goalTop);
  ctx.lineTo(goalRight, goalLineY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  for (let x = goalLeft + 30; x < goalRight; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, goalTop);
    ctx.lineTo(x, goalLineY);
    ctx.stroke();
  }
  for (let y = goalTop + 26; y < goalLineY; y += 26) {
    ctx.beginPath();
    ctx.moveTo(goalLeft, y);
    ctx.lineTo(goalRight, y);
    ctx.stroke();
  }

  /* ---------------------------------------------------------------- */
  /* Jogadores por faixa (goleiro embaixo, atacantes em cima)          */
  /* ---------------------------------------------------------------- */
  const byPosition = new Map<Position, DrawPlayer[]>();
  for (const player of input.team.players) {
    const position = normalizePosition(player.position);
    const list = byPosition.get(position) ?? [];
    list.push(player);
    byPosition.set(position, list);
  }

  const bands: Array<{ position: Position; y: number }> = [
    { position: "Goleiro", y: PITCH_BOTTOM - 285 },
    { position: "Zagueiro", y: PITCH_BOTTOM - 520 },
    { position: "Meia", y: PITCH_BOTTOM - 840 },
    { position: "Atacante", y: PITCH_BOTTOM - 1130 },
  ];

  for (const band of bands) {
    const players = byPosition.get(band.position) ?? [];
    if (players.length === 0) continue;

    const slots = bandSlots(players.length, band.y);
    const radius = bandRadius(players.length, band.y);
    const step =
      players.length > 1
        ? (widthAt(band.y) - 90) / (players.length - 1)
        : radius * 5;

    players.forEach((player, index) => {
      const slot = slots[index];
      const photo = photos.get(player.playerId) ?? null;

      // Círculo branco com a foto
      ctx.save();
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, radius + 7, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, radius, 0, Math.PI * 2);
      ctx.clip();

      if (photo) {
        drawCover(ctx, photo, slot.x, slot.y, radius * 2);
      } else {
        ctx.fillStyle = "#E8EFEA";
        ctx.fillRect(
          slot.x - radius,
          slot.y - radius,
          radius * 2,
          radius * 2,
        );
        ctx.fillStyle = "#243F35";
        ctx.textAlign = "center";
        ctx.font = font("bold", Math.round(radius * 0.9));
        ctx.fillText(
          nameInitials(player.playerName),
          slot.x,
          slot.y + radius * 0.32,
        );
      }
      ctx.restore();

      // Nome em letras grandes abaixo da foto
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "rgba(15,42,32,0.85)";
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.translate(slot.x, slot.y + radius + 42);
      const maxNameWidth = Math.max(120, Math.min(340, step - 12));
      ctx.font = font("bold", 34);
      let nameSize = 34;
      while (
        nameSize > 20 &&
        ctx.measureText(player.playerName).width > maxNameWidth
      ) {
        nameSize -= 2;
        ctx.font = font("bold", nameSize);
      }
      let label = player.playerName;
      if (ctx.measureText(label).width > maxNameWidth) {
        while (
          label.length > 1 &&
          ctx.measureText(`${label}…`).width > maxNameWidth
        ) {
          label = label.slice(0, -1);
        }
        label = `${label}…`;
      }
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    });
  }

  /* ---------------------------------------------------------------- */
  /* Rodapé                                                            */
  /* ---------------------------------------------------------------- */
  ctx.fillStyle = "#243F35";
  ctx.fillRect(0, H - FOOTER_H, W, FOOTER_H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#D9E4DD";
  ctx.font = font(500, 26);
  ctx.fillText(`Feito com o app ${APP_NAME}`, W / 2, H - FOOTER_H / 2 + 9);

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
    fileName: `escalacao-${teamName(input.team.teamNumber)
      .replace(/\s+/g, "-")
      .toLowerCase()}${dateSlug ? `-${dateSlug}` : ""}.png`,
  };
}
