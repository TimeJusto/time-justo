/**
 * Identidade do aplicativo. Toda referência à marca deve usar estas constantes.
 */
export const APP_NAME = "Time Justo";

/** Versão exibida na página Sobre (acompanha a versão do package.json). */
export const APP_VERSION = "1.0.2";

/** Endereço público do app (usado em links enviados por e-mail). */
export const APP_SITE_URL = "https://timejusto.vercel.app";

/** Caminho do logo do aplicativo (arquivo em /public). */
export const APP_LOGO = "/logo-time-justo.png";

/** Assinatura usada nas imagens compartilhadas. */
export const APP_TAGLINE = `Sorteado com ${APP_NAME}`;

/** Chamada fixa do rodapé das imagens compartilhadas. */
export const APP_STORE_TEXT = "Baixe grátis no Google Play";

/**
 * Link do app na loja, usado nos textos compartilhados.
 * Vazio enquanto o app não estiver publicado: a linha não aparece.
 */
export const STORE_URL = "";

/** Linha final dos textos compartilhados (omissa quando STORE_URL está vazia). */
export function withStoreLine(text: string): string {
  if (!STORE_URL) return text;
  return `${text}\n\n⚽ Times sorteados pelo ${APP_NAME} – baixe grátis: ${STORE_URL}`;
}

/** Nome de grupo padrão. */
export const DEFAULT_GROUP_NAME = "Meu Grupo";

/** Limite de caracteres do nome do grupo. */
export const GROUP_NAME_MAX_LENGTH = 40;
