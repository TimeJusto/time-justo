import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type {
  AppDataSnapshot,
  DayMatch,
  CurrentDraw,
  Draw,
  DrawResult,
  Player,
  Position,
  Settings,
  SyncStatus,
} from "@/types";
import {
  DEVICE_SCOPE,
  accountScope,
  markDeviceMigration,
  readDeviceMigration,
} from "@/services/storage";
import { supabase } from "@/integrations/supabase/client";
import {
  isDuplicateName,
  validateAndNormalizeRoster,
} from "@/services/playerService";
import {
  ALL_ENTITIES,
  EMPTY_SNAPSHOT,
  chooseNewerSnapshots,
  clearScope,
  fetchCloudSnapshot,
  getLastSync,
  getLocalUpdatedAt,
  getQueue,
  markQueued,
  markTombstone,
  pushEntities,
  readSnapshot,
  setLastSync,
  setLocalUpdatedAt,
  writeSnapshot,
  type EntityKey,
} from "@/services/repository";
import {
  checkDrawAllowance,
  localDayKey,
  readDrawUsage,
  recordDrawUsage,
} from "@/services/drawUsage";
import { performDraw } from "@/algorithm/drawAlgorithm";
import { INITIAL_SETTINGS } from "@/data/initialData";
import { normalizeName, sortPlayers } from "@/lib/normalize";
import { formatDateBR } from "@/lib/format";
import { getLabels, type GameLabels } from "@/lib/labels";
import {
  applyPlanLimits,
  getPlanLimits,
  trialMatchesLeft,
  type PlanLimits,
  type PremiumNoticeKind,
  type PremiumSource,
} from "@/lib/planLimits";
import { NETWORK_ERROR_MESSAGE } from "@/lib/networkMessages";
import { deletePlayerPhoto } from "@/lib/playerPhotos";
import { useAuth } from "./AuthContext";

export interface PlayerInput {
  name: string;
  position: Position;
  stars: number;
  confirmed: boolean;
  /** Caminho da foto no armazenamento (null = sem foto). */
  photoPath?: string | null;
  /** Autorização do jogador para usar a foto. */
  photoConsent?: boolean;
}

interface AppContextValue {
  players: Player[];
  settings: Settings;
  /** Configurações já limitadas pelo plano em uso. */
  effectiveSettings: Settings;
  limits: PlanLimits;
  isPremium: boolean;
  premiumSource: PremiumSource;
  trialLeft: number;
  currentDraw: CurrentDraw | null;
  history: Draw[];
  /** Partidas do dia do sorteio atual. */
  dayMatches: DayMatch[];
  /** Grava as partidas do dia (no sorteio atual e no Histórico, se já salvo). */
  saveDayMatches(matches: DayMatch[]): void;
  /** Rótulos exibidos conforme o termo escolhido para o jogo. */
  labels: GameLabels;
  addPlayer(input: PlayerInput): string | null;
  updatePlayer(id: string, input: PlayerInput): string | null;
  deletePlayer(id: string): void;
  toggleConfirmed(id: string): void;
  updateList(): { success: boolean; messages: string[] };
  saveSettings(settings: Settings): void;
  runDraw(): DrawResult;
  saveBaba(): Draw | null;
  removeBaba(id: string): void;
  resetAll(): void;
  clearAll(): void;
  /** Premium com dados na nuvem. */
  cloudMode: boolean;
  syncStatus: SyncStatus;
  lastSyncAt: number | null;
  /** Momento da última atualização vinda da nuvem (realtime ou busca periódica). */
  liveSyncAt: number | null;
  online: boolean;
  /** Dados da conta já carregados (nada é exibido antes da sessão). */
  dataReady: boolean;
  refreshAccount(): Promise<void>;
  premiumNotice: PremiumNoticeKind | null;
  showPremiumNotice(kind: PremiumNoticeKind): void;
  dismissPremiumNotice(): void;
}

/** Estrelas aceitas pelo cadastro (o plano limita a entrada, não os dados antigos). */
const MAX_STARS_ABSOLUTE = 10;

/** Espaço com dados do grupo (jogadores, histórico, sorteio ou configuração salva). */
function hasAccountContent(snapshot: AppDataSnapshot): boolean {
  return (
    snapshot.players.length > 0 ||
    snapshot.history.length > 0 ||
    snapshot.currentDraw !== null ||
    snapshot.settings.configured
  );
}

function clampStars(stars: number, starScale: number): number {
  const value = Math.round(Number(stars));
  if (!Number.isFinite(value)) return 1;
  return Math.min(starScale, Math.max(1, value));
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const {
    user,
    isCloud,
    isPremium,
    premiumSource,
    profile,
    loading: authLoading,
    profileLoading,
    refreshProfile,
  } = useAuth();
  const userId = user?.id ?? null;

  // Nenhum dado é exibido antes de existir sessão válida e plano confirmado.
  const [players, setPlayers] = useState<Player[]>([]);
  const [settings, setSettings] = useState<Settings>(INITIAL_SETTINGS);
  const [currentDraw, setCurrentDraw] = useState<CurrentDraw | null>(null);
  const [history, setHistory] = useState<Draw[]>([]);
  const [dataReady, setDataReady] = useState(false);

  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncAt, setLastSyncAtState] = useState<number | null>(() =>
    getLastSync(),
  );
  const [liveSyncAt, setLiveSyncAt] = useState<number | null>(null);
  const [premiumNotice, setPremiumNotice] = useState<PremiumNoticeKind | null>(
    null,
  );

  /** Espaço da conta em uso ("" enquanto não há sessão). */
  const scopeRef = useRef<string>("");
  /** "cloud" = conta Premium/admin, "local" = conta Grátis neste aparelho. */
  const modeRef = useRef<"cloud" | "local" | "">("");
  const pullSignatureRef = useRef<string>("");
  const lastNetworkToastRef = useRef<number>(0);
  const trialDrawRef = useRef<number>(0);

  const limits = useMemo<PlanLimits>(
    () => getPlanLimits(isPremium),
    [isPremium],
  );
  const effectiveSettings = useMemo<Settings>(
    () => applyPlanLimits(settings, limits),
    [settings, limits],
  );
  const trialLeft = trialMatchesLeft(profile);

  const labels = useMemo<GameLabels>(
    () => getLabels(settings.gameTerm),
    [settings.gameTerm],
  );

  const showNetworkToast = useCallback(() => {
    const now = Date.now();
    if (now - lastNetworkToastRef.current < 15000) return;
    lastNetworkToastRef.current = now;
    toast.error(NETWORK_ERROR_MESSAGE);
  }, []);

  const showPremiumNotice = useCallback((kind: PremiumNoticeKind) => {
    setPremiumNotice(kind);
  }, []);

  const dismissPremiumNotice = useCallback(() => {
    setPremiumNotice(null);
  }, []);

  const applySnapshot = useCallback((snapshot: AppDataSnapshot) => {
    setPlayers(snapshot.players);
    setSettings(snapshot.settings);
    setCurrentDraw(snapshot.currentDraw);
    setHistory(snapshot.history);
  }, []);

  /** Grava no espaço em uso e, na conta com nuvem, envia para o servidor. */
  const persist = useCallback(
    (patch: Partial<AppDataSnapshot>, entities: EntityKey[]) => {
      const scope = scopeRef.current;
      // Sem sessão não existe gravação local: o app inteiro exige login.
      if (!scope || !userId || scope === DEVICE_SCOPE) return;

      const at = Date.now();
      writeSnapshot(scope, patch, at);

      if (!isCloud) return;

      if (!navigator.onLine) {
        markQueued(scope, entities);
        setSyncStatus("pending");
        return;
      }

      setSyncStatus("syncing");
      void pushEntities(
        scope,
        userId,
        readSnapshot(scope),
        entities,
        at,
      ).then((ok) => {
        if (ok) {
          setSyncStatus("idle");
          setLastSyncAtState(getLastSync());
        } else {
          markQueued(scope, entities);
          setSyncStatus(navigator.onLine ? "error" : "pending");
          if (navigator.onLine) showNetworkToast();
        }
      });
    },
    [isCloud, userId, showNetworkToast],
  );

  const commit = useCallback(
    (patch: Partial<AppDataSnapshot>, entities: EntityKey[]) => {
      if (patch.players !== undefined) setPlayers(patch.players);
      if (patch.settings !== undefined) setSettings(patch.settings);
      if (patch.currentDraw !== undefined) setCurrentDraw(patch.currentDraw);
      if (patch.history !== undefined) setHistory(patch.history);
      persist(patch, entities);
    },
    [persist],
  );

  const addPlayer = useCallback(
    (input: PlayerInput): string | null => {
      const name = normalizeName(input.name);
      if (!name) return "Informe o nome do jogador.";
      if (limits.maxPlayers !== null && players.length >= limits.maxPlayers) {
        return `O plano Grátis permite até ${limits.maxPlayers} jogadores.`;
      }
      if (isDuplicateName(players, name)) {
        return `Nome duplicado no Cadastro: ${name}.`;
      }
      const player: Player = {
        id: crypto.randomUUID(),
        name,
        position: input.position,
        stars: clampStars(input.stars, effectiveSettings.starScale),
        confirmed: input.confirmed,
        photoPath: input.photoPath ?? null,
        photoConsent: input.photoConsent ?? false,
      };
      commit({ players: sortPlayers([...players, player]) }, ["players"]);
      return null;
    },
    [players, limits.maxPlayers, effectiveSettings.starScale, commit],
  );

  const updatePlayer = useCallback(
    (id: string, input: PlayerInput): string | null => {
      const name = normalizeName(input.name);
      if (!name) return "Informe o nome do jogador.";
      if (isDuplicateName(players, name, id)) {
        return `Nome duplicado no Cadastro: ${name}.`;
      }
      commit(
        {
          players: sortPlayers(
            players.map((player) => {
              if (player.id !== id) return player;
              // Notas acima da escala do plano atual permanecem como estão.
              const stars =
                player.stars > effectiveSettings.starScale
                  ? Math.min(input.stars, player.stars)
                  : clampStars(input.stars, effectiveSettings.starScale);
              return {
                ...player,
                name,
                position: input.position,
                stars,
                confirmed: input.confirmed,
                photoPath: input.photoPath ?? null,
                photoConsent: input.photoConsent ?? false,
              };
            }),
          ),
        },
        ["players"],
      );
      return null;
    },
    [players, effectiveSettings.starScale, commit],
  );

  const deletePlayer = useCallback(
    (id: string) => {
      const removed = players.find((player) => player.id === id);
      if (removed?.photoPath) void deletePlayerPhoto(removed.photoPath);
      markTombstone(scopeRef.current, "players", id);
      commit(
        { players: players.filter((player) => player.id !== id) },
        ["players"],
      );
    },
    [players, commit],
  );

  const toggleConfirmed = useCallback(
    (id: string) => {
      commit(
        {
          players: players.map((player) =>
            player.id === id
              ? { ...player, confirmed: !player.confirmed }
              : player,
          ),
        },
        ["players"],
      );
    },
    [players, commit],
  );

  const updateList = useCallback((): {
    success: boolean;
    messages: string[];
  } => {
    const { errors, players: normalized } = validateAndNormalizeRoster(
      players,
      MAX_STARS_ABSOLUTE,
    );
    if (errors.length > 0) {
      return { success: false, messages: errors };
    }
    commit({ players: normalized }, ["players"]);
    const meta =
      effectiveSettings.numberOfTeams * effectiveSettings.playersPerTeam;
    const confirmed = normalized.filter((player) => player.confirmed).length;
    const messages: string[] = ["Lista atualizada e ordenada com sucesso."];
    messages.push(
      confirmed === meta
        ? `${confirmed} confirmados. Elenco pronto para o sorteio.`
        : `${confirmed} confirmados para uma meta de ${meta}.`,
    );
    return { success: true, messages };
  }, [players, effectiveSettings, commit]);

  const saveSettingsCb = useCallback(
    (next: Settings) => {
      const clamped = applyPlanLimits(next, limits);
      const preserved = limits.allowGroupLogo
        ? clamped
        : { ...clamped, groupLogo: settings.groupLogo };
      commit({ settings: preserved }, ["settings"]);
    },
    [commit, limits, settings.groupLogo],
  );

  const registerTrialDraw = useCallback(async () => {
    if (!userId || premiumSource !== "trial") return;
    const now = Date.now();
    if (now - trialDrawRef.current < 2000) return;
    trialDrawRef.current = now;

    const { error } = await supabase.rpc("register_trial_draw");
    if (error) {
      if (navigator.onLine) toast.error(NETWORK_ERROR_MESSAGE);
      return;
    }
    await refreshProfile();
  }, [userId, premiumSource, refreshProfile]);

  const runDraw = useCallback((): DrawResult => {
    // Sorteio bloqueado enquanto o usuário não definiu times e jogadores.
    if (!settings.configured) {
      return { valid: false, teams: [], repetitionScore: 0, attempts: 0 };
    }

    if (limits.maxDrawDaysPerMonth !== null && limits.maxDrawsPerDay !== null) {
      const allowance = checkDrawAllowance(
        readDrawUsage(),
        localDayKey(),
        limits.maxDrawDaysPerMonth,
        limits.maxDrawsPerDay,
      );
      if (!allowance.allowed) {
        setPremiumNotice(
          allowance.reason === "dayLimit" ? "drawsPerDay" : "drawDays",
        );
        return { valid: false, teams: [], repetitionScore: 0, attempts: 0 };
      }
    }

    const confirmed = players.filter((player) => player.confirmed);
    const windowSize = Math.max(0, Math.round(effectiveSettings.historyWindow));
    const lastDraws = windowSize === 0 ? [] : history.slice(-windowSize);
    const result = performDraw(confirmed, effectiveSettings, lastDraws);

    if (result.valid) {
      commit(
        {
          currentDraw: {
            id: crypto.randomUUID(),
            babaNumber: null,
            date: null,
            teams: result.teams,
            repetitionScore: result.repetitionScore,
            attempts: result.attempts,
            matches: [],
          },
        },
        ["currentDraw"],
      );

      if (limits.maxDrawDaysPerMonth !== null) {
        recordDrawUsage(readDrawUsage(), localDayKey());
      }
      if (premiumSource === "trial") {
        void registerTrialDraw();
      }
    }

    return result;
  }, [
    players,
    history,
    effectiveSettings,
    limits,
    premiumSource,
    settings.configured,
    commit,
    registerTrialDraw,
  ]);

  const saveBaba = useCallback((): Draw | null => {
    if (!currentDraw || currentDraw.teams.length === 0) return null;

    const nextNumber =
      history.reduce((max, draw) => Math.max(max, draw.babaNumber), 0) + 1;
    const now = new Date();
    const saved: Draw = {
      id: currentDraw.id,
      babaNumber: nextNumber,
      date: formatDateBR(now),
      historyWindow: effectiveSettings.historyWindow,
      teams: currentDraw.teams,
      repetitionScore: currentDraw.repetitionScore,
      attempts: currentDraw.attempts,
      createdAt: now.toISOString(),
      matches: currentDraw.matches ?? [],
    };

    commit(
      {
        history: [...history, saved],
        currentDraw: {
          ...currentDraw,
          id: saved.id,
          babaNumber: saved.babaNumber,
          date: saved.date,
        },
      },
      ["history", "currentDraw"],
    );
    return saved;
  }, [currentDraw, history, effectiveSettings.historyWindow, commit]);

  const dayMatches = useMemo(() => currentDraw?.matches ?? [], [currentDraw]);

  const saveDayMatches = useCallback(
    (matches: DayMatch[]) => {
      if (!currentDraw) return;
      const nextDraw: CurrentDraw = { ...currentDraw, matches };
      const saved = currentDraw.babaNumber !== null;
      const nextHistory = saved
        ? history.map((draw) =>
            draw.id === currentDraw.id ? { ...draw, matches } : draw,
          )
        : history;

      commit(
        { currentDraw: nextDraw, history: nextHistory },
        saved ? ["currentDraw", "history"] : ["currentDraw"],
      );
    },
    [currentDraw, history, commit],
  );

  const removeBaba = useCallback(
    (id: string) => {
      markTombstone(scopeRef.current, "matches", id);
      commit(
        { history: history.filter((draw) => draw.id !== id) },
        ["history"],
      );
    },
    [history, commit],
  );

  /** Volta o espaço em uso ao padrão: sem jogadores, sem histórico, configurações padrão. */
  const resetAll = useCallback(() => {
    players.forEach((player) => {
      markTombstone(scopeRef.current, "players", player.id);
      if (player.photoPath) void deletePlayerPhoto(player.photoPath);
    });
    history.forEach((draw) =>
      markTombstone(scopeRef.current, "matches", draw.id),
    );
    commit({ ...EMPTY_SNAPSHOT }, ALL_ENTITIES);
  }, [players, history, commit]);

  const clearAll = useCallback(() => {
    players.forEach((player) => {
      markTombstone(scopeRef.current, "players", player.id);
      if (player.photoPath) void deletePlayerPhoto(player.photoPath);
    });
    history.forEach((draw) =>
      markTombstone(scopeRef.current, "matches", draw.id),
    );
    commit({ ...EMPTY_SNAPSHOT }, ALL_ENTITIES);
  }, [players, history, commit]);

  /* ---------------------------------------------------------------- */
  /* Entrada na conta (sempre com sessão válida)                       */
  /* ---------------------------------------------------------------- */

  /**
   * Leva para a conta os dados que ficaram no aparelho sem login.
   * Só acontece uma vez por aparelho: o espaço antigo é esvaziado para os
   * dados não caírem em outra conta depois.
   */
  const takeDeviceData = useCallback(
    (uid: string, scope: string): AppDataSnapshot | null => {
      const owner = readDeviceMigration();
      if (owner && owner !== uid) return null;

      const device = readSnapshot(DEVICE_SCOPE);
      if (!hasAccountContent(device)) return null;

      writeSnapshot(scope, device, Date.now());
      markDeviceMigration(uid);
      clearScope(DEVICE_SCOPE);
      return device;
    },
    [],
  );

  /**
   * A conta já tem dados na nuvem: nada é misturado, mas os dados antigos do
   * aparelho ficam marcados como desta conta para não caírem em outra.
   */
  const claimDeviceData = useCallback((uid: string) => {
    if (readDeviceMigration()) return;
    if (!hasAccountContent(readSnapshot(DEVICE_SCOPE))) return;
    markDeviceMigration(uid);
  }, []);

  const enterCloudAccount = useCallback(
    async (uid: string, scope: string) => {
      setSyncStatus("syncing");
      const cloud = await fetchCloudSnapshot(uid);

      if (!cloud) {
        // Sem rede: mostra o espelho local da conta. A migração do aparelho
        // acontece quando a nuvem responder (nunca grava às cegas).
        setSyncStatus(navigator.onLine ? "error" : "pending");
        if (navigator.onLine) showNetworkToast();
        applySnapshot(readSnapshot(scope));
        setDataReady(true);
        return;
      }

      // A conta já tem dados: usa SOMENTE a nuvem (nunca junta com o aparelho).
      if (!cloud.empty) {
        applySnapshot(cloud.snapshot);
        writeSnapshot(scope, cloud.snapshot, 0);
        setLocalUpdatedAt(scope, cloud.updatedAt);
        const at = Date.now();
        setLastSync(at);
        setLastSyncAtState(at);
        setSyncStatus("idle");
        setDataReady(true);
        claimDeviceData(uid);
        return;
      }

      // Conta sem dados na nuvem: usa a cópia local da conta ou os dados do
      // aparelho e envia tudo para a nuvem.
      const local = readSnapshot(scope);
      const fromDevice = !hasAccountContent(local);
      const source = fromDevice ? takeDeviceData(uid, scope) : local;

      if (!source) {
        applySnapshot(EMPTY_SNAPSHOT);
        writeSnapshot(scope, { ...EMPTY_SNAPSHOT }, 0);
        setSyncStatus("idle");
        setDataReady(true);
        return;
      }

      applySnapshot(source);
      setDataReady(true);
      setSyncStatus("syncing");
      const ok = await pushEntities(
        scope,
        uid,
        source,
        ALL_ENTITIES,
        Date.now(),
      );
      setSyncStatus(ok ? "idle" : "pending");
      if (!ok) {
        markQueued(scope, ALL_ENTITIES);
      } else {
        const at = Date.now();
        setLastSync(at);
        setLastSyncAtState(at);
        if (fromDevice) {
          toast.success("Levamos os dados deste aparelho para a sua conta.");
        }
      }
    },
    [applySnapshot, showNetworkToast, takeDeviceData, claimDeviceData],
  );

  /** Carrega o espaço da conta em uso. Sem sessão, nada é carregado. */
  useEffect(() => {
    if (authLoading || profileLoading) return;

    if (!userId) {
      scopeRef.current = "";
      modeRef.current = "";
      applySnapshot(EMPTY_SNAPSHOT);
      setDataReady(false);
      setSyncStatus("idle");
      setLiveSyncAt(null);
      return;
    }

    const scope = accountScope(userId);
    const mode: "cloud" | "local" = isCloud ? "cloud" : "local";
    if (scope === scopeRef.current && mode === modeRef.current) return;

    scopeRef.current = scope;
    modeRef.current = mode;
    setLiveSyncAt(null);
    setDataReady(false);

    if (mode === "cloud") {
      void enterCloudAccount(userId, scope);
      return;
    }

    // Plano Grátis: a conta guarda os dados neste aparelho.
    const account = readSnapshot(scope);
    if (hasAccountContent(account)) {
      applySnapshot(account);
    } else {
      const migrated = takeDeviceData(userId, scope);
      applySnapshot(migrated ?? account);
    }
    setSyncStatus("idle");
    setDataReady(true);
  }, [
    authLoading,
    profileLoading,
    userId,
    isCloud,
    applySnapshot,
    enterCloudAccount,
    takeDeviceData,
  ]);

  /** Busca a nuvem e aplica o que estiver mais novo (foco, realtime, 30s). */
  const pullCloud = useCallback(async () => {
    const scope = scopeRef.current;
    if (!scope || !userId || !isCloud || scope === DEVICE_SCOPE) return;

    const cloud = await fetchCloudSnapshot(userId);
    if (!cloud) return;

    // Nuvem ainda vazia: leva o espelho local (ou o aparelho) para a conta.
    if (cloud.empty) {
      const local = readSnapshot(scope);
      const fromDevice = !hasAccountContent(local);
      const source = fromDevice ? takeDeviceData(userId, scope) : local;
      if (!source) return;

      applySnapshot(source);
      setSyncStatus("syncing");
      const ok = await pushEntities(
        scope,
        userId,
        source,
        ALL_ENTITIES,
        Date.now(),
      );
      if (ok) {
        setSyncStatus("idle");
        setLastSyncAtState(getLastSync());
        if (fromDevice) {
          toast.success("Levamos os dados deste aparelho para a sua conta.");
        }
      } else {
        markQueued(scope, ALL_ENTITIES);
        setSyncStatus(navigator.onLine ? "error" : "pending");
      }
      return;
    }

    const local = readSnapshot(scope);
    const localUpdatedAt = getLocalUpdatedAt(scope);
    const remoteChanged =
      cloud.updatedAt.players > localUpdatedAt.players ||
      cloud.updatedAt.settings > localUpdatedAt.settings ||
      cloud.updatedAt.currentDraw > localUpdatedAt.currentDraw ||
      cloud.updatedAt.history > localUpdatedAt.history;

    const merged = chooseNewerSnapshots(local, localUpdatedAt, cloud);

    const signature = JSON.stringify(merged.snapshot);
    if (signature !== pullSignatureRef.current) {
      pullSignatureRef.current = signature;
      applySnapshot(merged.snapshot);
      writeSnapshot(scope, merged.snapshot, 0);
      setLocalUpdatedAt(scope, {
        players: Math.max(localUpdatedAt.players, cloud.updatedAt.players),
        settings: Math.max(localUpdatedAt.settings, cloud.updatedAt.settings),
        currentDraw: Math.max(
          localUpdatedAt.currentDraw,
          cloud.updatedAt.currentDraw,
        ),
        history: Math.max(localUpdatedAt.history, cloud.updatedAt.history),
      });
    }

    if (remoteChanged) {
      const at = Date.now();
      setLastSync(at);
      setLastSyncAtState(at);
      setLiveSyncAt(at);
    }

    if (merged.push.length > 0) {
      const ok = await pushEntities(
        scope,
        userId,
        merged.snapshot,
        merged.push,
        Date.now(),
      );
      if (!ok) markQueued(scope, merged.push);
    }
  }, [userId, isCloud, applySnapshot, takeDeviceData]);

  useEffect(() => {
    if (!isCloud || !userId) return;

    const onVisible = () => {
      if (document.visibilityState === "visible") void pullCloud();
    };
    document.addEventListener("visibilitychange", onVisible);
    void pullCloud();

    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isCloud, userId, pullCloud]);

  // Garantia: enquanto o app estiver aberto e visível, busca a cada 30 segundos.
  useEffect(() => {
    if (!isCloud || !userId || !online) return;

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void pullCloud();
    }, 30000);

    return () => clearInterval(interval);
  }, [isCloud, userId, online, pullCloud]);

  // Tempo real das próprias linhas; reassina ao voltar a internet ou trocar de conta.
  useEffect(() => {
    if (!isCloud || !userId || !online) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void pullCloud();
      }, 400);
    };

    const channel = supabase
      .channel(`timejusto-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `user_id=eq.${userId}`,
        },
        schedule,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_settings",
          filter: `user_id=eq.${userId}`,
        },
        schedule,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "matches",
          filter: `user_id=eq.${userId}`,
        },
        schedule,
      )
      .subscribe((status) => {
        // Ao confirmar a assinatura, busca a nuvem uma vez.
        if (status === "SUBSCRIBED") schedule();
      });

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [isCloud, userId, online, pullCloud]);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope || !online || !isCloud || !userId || scope === DEVICE_SCOPE) return;
    const queued = getQueue(scope);
    if (queued.length === 0) return;

    setSyncStatus("syncing");
    void pushEntities(
      scope,
      userId,
      readSnapshot(scope),
      [...queued],
      Date.now(),
    ).then((ok) => {
      if (ok) {
        setSyncStatus("idle");
        setLastSyncAtState(getLastSync());
        toast.success("Alterações sincronizadas.");
      } else {
        setSyncStatus("error");
        showNetworkToast();
      }
    });
  }, [online, isCloud, userId, showNetworkToast]);

  const refreshAccount = useCallback(async () => {
    await refreshProfile();
  }, [refreshProfile]);

  const value = useMemo<AppContextValue>(
    () => ({
      players,
      settings,
      effectiveSettings,
      limits,
      isPremium,
      premiumSource,
      trialLeft,
      currentDraw,
      history,
      dayMatches,
      saveDayMatches,
      labels,
      addPlayer,
      updatePlayer,
      deletePlayer,
      toggleConfirmed,
      updateList,
      saveSettings: saveSettingsCb,
      runDraw,
      saveBaba,
      removeBaba,
      resetAll,
      clearAll,
      cloudMode: isCloud,
      syncStatus,
      lastSyncAt,
      liveSyncAt,
      online,
      dataReady,
      refreshAccount,
      premiumNotice,
      showPremiumNotice,
      dismissPremiumNotice,
    }),
    [
      players,
      settings,
      effectiveSettings,
      limits,
      isPremium,
      premiumSource,
      trialLeft,
      currentDraw,
      history,
      dayMatches,
      saveDayMatches,
      labels,
      addPlayer,
      updatePlayer,
      deletePlayer,
      toggleConfirmed,
      updateList,
      saveSettingsCb,
      runDraw,
      saveBaba,
      removeBaba,
      resetAll,
      clearAll,
      isCloud,
      syncStatus,
      lastSyncAt,
      liveSyncAt,
      online,
      dataReady,
      refreshAccount,
      premiumNotice,
      showPremiumNotice,
      dismissPremiumNotice,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp deve ser usado dentro de <AppProvider>.");
  }
  return ctx;
}
