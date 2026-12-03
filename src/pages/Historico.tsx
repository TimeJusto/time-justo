import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Calendar, ChevronDown, Trash2 } from "lucide-react";
import type { Draw } from "@/types";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";
import { sortTeamsByNumber, teamCardKey } from "@/lib/normalize";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TeamCard } from "@/components/team-card";
import { DaySummary } from "@/components/day-summary";
import { ConfirmDialog } from "@/components/confirm-dialog";

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-xl font-bold text-foreground">{value}</div>
      <div className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

export default function Historico() {
  const {
    history,
    effectiveSettings,
    labels,
    limits,
    isPremium,
    showPremiumNotice,
    removeBaba,
  } = useApp();
  const [numberFilter, setNumberFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Draw | null>(null);

  const lastDraw = history[history.length - 1];

  // No plano Grátis só as últimas partidas aparecem (as demais ficam guardadas).
  const visibleHistory = useMemo(
    () =>
      limits.visibleHistory === null
        ? history
        : history.slice(-limits.visibleHistory),
    [history, limits.visibleHistory],
  );
  const hiddenCount = history.length - visibleHistory.length;

  const filtered = useMemo(() => {
    const filteredHistory = visibleHistory.filter((d) => {
      if (numberFilter.trim() && String(d.babaNumber) !== numberFilter.trim()) {
        return false;
      }
      if (dateFilter.trim() && d.date !== dateFilter.trim()) {
        return false;
      }
      return true;
    });
    return [...filteredHistory].reverse(); // mais recente primeiro
  }, [visibleHistory, numberFilter, dateFilter]);

  const handleDelete = () => {
    if (!deleting) return;
    removeBaba(deleting.id);
    if (expandedId === deleting.id) setExpandedId(null);
    toast.success(labels.deletedToast(deleting.babaNumber));
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Histórico</h2>
        <p className="text-sm text-muted-foreground">{labels.historySubtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={labels.savedCountLabel} value={history.length} />
        <StatCard label={labels.lastDateLabel} value={lastDraw?.date ?? "—"} />
        <StatCard
          label="Janela usada"
          value={labels.windowCount(
            lastDraw
              ? lastDraw.historyWindow
              : effectiveSettings.historyWindow,
          )}
        />
      </div>

      {hiddenCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 text-sm">
          <span className="text-muted-foreground">
            No plano Grátis você vê as {limits.visibleHistory} últimas partidas.{" "}
            {hiddenCount === 1
              ? "1 partida continua guardada"
              : `${hiddenCount} partidas continuam guardadas`}
            .
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => showPremiumNotice("history")}
          >
            Ver Premium
          </Button>
        </div>
      ) : null}

      {history.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
          {labels.emptyHistory}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Filtrar por data (dd/mm/aaaa)"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>
            <Input
              type="number"
              min={1}
              placeholder={labels.numberFilterPlaceholder}
              value={numberFilter}
              onChange={(e) => setNumberFilter(e.target.value)}
            />
          </div>

          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
                {labels.emptyFiltered}
              </div>
            ) : (
              filtered.map((draw) => {
                const open = expandedId === draw.id;
                return (
                  <div key={draw.id} className="overflow-hidden rounded-xl border bg-card">
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                      onClick={() => setExpandedId(open ? null : draw.id)}
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                        {draw.babaNumber}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-foreground">
                          {labels.itemTitle(draw.babaNumber)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {draw.date} · {draw.teams.length} times ·{" "}
                          {draw.repetitionScore} ponto(s) de repetição ·{" "}
                          {draw.attempts} tentativas
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                          open && "rotate-180",
                        )}
                      />
                    </button>

                    {open ? (
                      <div className="border-t border-border p-4">
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                          {sortTeamsByNumber(draw.teams).map((team) => (
                            <TeamCard
                              key={teamCardKey(team)}
                              team={team}
                              compact
                            />
                          ))}
                        </div>
                        {isPremium && (draw.matches?.length ?? 0) > 0 ? (
                          <div className="mt-4 space-y-2">
                            <h4 className="text-sm font-bold uppercase tracking-wide text-foreground">
                              Partidas, classificação e artilharia
                            </h4>
                            <DaySummary
                              teams={draw.teams}
                              matches={draw.matches ?? []}
                            />
                          </div>
                        ) : null}
                        <div className="mt-3 flex justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(draw)}
                          >
                            <Trash2 className="h-4 w-4" />
                            {labels.deleteButton}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={labels.deleteConfirmTitle}
        description={
          deleting
            ? labels.deleteConfirmDescription(deleting.babaNumber, deleting.date)
            : undefined
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
