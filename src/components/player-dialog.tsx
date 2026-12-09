import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import type { Player, Position } from "@/types";
import { POSITIONS } from "@/lib/normalize";
import { starOptions } from "@/lib/scale";
import { deletePlayerPhoto, uploadPlayerPhoto } from "@/lib/playerPhotos";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { PlayerAvatar } from "@/components/player-avatar";
import { nameInitials } from "@/lib/initials";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface PlayerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Jogador em edição (null = novo jogador). */
  initial: Player | null;
  onSave: (input: {
    name: string;
    position: Position;
    stars: number;
    confirmed: boolean;
    photoPath: string | null;
    photoConsent: boolean;
  }) => string | null;
}

export function PlayerDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: PlayerDialogProps) {
  const { effectiveSettings } = useApp();
  const { user } = useAuth();
  const starScale = effectiveSettings.starScale;
  const [name, setName] = useState("");
  const [position, setPosition] = useState<Position>("Meia");
  const [stars, setStars] = useState("3");
  const [confirmed, setConfirmed] = useState(true);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Mantém notas fora da escala atual visíveis para o usuário corrigir.
  const options = useMemo(() => {
    const base = starOptions(starScale);
    const current = initial?.stars;
    if (current && current >= 1 && !base.includes(current)) {
      return [...base, current].sort((a, b) => a - b);
    }
    return base;
  }, [starScale, initial]);

  const clearPreviewUrl = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setPosition(initial?.position ?? "Meia");
      setStars(String(initial?.stars ?? Math.min(3, starScale)));
      setConfirmed(initial?.confirmed ?? true);
      setPhotoPath(initial?.photoPath ?? null);
      setPhotoConsent(initial?.photoConsent ?? false);
      setPhotoFile(null);
      clearPreviewUrl();
      setPhotoPreview(null);
      setError(null);
      setBusy(false);
    }
  }, [open, initial, starScale]);

  useEffect(() => () => clearPreviewUrl(), []);

  const handlePhotoChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem.");
      return;
    }
    clearPreviewUrl();
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPhotoPreview(url);
    setPhotoFile(file);
    setError(null);
  };

  const handleRemovePhoto = () => {
    clearPreviewUrl();
    setPhotoPreview(null);
    setPhotoFile(null);
    setPhotoPath(null);
    setPhotoConsent(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    const hasPhoto = Boolean(photoFile || photoPath);
    if (hasPhoto && !photoConsent) {
      setError("Confirme a autorização do jogador para usar a foto.");
      return;
    }

    setBusy(true);
    let uploadedPath: string | null = null;

    try {
      let finalPath = photoPath;
      if (photoFile) {
        if (!user) throw new Error("Entre na sua conta para salvar a foto.");
        uploadedPath = await uploadPlayerPhoto(user.id, photoFile);
        finalPath = uploadedPath;
      }

      const result = onSave({
        name,
        position,
        stars: Number(stars),
        confirmed,
        photoPath: hasPhoto ? finalPath : null,
        photoConsent: hasPhoto ? photoConsent : false,
      });

      if (result !== null) {
        // Mantém o cadastro como estava: a foto enviada não fica solta.
        if (uploadedPath) void deletePlayerPhoto(uploadedPath);
        setError(result);
        return;
      }

      if (initial?.photoPath && initial.photoPath !== finalPath) {
        void deletePlayerPhoto(initial.photoPath);
      }
      onOpenChange(false);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Não foi possível salvar a foto.",
      );
    } finally {
      setBusy(false);
    }
  };

  const previewName = name.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initial ? "Editar jogador" : "Adicionar jogador"}
          </DialogTitle>
          <DialogDescription>
            Preencha os dados do jogador para{" "}
            {initial ? "atualizar" : "incluir no"} cadastro.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="flex items-center gap-3">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Prévia da foto do rosto"
                className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-border"
              />
            ) : photoPath ? (
              <PlayerAvatar
                name={previewName || "Jogador"}
                photoPath={photoPath}
                size={80}
              />
            ) : (
              <span
                className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary ring-1 ring-border"
                style={{ fontSize: 26 }}
              >
                {nameInitials(previewName || "?")}
              </span>
            )}

            <div className="grid gap-2">
              <Label className="text-xs">Foto do rosto (opcional)</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  handlePhotoChange(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4" />
                  Escolher foto
                </Button>
                {photoFile || photoPath ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={handleRemovePhoto}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remover
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <label
            htmlFor="player-photo-consent"
            className="flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm"
          >
            <Checkbox
              id="player-photo-consent"
              checked={photoConsent}
              onCheckedChange={(checked) => setPhotoConsent(checked === true)}
              className="mt-0.5"
            />
            <span className="text-muted-foreground">
              O jogador autorizou o uso da foto
            </span>
          </label>
          <p className="-mt-2 text-xs text-muted-foreground">
            A foto é opcional, usada na escalação para os Stories. Ela fica
            guardada na sua conta e só aparece para você.
          </p>

          <div className="grid gap-2">
            <Label htmlFor="player-name">Nome</Label>
            <Input
              id="player-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do jogador"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="player-position">Posição</Label>
              <Select
                value={position}
                onValueChange={(v) => setPosition(v as Position)}
              >
                <SelectTrigger id="player-position">
                  <SelectValue placeholder="Posição" />
                </SelectTrigger>
                <SelectContent>
                  {POSITIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="player-stars">Nota (1 a {starScale})</Label>
              <Select value={stars} onValueChange={setStars}>
                <SelectTrigger id="player-stars">
                  <SelectValue placeholder="Nota" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} ★
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border px-3 py-2.5">
            <Label htmlFor="player-confirmed">Confirmado no elenco do dia</Label>
            <Switch
              id="player-confirmed"
              checked={confirmed}
              onCheckedChange={setConfirmed}
            />
          </div>

          {error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? "Salvar alterações" : "Adicionar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
