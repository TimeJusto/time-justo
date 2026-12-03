import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ClipboardCopy,
  Download,
  Loader2,
  MessageCircle,
  Share2,
} from "lucide-react";
import type { DayMatch } from "@/types";
import { buildMatchesShareText, type ScorerRow, type TeamStanding } from "@/lib/dayMatches";
import { generateTableImage, shareOrDownload } from "@/lib/shareImage";
import { withStoreLine } from "@/lib/brand";
import { downloadBlob } from "@/lib/imageUtils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface TableShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupName: string;
  groupLogo: string | null;
  dateLabel: string;
  matches: DayMatch[];
  standings: TeamStanding[];
  scorers: ScorerRow[];
}

/** Compartilha a tabela do dia como imagem (mesmo caminho da imagem dos times). */
export function TableShareDialog({
  open,
  onOpenChange,
  groupName,
  groupLogo,
  dateLabel,
  matches,
  standings,
  scorers,
}: TableShareDialogProps) {
  const [preview, setPreview] = useState<{
    url: string;
    blob: Blob;
    fileName: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [manualWhatsApp, setManualWhatsApp] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setPreview(null);
      setManualWhatsApp(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setManualWhatsApp(false);

    generateTableImage({
      groupName,
      groupLogo,
      dateLabel,
      matches,
      standings,
      scorers,
    })
      .then((result) => {
        if (cancelled) return;
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(result.blob);
        previewUrlRef.current = url;
        setPreview({ url, blob: result.blob, fileName: result.fileName });
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Não foi possível gerar a imagem da tabela.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, groupName, groupLogo, dateLabel, matches, standings, scorers]);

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
        toast.success("Imagem compartilhada. Escolha o WhatsApp para enviar.");
      } else {
        setManualWhatsApp(true);
        toast.info("Imagem baixada. Abra o WhatsApp e anexe a imagem.");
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

  const handleCopyText = async () => {
    const text = buildMatchesShareText({
      dateLabel,
      matches,
      standings,
      scorers,
    });
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Tabela copiada como texto.");
    } catch {
      toast.error("Não foi possível copiar o texto.");
    }
  };

  const handleOpenWhatsApp = () => {
    const message = withStoreLine(
      "Partidas do dia no Time Justo! A imagem foi baixada — anexe aqui no WhatsApp para enviar ao grupo.",
    );
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Compartilhar tabela</DialogTitle>
          <DialogDescription>
            Imagem com os placares, a classificação e a artilharia do dia. A
            mensagem não é enviada automaticamente: você escolhe o contato ou
            grupo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[52vh] items-center justify-center overflow-auto rounded-lg border bg-muted/30 p-2">
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : preview ? (
            <img
              src={preview.url}
              alt="Prévia da imagem da tabela do dia"
              className="max-h-[48vh] w-auto rounded-md"
            />
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Não foi possível gerar a imagem.
            </p>
          )}
        </div>

        {manualWhatsApp ? (
          <div className="rounded-md border border-success/40 bg-success-light px-3 py-2 text-xs text-success">
            Imagem baixada. Abra o WhatsApp, escolha o grupo e{" "}
            <strong>anexe a imagem</strong> da galeria para enviar.
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          {manualWhatsApp ? (
            <Button variant="secondary" onClick={handleOpenWhatsApp}>
              <MessageCircle className="h-4 w-4" />
              Abrir WhatsApp
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="outline" onClick={() => void handleCopyText()}>
            <ClipboardCopy className="h-4 w-4" />
            Copiar como texto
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
