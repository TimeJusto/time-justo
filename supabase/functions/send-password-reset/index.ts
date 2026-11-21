import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SITE_URL = "https://timejusto.vercel.app";
const RESET_PATH = "/redefinir-senha";
const SENDER = { name: "Time Justo", email: "timejusto.app@gmail.com" };
const SUBJECT = "Redefinir sua senha – Time Justo";

/** Um pedido por minuto e no máximo 5 por dia para o mesmo endereço. */
const COOLDOWN_SECONDS = 60;
const DAILY_LIMIT = 5;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  return `${user.slice(0, 1)}***@${domain}`;
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function buildHtml(actionLink: string): string {
  const href = actionLink.replace(/&/g, "&amp;");
  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;color:#26352f;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:10px;padding:28px;">
            <tr>
              <td style="font-size:18px;font-weight:bold;padding-bottom:16px;">Time Justo</td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;padding-bottom:8px;">
                Recebemos um pedido para redefinir a senha da sua conta.
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;padding-bottom:20px;">
                Toque no botão abaixo para criar uma nova senha:
              </td>
            </tr>
            <tr>
              <td align="left" style="padding-bottom:20px;">
                <a href="${href}" style="display:inline-block;background:#2a3b36;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:13px 22px;border-radius:8px;">
                  Criar nova senha
                </a>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.5;color:#55655e;padding-bottom:12px;">
                O link vale por 1 hora e só pode ser usado uma vez. Se o botão não abrir, copie e cole este endereço no navegador:
              </td>
            </tr>
            <tr>
              <td style="font-size:12px;line-height:1.5;color:#55655e;word-break:break-all;padding-bottom:16px;">
                <a href="${href}" style="color:#2a3b36;">${href}</a>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.5;color:#55655e;">
                Se você não pediu a troca, ignore este e-mail: sua senha continua a mesma.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildText(actionLink: string): string {
  return [
    "Time Justo",
    "",
    "Recebemos um pedido para redefinir a senha da sua conta.",
    "Abra o link abaixo para criar uma nova senha:",
    "",
    actionLink,
    "",
    "O link vale por 1 hora e só pode ser usado uma vez.",
    "Se você não pediu a troca, ignore este e-mail.",
  ].join("\n");
}

/**
 * Envia o e-mail de redefinição de senha pela Brevo.
 * O link é gerado no servidor (nunca no cliente) e aponta para /redefinir-senha.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  try {
    const payload = await req.json().catch(() => null);
    const email =
      typeof payload?.email === "string"
        ? payload.email.trim().toLowerCase()
        : "";

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return json({ ok: false, error: "invalid_email" }, 200);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const brevoKey = Deno.env.get("BREVO_API_KEY");

    if (!supabaseUrl || !serviceKey || !brevoKey) {
      console.error(
        "send-password-reset: missing configuration",
        JSON.stringify({
          hasUrl: Boolean(supabaseUrl),
          hasServiceKey: Boolean(serviceKey),
          hasBrevoKey: Boolean(brevoKey),
        }),
      );
      return json({ ok: false, error: "server_not_configured" }, 500);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const emailHash = await sha256(email);

    const { data: previous, error: throttleError } = await admin
      .from("password_reset_requests")
      .select("requests, window_started_at, last_request_at")
      .eq("email_hash", emailHash)
      .maybeSingle();

    if (throttleError) {
      console.error(
        "send-password-reset: throttle read failed",
        throttleError.message,
      );
    }

    const now = Date.now();
    let nextRequests = 1;
    let windowStartedAt = new Date(now).toISOString();

    if (previous) {
      const lastAt = new Date(previous.last_request_at).getTime();
      const elapsedSeconds = Math.floor((now - lastAt) / 1000);

      if (elapsedSeconds >= 0 && elapsedSeconds < COOLDOWN_SECONDS) {
        return json(
          {
            ok: false,
            error: "cooldown",
            retryAfterSeconds: COOLDOWN_SECONDS - elapsedSeconds,
          },
          200,
        );
      }

      const windowAge = now - new Date(previous.window_started_at).getTime();
      if (windowAge < 86_400_000) {
        if (previous.requests >= DAILY_LIMIT) {
          return json({ ok: false, error: "daily_limit" }, 200);
        }
        nextRequests = previous.requests + 1;
        windowStartedAt = previous.window_started_at;
      }
    }

    const { data: linkData, error: linkError } =
      await admin.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo: `${SITE_URL}${RESET_PATH}` },
      });

    if (linkError) {
      const message = linkError.message.toLowerCase();
      if (message.includes("not found")) {
        // Não revela se a conta existe.
        console.log("send-password-reset: unknown account", maskEmail(email));
        return json({ ok: true, sent: false }, 200);
      }
      console.error(
        "send-password-reset: generateLink failed",
        maskEmail(email),
        linkError.message,
      );
      return json({ ok: false, error: "link_failed" }, 502);
    }

    const actionLink = linkData?.properties?.action_link;
    if (!actionLink) {
      console.error("send-password-reset: empty action link", maskEmail(email));
      return json({ ok: false, error: "link_failed" }, 502);
    }

    const brevoResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: SENDER,
        to: [{ email }],
        subject: SUBJECT,
        htmlContent: buildHtml(actionLink),
        textContent: buildText(actionLink),
      }),
    });

    if (!brevoResponse.ok) {
      const detail = await brevoResponse.text();
      console.error(
        "send-password-reset: brevo failed",
        maskEmail(email),
        brevoResponse.status,
        detail.slice(0, 500),
      );

      // Limite diário do provedor (300/dia no plano grátis): aviso claro.
      const limitReached =
        /limit|quota/i.test(detail) &&
        (brevoResponse.status === 400 || brevoResponse.status === 429);

      return json(
        { ok: false, error: limitReached ? "provider_limit" : "send_failed" },
        limitReached ? 200 : 502,
      );
    }

    const { error: saveError } = await admin
      .from("password_reset_requests")
      .upsert(
        {
          email_hash: emailHash,
          requests: nextRequests,
          window_started_at: windowStartedAt,
          last_request_at: new Date(now).toISOString(),
        },
        { onConflict: "email_hash" },
      );

    if (saveError) {
      // O e-mail já saiu; apenas registra o problema de contagem.
      console.error(
        "send-password-reset: throttle write failed",
        saveError.message,
      );
    }

    console.log("send-password-reset: sent", maskEmail(email));
    return json({ ok: true, sent: true }, 200);
  } catch (error) {
    console.error("send-password-reset: unexpected error", error);
    return json({ ok: false, error: "unexpected" }, 500);
  }
});
