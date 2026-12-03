import type { DayMatch, DrawTeam } from "@/types";
import { sortTeamPlayers, sortTeamsByNumber } from "@/lib/normalize";
import { formatEsquema } from "@/lib/format";
import { headerTextColor, teamColor } from "@/lib/teamColors";
import {
  APP_LOGO,
  APP_NAME,
  APP_STORE_TEXT,
  APP_TAGLINE,
  STORE_URL,
  withStoreLine,
} from "@/lib/brand";
import { teamLetter, teamName } from "@/lib/teamName";
import type { ScorerRow, TeamStanding } from "@/lib/dayMatches";
import { downloadBlob, loadImage } from "@/lib/imageUtils";

const FONT_STACK =
  'Aptos, Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const MAX_COLUMNS = 4;
/** Fator de renderização: deixa o PNG nítido em telas de celular. */
const RENDER_SCALE = 2;

function font(weight: number | string, size: number): string {
  return `${weight} ${size}px ${FONT_STACK}`;
}

export interface ShareImageInput {
  groupName: string;
  groupLogo: string | null;
  teams: DrawTeam[];
  term: string;
  dateLabel: string;
  /** Mostra estrelas individuais e o total do time (padrão: true). */
  showStars?: boolean;
  /** Subtítulo do cabeçalho; sem valor usa "termo • data". */
  subtitle?: string;
  /** Rótulo do escopo usado no nome do arquivo (ex.: "Time 3"). */
  scopeLabel?: string;
}

export interface ShareImageResult {
  blob: Blob;
  fileName: string;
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

function topRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

/** Ajusta o tamanho da fonte ao espaço disponível (trunca com "…" se preciso). */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  baseSize: number,
  weight: number | string,
  minSize: number,
): { text: string; font: string } {
  let size = baseSize;
  ctx.font = font(weight, size);
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = font(weight, size);
  }
  if (ctx.measureText(text).width <= maxWidth) {
    return { text, font: font(weight, size) };
  }
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return { text: `${truncated}…`, font: font(weight, size) };
}

function safeFileName(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "sorteio"
  );
}

/**
 * Gera a imagem de compartilhamento usando os mesmos cards da tela:
 * nome/logo do grupo no topo, cards em ordem numérica (até 4 por faixa) e a
 * faixa fixa da marca no rodapé. A altura vem do conteúdo, sem cortes nem
 * espaços em branco. Com `showStars: false`, as estrelas individuais e o total
 * do time não são desenhados e o nome ocupa o espaço liberado.
 */
export async function generateShareImage(
  input: ShareImageInput,
): Promise<ShareImageResult> {
  const showStars = input.showStars ?? true;
  const teams = sortTeamsByNumber(
    input.teams.filter((t) => t.players.length > 0),
  );
  if (teams.length === 0) {
    throw new Error("Nenhum time para compartilhar.");
  }

  const columns = Math.min(teams.length, MAX_COLUMNS);
  const rows = Math.ceil(teams.length / columns);
  const maxPlayers = Math.max(1, ...teams.map((t) => t.players.length));

  const PAD = 44;
  const GAP = 24;
  const CARD_W = columns >= 4 ? 380 : columns === 3 ? 400 : columns === 2 ? 440 : 520;
  const W = PAD * 2 + columns * CARD_W + (columns - 1) * GAP;
  const HEADER_H = 170;
  const CARD_HEADER_H = 88;
  const ROW_H = 52;
  const CARD_H = CARD_HEADER_H + 26 + maxPlayers * ROW_H;
  const GRID_H = rows * CARD_H + (rows - 1) * GAP;
  const FOOTER_H = 152;
  const H = PAD + HEADER_H + GAP + GRID_H + GAP + FOOTER_H;

  const [groupImg, appImg] = await Promise.all([
    input.groupLogo ? loadImage(input.groupLogo) : Promise.resolve(null),
    loadImage(APP_LOGO),
  ]);
  const headerImg = groupImg ?? appImg;
  const cardImg = groupImg ?? appImg;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * RENDER_SCALE);
  canvas.height = Math.round(H * RENDER_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar a imagem.");
  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";

  // Fundo
  ctx.fillStyle = "#F7F8F7";
  ctx.fillRect(0, 0, W, H);

  // Cabeçalho: logo e nome do grupo
  if (headerImg) drawCircularImage(ctx, headerImg, PAD + 58, PAD + 70, 58);
  ctx.textAlign = "left";
  ctx.fillStyle = "#243F35";
  const nameFit = fitText(ctx, input.groupName, W - (PAD + 142) - PAD, 48, "bold", 26);
  ctx.font = nameFit.font;
  ctx.fillText(nameFit.text, PAD + 142, PAD + 62);

  ctx.fillStyle = "#5B6B63";
  ctx.font = font(500, 26);
  ctx.fillText(
    input.subtitle ?? (input.dateLabel ? `${input.term} • ${input.dateLabel}` : input.term),
    PAD + 142,
    PAD + 104,
  );

  // Cards dos times, sempre em ordem numérica
  teams.forEach((team, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = PAD + col * (CARD_W + GAP);
    const y = PAD + HEADER_H + GAP + row * (CARD_H + GAP);
    const colors = teamColor(team.teamNumber);
    const players = sortTeamPlayers(team.players);
    const totalStars = players.reduce((sum, p) => sum + p.stars, 0);

    roundRect(ctx, x, y, CARD_W, CARD_H, 20);
    ctx.fillStyle = colors.light;
    ctx.fill();
    ctx.strokeStyle = colors.medium;
    ctx.lineWidth = 2;
    ctx.stroke();

    topRoundRect(ctx, x, y, CARD_W, CARD_HEADER_H, 20);
    ctx.fillStyle = colors.strong;
    ctx.fill();

    const headerColor = headerTextColor(team.teamNumber);
    if (cardImg) {
      drawCircularImage(ctx, cardImg, x + 54, y + CARD_HEADER_H / 2, 30);
    }

    ctx.fillStyle = headerColor;
    ctx.textAlign = "left";
    ctx.font = font("bold", 30);
    ctx.fillText(`TIME ${teamLetter(team.teamNumber)}`, x + 96, y + 42);
    ctx.globalAlpha = 0.85;
    ctx.font = font(400, 22);
    ctx.fillText(`Esquema ${formatEsquema(team)}`, x + 96, y + 72);
    ctx.globalAlpha = 1;

    if (showStars) {
      ctx.textAlign = "right";
      ctx.font = font("bold", 38);
      ctx.fillText(String(totalStars), x + CARD_W - 22, y + 46);
      ctx.globalAlpha = 0.85;
      ctx.font = font(500, 18);
      ctx.fillText("ESTRELAS", x + CARD_W - 22, y + 72);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = "left";

    players.forEach((player, playerIndex) => {
      const baseY = y + CARD_HEADER_H + 32 + playerIndex * ROW_H;
      ctx.fillStyle = colors.text;

      if (showStars) {
        const namePlayer = fitText(
          ctx,
          player.playerName,
          CARD_W - 22 - 200,
          28,
          500,
          20,
        );
        ctx.font = namePlayer.font;
        ctx.fillText(namePlayer.text, x + 22, baseY);

        ctx.textAlign = "right";
        ctx.font = font("bold", 26);
        ctx.fillText(`${player.stars} ★`, x + CARD_W - 22, baseY);
        ctx.globalAlpha = 0.65;
        ctx.font = font(400, 20);
        ctx.fillText(player.position, x + CARD_W - 118, baseY);
        ctx.globalAlpha = 1;
        ctx.textAlign = "left";
      } else {
        // Sem estrelas: o nome usa o espaço liberado e a posição vai à direita.
        const namePlayer = fitText(
          ctx,
          player.playerName,
          CARD_W - 22 - 110,
          28,
          500,
          20,
        );
        ctx.font = namePlayer.font;
        ctx.fillText(namePlayer.text, x + 22, baseY);

        ctx.textAlign = "right";
        ctx.globalAlpha = 0.65;
        ctx.font = font(400, 20);
        ctx.fillText(player.position, x + CARD_W - 22, baseY);
        ctx.globalAlpha = 1;
        ctx.textAlign = "left";
      }

      if (playerIndex < players.length - 1) {
        ctx.strokeStyle = colors.medium;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(x + 22, baseY + 17);
        ctx.lineTo(x + CARD_W - 22, baseY + 17);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
  });

  // Rodapé fixo da marca
  const footerY = H - FOOTER_H;
  ctx.fillStyle = "#243F35";
  ctx.fillRect(0, footerY, W, FOOTER_H);

  if (appImg) {
    drawCircularImage(ctx, appImg, PAD + 46, footerY + FOOTER_H / 2, 46);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  const taglineFit = fitText(
    ctx,
    APP_TAGLINE,
    W - (PAD + 112) - PAD,
    38,
    "bold",
    26,
  );
  ctx.font = taglineFit.font;
  ctx.fillText(taglineFit.text, PAD + 112, footerY + FOOTER_H / 2 - 4);

  ctx.fillStyle = "#C8A24A";
  ctx.font = font(500, 25);
  ctx.fillText(APP_STORE_TEXT, PAD + 112, footerY + FOOTER_H / 2 + 34);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Não foi possível gerar a imagem."));
    }, "image/png");
  });

  const appSlug = safeFileName(APP_NAME);
  const scopeSlug = input.scopeLabel
    ? `${safeFileName(input.scopeLabel)}-`
    : "";
  const stamp = input.dateLabel
    ? safeFileName(input.dateLabel)
    : safeFileName(input.groupName);

  return { blob, fileName: `${appSlug}-${scopeSlug}${stamp}.png` };
}


export interface TableImageInput {
  groupName: string;
  groupLogo: string | null;
  dateLabel: string;
  matches: DayMatch[];
  standings: TeamStanding[];
  scorers: ScorerRow[];
}

/**
 * Imagem do dia: placares, classificação e artilharia no mesmo estilo da
 * imagem dos times (cores, cards e faixa da marca no rodapé).
 */
export async function generateTableImage(
  input: TableImageInput,
): Promise<ShareImageResult> {
  const PAD = 44;
  const W = 1000;
  const CONTENT_W = W - PAD * 2;
  const HEADER_H = 170;
  const SECTION_TITLE_H = 46;
  const SCORE_ROW_H = 54;
  const TABLE_HEADER_H = 50;
  const TABLE_ROW_H = 46;
  const SCORER_ROW_H = 46;
  const SECTION_GAP = 26;
  const FOOTER_H = 152;
  const CARD_RADIUS = 18;

  const scoreRows = Math.max(1, input.matches.length);
  const scorerRows = Math.max(1, input.scorers.length);
  const scoresCardH = 20 + scoreRows * SCORE_ROW_H;
  const tableCardH = TABLE_HEADER_H + input.standings.length * TABLE_ROW_H;
  const scorersCardH = 20 + scorerRows * SCORER_ROW_H;

  const H =
    PAD +
    HEADER_H +
    SECTION_TITLE_H +
    scoresCardH +
    SECTION_GAP +
    SECTION_TITLE_H +
    tableCardH +
    SECTION_GAP +
    SECTION_TITLE_H +
    scorersCardH +
    SECTION_GAP +
    FOOTER_H;

  const [groupImg, appImg] = await Promise.all([
    input.groupLogo ? loadImage(input.groupLogo) : Promise.resolve(null),
    loadImage(APP_LOGO),
  ]);
  const headerImg = groupImg ?? appImg;

  // Dias com muitas partidas: reduz a escala para caber no limite do canvas.
  const scale = Math.max(
    1,
    Math.min(RENDER_SCALE, Math.sqrt(16_000_000 / (W * H))),
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar a imagem.");

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";

  const card = (x: number, y: number, w: number, h: number) => {
    roundRect(ctx, x, y, w, h, CARD_RADIUS);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E1E7E3";
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  const sectionTitle = (text: string, y: number) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#5B6B63";
    ctx.font = font("bold", 24);
    ctx.fillText(text, PAD, y + 26);
  };

  const divider = (x: number, y: number, width: number) => {
    ctx.strokeStyle = "#EDF1EE";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
  };

  // Fundo
  ctx.fillStyle = "#F7F8F7";
  ctx.fillRect(0, 0, W, H);

  // Cabeçalho: logo do grupo e título do dia
  if (headerImg) drawCircularImage(ctx, headerImg, PAD + 58, PAD + 70, 58);
  ctx.textAlign = "left";
  ctx.fillStyle = "#243F35";
  const titleFit = fitText(
    ctx,
    "Partidas do dia",
    W - (PAD + 142) - PAD,
    48,
    "bold",
    30,
  );
  ctx.font = titleFit.font;
  ctx.fillText(titleFit.text, PAD + 142, PAD + 62);

  ctx.fillStyle = "#5B6B63";
  ctx.font = font(500, 26);
  const subtitle = [input.groupName, input.dateLabel]
    .filter((value) => Boolean(value))
    .join(" • ");
  const subtitleFit = fitText(
    ctx,
    subtitle,
    W - (PAD + 142) - PAD,
    26,
    500,
    18,
  );
  ctx.font = subtitleFit.font;
  ctx.fillText(subtitleFit.text, PAD + 142, PAD + 104);

  let y = PAD + HEADER_H;

  // Placares
  sectionTitle("PLACARES", y);
  y += SECTION_TITLE_H;
  card(PAD, y, CONTENT_W, scoresCardH);
  let rowY = y + 20;

  if (input.matches.length === 0) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#5B6B63";
    ctx.font = font(500, 26);
    ctx.fillText("Nenhuma partida registrada.", PAD + 22, rowY + 36);
  } else {
    input.matches.forEach((match, index) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#5B6B63";
      ctx.font = font(500, 22);
      ctx.fillText(`Jogo ${index + 1}`, PAD + 22, rowY + 35);

      const score = `${teamName(match.homeTeam)}  ${match.homeScore} x ${match.awayScore}  ${teamName(match.awayTeam)}`;
      const scoreFit = fitText(ctx, score, CONTENT_W - 190, 30, "bold", 22);
      ctx.textAlign = "center";
      ctx.fillStyle = "#243F35";
      ctx.font = scoreFit.font;
      ctx.fillText(scoreFit.text, PAD + 150 + (CONTENT_W - 170) / 2, rowY + 35);

      if (index < input.matches.length - 1) {
        divider(PAD + 20, rowY + SCORE_ROW_H - 4, CONTENT_W - 40);
      }
      rowY += SCORE_ROW_H;
    });
  }
  y += scoresCardH;

  // Classificação
  y += SECTION_GAP;
  sectionTitle("CLASSIFICAÇÃO", y);
  y += SECTION_TITLE_H;
  card(PAD, y, CONTENT_W, tableCardH);

  const posW = 64;
  const statW = 62;
  const timeW = CONTENT_W - posW - statW * 8;

  topRoundRect(ctx, PAD, y, CONTENT_W, TABLE_HEADER_H, CARD_RADIUS);
  ctx.fillStyle = "#EEF2EF";
  ctx.fill();

  const headerCells = [
    "Pos",
    "Time",
    "P",
    "J",
    "V",
    "E",
    "D",
    "GM",
    "GS",
    "SG",
  ];
  ctx.font = font("bold", 22);
  ctx.fillStyle = "#5B6B63";
  let headerX = PAD;
  headerCells.forEach((label, index) => {
    const width = index === 0 ? posW : index === 1 ? timeW : statW;
    ctx.textAlign = index === 1 ? "left" : "center";
    ctx.fillText(label, index === 1 ? headerX + 20 : headerX + width / 2, y + 32);
    headerX += width;
  });

  let tableRowY = y + TABLE_HEADER_H;
  input.standings.forEach((row, index) => {
    const isLeader = index === 0;
    if (isLeader) {
      ctx.fillStyle = "#E3EFE7";
      ctx.fillRect(PAD + 2, tableRowY, CONTENT_W - 4, TABLE_ROW_H);
    }

    const values = [
      String(row.position),
      teamName(row.teamNumber),
      String(row.points),
      String(row.played),
      String(row.wins),
      String(row.draws),
      String(row.losses),
      String(row.goalsFor),
      String(row.goalsAgainst),
      row.goalDiff > 0 ? `+${row.goalDiff}` : String(row.goalDiff),
    ];

    ctx.fillStyle = "#243F35";
    ctx.font = font(isLeader ? "bold" : 500, isLeader ? 24 : 23);
    let cellX = PAD;
    values.forEach((value, colIndex) => {
      const width = colIndex === 0 ? posW : colIndex === 1 ? timeW : statW;
      ctx.textAlign = colIndex === 1 ? "left" : "center";
      ctx.fillText(
        value,
        colIndex === 1 ? cellX + 20 : cellX + width / 2,
        tableRowY + 31,
      );
      cellX += width;
    });

    if (index < input.standings.length - 1) {
      divider(PAD + 16, tableRowY + TABLE_ROW_H, CONTENT_W - 32);
    }
    tableRowY += TABLE_ROW_H;
  });
  y += tableCardH;

  // Artilharia
  y += SECTION_GAP;
  sectionTitle("ARTILHARIA", y);
  y += SECTION_TITLE_H;
  card(PAD, y, CONTENT_W, scorersCardH);
  rowY = y + 20;

  if (input.scorers.length === 0) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#5B6B63";
    ctx.font = font(500, 26);
    ctx.fillText("Nenhum autor de gol informado.", PAD + 22, rowY + 34);
  } else {
    input.scorers.forEach((scorer, index) => {
      ctx.textAlign = "center";
      ctx.fillStyle = "#5B6B63";
      ctx.font = font("bold", 22);
      ctx.fillText(String(index + 1), PAD + 32, rowY + 33);

      const nameFit = fitText(
        ctx,
        scorer.playerName,
        CONTENT_W - 340,
        28,
        500,
        20,
      );
      ctx.textAlign = "left";
      ctx.fillStyle = "#243F35";
      ctx.font = nameFit.font;
      ctx.fillText(nameFit.text, PAD + 60, rowY + 33);

      ctx.textAlign = "right";
      ctx.fillStyle = "#5B6B63";
      ctx.font = font(500, 22);
      ctx.fillText(teamName(scorer.teamNumber), PAD + CONTENT_W - 150, rowY + 33);

      ctx.fillStyle = "#243F35";
      ctx.font = font("bold", 24);
      ctx.fillText(
        `${scorer.goals} ${scorer.goals === 1 ? "gol" : "gols"}`,
        PAD + CONTENT_W - 20,
        rowY + 33,
      );

      if (index < input.scorers.length - 1) {
        divider(PAD + 20, rowY + SCORER_ROW_H - 4, CONTENT_W - 40);
      }
      rowY += SCORER_ROW_H;
    });
  }
  y += scorersCardH;

  // Rodapé da marca (com a linha da loja quando configurada)
  const footerY = H - FOOTER_H;
  ctx.fillStyle = "#243F35";
  ctx.fillRect(0, footerY, W, FOOTER_H);

  if (appImg) {
    drawCircularImage(ctx, appImg, PAD + 46, footerY + FOOTER_H / 2, 46);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = font("bold", 40);
  const nameY = STORE_URL
    ? footerY + FOOTER_H / 2 - 10
    : footerY + FOOTER_H / 2 + 12;
  ctx.fillText(APP_NAME, PAD + 112, nameY);

  if (STORE_URL) {
    const storeLine = fitText(
      ctx,
      `Baixe grátis: ${STORE_URL}`,
      W - (PAD + 112) - PAD,
      26,
      500,
      16,
    );
    ctx.fillStyle = "#C8A24A";
    ctx.font = storeLine.font;
    ctx.fillText(storeLine.text, PAD + 112, nameY + 42);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Não foi possível gerar a imagem."));
    }, "image/png");
  });

  const stamp = safeFileName(input.dateLabel || input.groupName);
  return {
    blob,
    fileName: `${safeFileName(APP_NAME)}-tabela-${stamp}.png`,
  };
}

interface ShareCapableNavigator extends Navigator {
  canShare?: (data: { files?: File[]; title?: string; text?: string }) => boolean;
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
}

/** Indica se o navegador consegue compartilhar arquivos (Web Share API). */
export function canShareFiles(): boolean {
  const nav = navigator as ShareCapableNavigator;
  if (typeof nav.canShare !== "function" || typeof nav.share !== "function") {
    return false;
  }
  try {
    return nav.canShare({
      files: [new File([""], "teste.png", { type: "image/png" })],
    });
  } catch {
    return false;
  }
}

/**
 * Compartilha a imagem pelo menu do sistema (o usuário escolhe o WhatsApp).
 * Sem suporte a arquivos, baixa o PNG e devolve "downloaded".
 */
export async function shareOrDownload(
  blob: Blob,
  fileName: string,
): Promise<"shared" | "downloaded"> {
  const nav = navigator as ShareCapableNavigator;
  const file = new File([blob], fileName, { type: "image/png" });

  if (canShareFiles() && nav.share) {
    await nav.share({
      files: [file],
      title: APP_NAME,
      text: withStoreLine(APP_TAGLINE),
    });
    return "shared";
  }

  downloadBlob(blob, fileName);
  return "downloaded";
}

/** Link do WhatsApp com a orientação para anexar a imagem baixada. */
export function whatsAppShareUrl(): string {
  const message = withStoreLine(
    `Sorteio dos times no ${APP_NAME}! A imagem foi baixada — ` +
      "anexe aqui no WhatsApp para enviar ao grupo.",
  );
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
