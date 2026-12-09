import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Share2 } from "lucide-react";
import type { DrawTeam } from "@/types";
import { useApp } from "@/context/AppContext";
import { getPlayerPhotoUrl } from "@/lib/playerPhotos";
import { generateStoriesImage } from "@/lib/storiesImage";
import { jerseyColorFor } from "@/lib/teamColors";
import { shareOrDownload } from "@/lib/shareImage";
import { downloadBlob } from "@/lib/imageUtils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StoriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: DrawTeam | null;
  dateLabel: string;
}

/** Escalação do time em 1080x1920 para os Stories. */
export function StoriesDialog({
  open,
  onOpenChange,
  team,
  dateLabel,
}: StoriesDialogProps) {
  const { players, settings, effectiveSettings } = useApp();
  const [preview, setPreview] = useState<{
    url: string;
    blob: Blob;
    fileName: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !team) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setPreview(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      const photoUrls: Record<string, string | null> = {};
      await Promise.all(
        team.players.map(async (drawPlayer) => {
          const player = players.find((item) => item.id === drawPlayer.playerId);
          if (!player?.photoPath) {
            photoUrls[drawPlayer.playerId] = null;
            return;
          }
          photoUrls[drawPlayer.playerId] = await getPlayerPhotoUrl(
            player.photoPath,
          );
        }),
      );

      return generateStoriesImage({
        groupName: settings.groupName,
        groupLogo: effectiveSettings.groupLogo,
        team,
        dateLabel,
        jerseyColor: jerseyColorFor(settings.jerseyColors, team.teamNumber).hex,
        photoUrls,
      });
    })()
      .then((result) => {
        if (cancelled || !result) return;
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(result.blob);
        previewUrlRef.current = url;
        setPreview({ url, blob: result.blob, fileName: result.fileName });
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Não foi possível gerar a escalação.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    team,
    dateLabel,
    players,
    settings.groupName,
    settings.jerseyColors,
    effectiveSettings.groupLogo,
  ]);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  const handleShare = async () => {
    if (!preview) return;
    setSharing(true);
    try {
      const mode = await shareOrDownload(preview.blob, preview.fileName);
      if (mode === "shared") {
        toast.success("Imagem compartilhada. Escolha o Stories ou o WhatsApp.");
      } else {
        toast.info("Imagem baixada. Abra o Instagram ou o WhatsApp para enviar.");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        toast.error(
          "Não foi possível compartilhar a imagem. Baixe e envie manualmente.",
        );
      }
    } finally {
      setSharing(false);
    }
  };

  const handleDownload = () => {
    if (!preview) return;
    try {
      downloadBlob(preview.blob, preview.fileName);
      toast.success("Imagem baixada.");
    } catch {
      toast.error("Não foi possível baixar a imagem.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Escalação para os Stories</DialogTitle>
          <DialogDescription>
            Imagem 1080x1920 pronta para o Instagram e o WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[64vh] items-center justify-center overflow-auto rounded-lg border bg-muted/30 p-2">
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : preview ? (
            <img
              src={preview.url}
              alt="Prévia da escalação do time"
              className="max-h-[60vh] w-auto rounded-md"
            />
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Não foi possível gerar a imagem.
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="outline" disabled={!preview} onClick={handleDownload}>
            <Download className="h-4 w-4" />
            Baixar imagem
          </Button>
          <Button disabled={!preview || sharing} onClick={handleShare}>
            <Share2 className="h-4 w-4" />
            Compartilhar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
