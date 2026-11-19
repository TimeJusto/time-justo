/**
 * Link de redefinição de senha enviado por e-mail.
 *
 * O endereço de retorno do e-mail pode cair na raiz do site. Este módulo lê a
 * URL antes de o cliente do Cloud consumir os parâmetros e leva o usuário para
 * /redefinir-senha, sem perder o token que autoriza a troca de senha.
 */
const RAW_URL =
  typeof window === "undefined"
    ? ""
    : `${window.location.search}${window.location.hash}`;

/** Link com token de recuperação (fluxo implícito) ou código PKCE. */
const HAS_RECOVERY_TOKEN =
  /type=recovery/i.test(RAW_URL) || /[?&#]code=/i.test(RAW_URL);

/** Link inválido/expirado devolvido pelo serviço de autenticação. */
const HAS_LINK_ERROR =
  /error_code=otp_expired|error=access_denied|error_description=/i.test(
    RAW_URL,
  );

const RESET_PATH = "/redefinir-senha";

/** Move a URL do link de recuperação para a tela de nova senha. */
export function redirectRecoveryLink(): void {
  if (!HAS_RECOVERY_TOKEN && !HAS_LINK_ERROR) return;
  if (typeof window === "undefined") return;
  if (window.location.pathname === RESET_PATH) return;

  window.history.replaceState(
    null,
    "",
    `${RESET_PATH}${window.location.search}${window.location.hash}`,
  );
}

/** Mensagem para link expirado ou já utilizado. */
export const AUTH_LINK_ERROR_MESSAGE = HAS_LINK_ERROR
  ? "Este link de redefinição expirou ou já foi usado. Peça um novo link."
  : null;
