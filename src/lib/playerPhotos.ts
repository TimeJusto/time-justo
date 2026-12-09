import { supabase } from "@/integrations/supabase/client";

/** Bucket privado das fotos de rosto. Visível apenas para a conta dona. */
export const PLAYER_PHOTOS_BUCKET = "player-photos";

/** Lado da foto guardada (quadrado, comprimido). */
const PHOTO_SIZE = 400;
const SIGNED_URL_TTL = 60 * 60; // 1 hora

interface CachedUrl {
  url: string;
  expiresAt: number;
}

const urlCache = new Map<string, CachedUrl>();

/**
 * Recorta o centro da imagem em um quadrado de 400x400 e comprime em JPEG.
 * O recorte circular é aplicado na exibição e nas imagens geradas.
 */
export function cropToSquareBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Selecione um arquivo de imagem."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagem inválida."));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sourceX = (img.width - side) / 2;
        const sourceY = (img.height - side) / 2;

        const canvas = document.createElement("canvas");
        canvas.width = PHOTO_SIZE;
        canvas.height = PHOTO_SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(
          img,
          sourceX,
          sourceY,
          side,
          side,
          0,
          0,
          PHOTO_SIZE,
          PHOTO_SIZE,
        );
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Não foi possível processar a imagem."));
          },
          "image/jpeg",
          0.85,
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Envia a foto e devolve o caminho guardado no cadastro do jogador. */
export async function uploadPlayerPhoto(
  userId: string,
  file: File,
): Promise<string> {
  const blob = await cropToSquareBlob(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;

  const { error } = await supabase.storage
    .from(PLAYER_PHOTOS_BUCKET)
    .upload(path, blob, {
      contentType: "image/jpeg",
      cacheControl: "3600",
      upsert: true,
    });

  if (error) throw new Error("Não foi possível enviar a foto agora.");
  return path;
}

/** Apaga uma foto do armazenamento (sem falhar se ela já não existir). */
export async function deletePlayerPhoto(path: string): Promise<void> {
  try {
    await supabase.storage.from(PLAYER_PHOTOS_BUCKET).remove([path]);
  } catch {
    // A foto pode já ter sido removida; não interrompe o fluxo.
  }
  urlCache.delete(path);
}

/** URL assinada (temporária) da foto, com cache em memória. */
export async function getPlayerPhotoUrl(
  path: string,
): Promise<string | null> {
  const cached = urlCache.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.url;

  const { data, error } = await supabase.storage
    .from(PLAYER_PHOTOS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL);

  if (error || !data?.signedUrl) return null;

  urlCache.set(path, {
    url: data.signedUrl,
    expiresAt: Date.now() + (SIGNED_URL_TTL - 60) * 1000,
  });
  return data.signedUrl;
}

/** Limpa o cache (usado ao trocar de conta). */
export function clearPlayerPhotoCache(): void {
  urlCache.clear();
}
