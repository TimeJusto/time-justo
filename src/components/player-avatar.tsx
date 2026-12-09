import { useEffect, useState } from "react";
import { getPlayerPhotoUrl } from "@/lib/playerPhotos";
import { nameInitials } from "@/lib/initials";
import { cn } from "@/lib/utils";

interface PlayerAvatarProps {
  name: string;
  photoPath?: string | null;
  /** Lado em pixels. */
  size?: number;
  className?: string;
  textClassName?: string;
}

/** Foto do jogador em círculo; sem foto, mostra as iniciais. */
export function PlayerAvatar({
  name,
  photoPath,
  size = 40,
  className,
  textClassName,
}: PlayerAvatarProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!photoPath) {
      setUrl(null);
      return;
    }
    void getPlayerPhotoUrl(photoPath).then((result) => {
      if (active) setUrl(result);
    });
    return () => {
      active = false;
    };
  }, [photoPath]);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-bold text-primary ring-1 ring-border",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden={Boolean(url)}
    >
      {url ? (
        <img
          src={url}
          alt={`Foto de ${name}`}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          className={cn("uppercase leading-none", textClassName)}
          style={{ fontSize: Math.max(11, Math.round(size * 0.36)) }}
        >
          {nameInitials(name)}
        </span>
      )}
    </span>
  );
}
