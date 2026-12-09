import type { DrawTeam, Player } from "@/types";
import { getPlayerPhotoUrl } from "@/lib/playerPhotos";
import { generateStoriesImage, type StoriesImageResult } from "@/lib/storiesImage";

export interface StoriesExportInput {
  team: DrawTeam;
  players: Player[];
  groupName: string;
  groupLogo: string | null;
  dateLabel: string;
}

/** Gera a escalação de um time, resolvendo as fotos do cadastro. */
export async function buildStoriesImage(
  input: StoriesExportInput,
): Promise<StoriesImageResult> {
  const photoUrls: Record<string, string | null> = {};

  await Promise.all(
    input.team.players.map(async (drawPlayer) => {
      const player = input.players.find(
        (item) => item.id === drawPlayer.playerId,
      );
      photoUrls[drawPlayer.playerId] = player?.photoPath
        ? await getPlayerPhotoUrl(player.photoPath)
        : null;
    }),
  );

  return generateStoriesImage({
    groupName: input.groupName,
    groupLogo: input.groupLogo,
    team: input.team,
    dateLabel: input.dateLabel,
    photoUrls,
  });
}
