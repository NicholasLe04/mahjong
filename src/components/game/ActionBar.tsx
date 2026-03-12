"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useGameStore } from "@/store/game-store";
import { useGameActions } from "@/hooks/useGameActions";
import { GameAction } from "@/lib/mahjong/types";
import { canChi, canConcealedKong, canPromoteKong } from "@/lib/mahjong/validator";
import { tileDisplayName, tilesMatch } from "@/lib/mahjong/tiles";

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  chi: { label: "Chi (吃)", color: "bg-sky-600 hover:bg-sky-500 shadow-md" },
  pong: { label: "Pong (碰)", color: "bg-amber-600 hover:bg-amber-500 shadow-md" },
  kong: { label: "Kong (槓)", color: "bg-emerald-700 hover:bg-emerald-600 shadow-md" },
  win: { label: "Win! (糊)", color: "bg-rose-600 hover:bg-rose-500 shadow-md" },
  pass: { label: "Pass", color: "bg-white hover:bg-card-hover border border-border shadow-sm" },
};

interface ActionBarProps {
  canOnlyPass?: boolean;
}

export function ActionBar({ canOnlyPass = false }: ActionBarProps) {
  const { availableActions, publicState, hand, seat } = useGameStore();
  const { chi, pong, kong, concealedKong, win, pass, isSubmitting, pendingAction } =
    useGameActions();
  const myPublicPlayer =
    seat === null
      ? null
      : publicState?.players.find((player) => player.seat === seat) ?? null;

  const chiCombos =
    availableActions.includes("chi") &&
    publicState?.lastDiscard &&
    seat !== null
      ? canChi(
          hand,
          publicState.lastDiscard.tile,
          seat,
          publicState.lastDiscard.seat
        )
      : [];

  const concealedKongTiles = [
    ...canConcealedKong(hand).map((kind) =>
      hand.find((tile) => tilesMatch(tile.kind, kind))
    ),
    ...canPromoteKong(hand, myPublicPlayer?.melds ?? []),
  ].filter((tile): tile is NonNullable<typeof tile> => Boolean(tile));

  const handleAction = async (action: GameAction["type"]) => {
    switch (action) {
      case "pong":
        await pong();
        break;
      case "kong":
        await kong();
        break;
      case "chi":
        if (chiCombos[0]) {
          await chi(chiCombos[0]);
        }
        break;
      case "win":
        await win();
        break;
      case "pass":
        await pass();
        break;
    }
  };

  if (publicState?.phase === "finished") return null;

  const visibleActions = availableActions.filter((a) => {
    if (a === "draw" || a === "discard" || a === "concealed_kong") return false;
    if (a === "chi") return false;
    if (a === "pass" && canOnlyPass) return false; // auto-passed, no prompt
    return true;
  });

  const hasClaimChoices =
    visibleActions.length > 0 ||
    chiCombos.length > 0 ||
    (availableActions.includes("concealed_kong") && concealedKongTiles.length > 0);

  return (
    <div className="flex min-h-12 w-full flex-wrap items-center justify-center gap-2.5">
      <AnimatePresence mode="popLayout" initial={false}>
        {visibleActions.map((action) => {
          const config = ACTION_LABELS[action];
          if (!config) return null;

          const isPass = action === "pass";

          return (
            <motion.button
              layout
              key={action}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => void handleAction(action)}
              disabled={isSubmitting}
              className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                isPass ? `${config.color} text-foreground` : `${config.color} text-white`
              }`}
            >
              {pendingAction === action ? `${config.label}...` : config.label}
            </motion.button>
          );
        })}
      </AnimatePresence>

      {chiCombos.map((combo, index) => (
        <motion.button
          layout
          key={`chi-${combo.map((tile) => tile.id).join("-")}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => void chi(combo)}
          disabled={isSubmitting}
          className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Chi {index + 1}: {combo.map((tile) => tileDisplayName(tile.kind)).join(" ")}
        </motion.button>
      ))}

      {availableActions.includes("concealed_kong") &&
        concealedKongTiles.map((tile) => (
          <motion.button
            layout
            key={`concealed-kong-${tile.id}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => void concealedKong(tile)}
            disabled={isSubmitting}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pendingAction === "concealed_kong"
              ? `Kong ${tileDisplayName(tile.kind)}...`
              : `Kong ${tileDisplayName(tile.kind)}`}
          </motion.button>
        ))}

      {!hasClaimChoices && availableActions.includes("discard") && (
        <div className="rounded-lg border border-border-subtle bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground">
          Tap a tile to discard
        </div>
      )}
    </div>
  );
}
