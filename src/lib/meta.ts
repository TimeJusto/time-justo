import { useEffect } from "react";

/**
 * Metas da página para compartilhamento.
 * A /testar também tem uma versão estática (gerada no build) com as mesmas
 * informações, porque WhatsApp e Instagram não executam JavaScript.
 */

const SITE_URL = "https://timejusto.vercel.app";
const OG_IMAGE = `${SITE_URL}/logo-time-justo.png`;

const DEFAULT_TITLE = "Time Justo";
const DEFAULT_DESCRIPTION =
  "Time Justo: sorteio equilibrado de times para o seu grupo.";
const DEFAULT_OG_DESCRIPTION =
  "Sorteio equilibrado de times para o seu grupo. Salve, compartilhe e jogue.";

export const TESTAR_META = {
  title: "Teste o Time Justo e ganhe 60 dias de Premium",
  description:
    "Entre no grupo de testadores, instale pela Play Store e use o Time Justo por 14 dias. Candidate-se e ganhe 60 dias de Premium.",
  url: `${SITE_URL}/testar`,
} as const;

type MetaAttr = "name" | "property";

function upsertMeta(attr: MetaAttr, key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

/** Aplica as metas enquanto a página está aberta e devolve o padrão ao sair. */
export function usePageMeta(title: string, description: string, url: string) {
  useEffect(() => {
    document.title = title;
    upsertMeta("name", "description", description);
    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:image", OG_IMAGE);
    upsertMeta("property", "og:url", url);
    upsertMeta("property", "og:type", "website");
    upsertMeta("property", "og:site_name", "Time Justo");
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", OG_IMAGE);

    return () => {
      // Volta ao padrão do app ao sair da página (sem deixar meta "presa").
      document.title = DEFAULT_TITLE;
      upsertMeta("name", "description", DEFAULT_DESCRIPTION);
      upsertMeta("property", "og:title", DEFAULT_TITLE);
      upsertMeta("property", "og:description", DEFAULT_OG_DESCRIPTION);
      upsertMeta("property", "og:url", `${SITE_URL}/`);
      upsertMeta("property", "og:image", OG_IMAGE);
      upsertMeta("name", "twitter:title", DEFAULT_TITLE);
      upsertMeta("name", "twitter:description", DEFAULT_OG_DESCRIPTION);
      upsertMeta("name", "twitter:image", OG_IMAGE);
    };
  }, [title, description, url]);
}
