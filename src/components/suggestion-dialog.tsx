import { Lightbulb, Mail } from "lucide-react";
import { APP_VERSION } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SuggestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Envio de sugestão por e-mail. */
export function SuggestionDialog({
  open,
  onOpenChange,
}: SuggestionDialogProps) {
  const handleEmail = () => {
    const subject = encodeURIComponent("Sugestão – Time Justo");
    const body = encodeURIComponent(
      `Versão do app: ${APP_VERSION}\n\nSugestão: `,
    );
    window.location.href = `mailto:timejusto.app@gmail.com?subject=${subject}&body=${body}`;
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-primary" />
            Enviar sugestão
          </DialogTitle>
          <DialogDescription>
            Envie sua sugestão por e-mail para o Time Justo.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Button onClick={handleEmail}>
            <Mail className="h-4 w-4" />
            Por e-mail
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
