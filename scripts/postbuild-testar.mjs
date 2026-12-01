/**
 * Gera uma versão estática de /testar com as meta tags de compartilhamento.
 *
 * WhatsApp e Instagram leem apenas o HTML da requisição, sem executar o
 * JavaScript do app. Este script copia o index.html já compilado (com os
 * caminhos com hash do build) e troca título/descrição/Open Graph.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const TITLE = "Teste o Time Justo e ganhe 60 dias de Premium";
const DESCRIPTION =
  "Entre no grupo de testadores, instale pela Play Store e use o Time Justo por 14 dias. Candidate-se e ganhe 60 dias de Premium.";
const PAGE_URL = "https://timejusto.vercel.app/testar";
const IMAGE_URL = "https://timejusto.vercel.app/logo-time-justo.png";

const dist = resolve("dist");
const source = join(dist, "index.html");

if (!existsSync(source)) {
  console.warn("[seo] dist/index.html não encontrado; /testar usa a meta padrão.");
  process.exit(0);
}

let html = readFileSync(source, "utf8");

html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${TITLE}</title>`);
html = html.replace(
  /<meta\s+name="description"[^>]*>/i,
  `<meta name="description" content="${DESCRIPTION}" />`,
);
html = html.replace(
  /<meta\s+property="og:title"[^>]*>/i,
  `<meta property="og:title" content="${TITLE}" />`,
);
html = html.replace(
  /<meta\s+property="og:description"[^>]*>/i,
  `<meta property="og:description" content="${DESCRIPTION}" />`,
);
html = html.replace(
  /<meta\s+property="og:image"[^>]*>/i,
  `<meta property="og:image" content="${IMAGE_URL}" />`,
);

const extra = [
  `<meta property="og:type" content="website" />`,
  `<meta property="og:url" content="${PAGE_URL}" />`,
  `<meta property="og:site_name" content="Time Justo" />`,
  `<meta property="og:image:width" content="512" />`,
  `<meta property="og:image:height" content="512" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="${TITLE}" />`,
  `<meta name="twitter:description" content="${DESCRIPTION}" />`,
  `<meta name="twitter:image" content="${IMAGE_URL}" />`,
].join("\n    ");

html = html.replace("</head>", `    ${extra}\n  </head>`);

mkdirSync(join(dist, "testar"), { recursive: true });
writeFileSync(join(dist, "testar", "index.html"), html);
console.log("[seo] dist/testar/index.html gerado");
