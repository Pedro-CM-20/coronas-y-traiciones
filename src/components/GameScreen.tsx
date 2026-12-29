import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getNeighbors } from '../engine/board';
import {
  attackVolley,
  bankTrade,
  canAfford,
  CASTLE_COST,
  endTurn,
  getBiggestArmyOwner,
  getPlayerVP,
  getTotalTroops,
  moveRobber,
  moveTroops,
  RECRUIT_COST,
  recruitTroop,
  resolveFullBattle,
  rollDice,
  runBotTurn,
  upgradeCastle,
} from '../engine/game';
import type {
  BattleVolley,
  GameState,
  HexId,
  ProductionEvent,
  ResourceType,
} from '../engine/types';
import { getKingdomPalette, RESOURCE_LIST, RESOURCE_META } from '../theme/island';
import { BattleDrawer } from './BattleDrawer';
import { DieFace } from './IslandArt';
import { IslandBoard } from './IslandBoard';
import type { PlayerSlotConfig } from './LobbyScreen';

export interface GameScreenProps {
  state: GameState;
  slots: PlayerSlotConfig[];
  onStateChange: (next: GameState) => void;
  onOpenRules: () => void;
  onBackToMenu: () => void;
  onNewGame: () => void;
}

export function GameScreen({
  state,
  slots,
  onStateChange,
  onOpenRules,
  onBackToMenu,
  onNewGame,
}: GameScreenProps) {
  const [selectedHex, setSelectedHex] = useState<HexId | null>(null);
  const [produced, setProduced] = useState<ProductionEvent[]>([]);
  const [productionSeq, setProductionSeq] = useState(0);
  const [rollingDice, setRollingDice] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradeGive, setTradeGive] = useState<ResourceType>('wood');

  // Battle drawer state
  const [battleFrom, setBattleFrom] = useState<HexId | null>(null);
  const [battleTo, setBattleTo] = useState<HexId | null>(null);
  const [battleVolley, setBattleVolley] = useState<BattleVolley | null>(null);
  const [battleRolling, setBattleRolling] = useState(false);
  const [battleConquered, setBattleConquered] = useState(false);

  // Pending bot playback state (allows instant skip)
  const botPendingRef = useRef<GameState | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const diceTimerRef = useRef<number | null>(null);

  const activePlayer = useMemo(
    () => state.players.find((p) => p.seat === state.currentSeat) ?? state.players[0],
    [state.players, state.currentSeat],
  );
  const activeSlot = useMemo(
    () => slots.find((s) => s.seat === state.currentSeat),
    [slots, state.currentSeat],
  );
  const isBotTurn = state.status === 'active' && !!activeSlot?.isBot;
  const activePalette = getKingdomPalette(activePlayer.seat);
  const biggestArmyOwner = useMemo(() => getBiggestArmyOwner(state), [state]);

  const showToast = useCallback((message: string, durationMs = 2400) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (diceTimerRef.current) window.clearTimeout(diceTimerRef.current);
    };
  }, []);

  // Reset UI selection when turn changes
  useEffect(() => {
    setSelectedHex(null);
    setTradeOpen(false);
    setBattleFrom(null);
    setBattleTo(null);
    setBattleVolley(null);
    setBattleConquered(false);
  }, [state.currentSeat, state.turnNumber]);

  // Auto-play bot turn with ~700ms step feedback and instant skip
  useEffect(() => {
    if (!isBotTurn) return;
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);

    const { nextState, log } = runBotTurn(state);
    botPendingRef.current = nextState;

    const rollEv = log.find((e) => e.kind === 'roll');
    const conquerEv = log.find((e) => e.kind === 'attack' && e.battle?.conquered);
    const moveEv = log.find((e) => e.kind === 'move');
    const upgradeEv = log.find((e) => e.kind === 'upgrade');

    const summaryParts: string[] = [];
    if (rollEv?.dice) summaryParts.push(`🎲 ${rollEv.dice[0]}+${rollEv.dice[1]}`);
    if (conquerEv) summaryParts.push('⚔️ ¡Conquistó!');
    else if (moveEv) summaryParts.push('🏴 Se expandió');
    if (upgradeEv) summaryParts.push('🏰 Castillo');

    const message =
      summaryParts.length > 0
        ? `🤖 ${activePlayer.name}: ${summaryParts.join(' · ')}`
        : `🤖 ${activePlayer.name} terminó su turno`;

    setToast(message);

    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const pending = botPendingRef.current;
      botPendingRef.current = null;
      if (pending) {
        onStateChange(pending);
      }
    }, 750);

    return () => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [isBotTurn, state, activePlayer.name, onStateChange]);

  const handleSkipBot = () => {
    if (botTimerRef.current) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    const pending = botPendingRef.current;
    botPendingRef.current = null;
    if (pending) {
      onStateChange(pending);
    }
  };

  const handleRollDice = () => {
    if (isBotTurn || state.status !== 'active' || state.phase !== 'roll' || rollingDice) return;
    setRollingDice(true);
    const result = rollDice(state);
    diceTimerRef.current = window.setTimeout(() => {
      setRollingDice(false);
      onStateChange(result.nextState);
      if (result.sum === 7) {
        showToast('😈 ¡Salió 7! Mueve al Ladrón a otra casilla');
      } else if (result.produced.length > 0) {
        setProduced(result.produced);
        setProductionSeq((s) => s + 1);
        window.setTimeout(() => setProduced([]), 1500);
        showToast(`🎲 Salió ${result.sum} · ¡Recursos recogidos!`);
      } else {
        showToast(`🎲 Salió ${result.sum} · Nadie produjo`);
      }
    }, 280);
  };

  const handleHexClick = (hexId: HexId) => {
    if (isBotTurn || state.status !== 'active') return;
    const cell = state.hexes[hexId];
    if (!cell) return;

    if (state.phase === 'robber') {
      if (hexId === state.robberHex) {
        showToast('Elige una casilla distinta para el Ladrón');
        return;
      }
      const res = moveRobber(state, hexId);
      onStateChange(res.nextState);
      if (res.stolenResource) {
        const meta = RESOURCE_META[res.stolenResource];
        showToast(`🦹 ¡Robaste 1 ${meta.emoji} ${meta.label}!`);
      } else {
        showToast('🦹 Ladrón colocado. ¡Tu turno!');
      }
      return;
    }

    if (state.phase !== 'action') return;

    // If clicking an adjacent hex from a selected owned hex with 2+ troops
    if (selectedHex && selectedHex !== hexId) {
      const origin = state.hexes[selectedHex];
      if (
        origin &&
        origin.ownerId === activePlayer.id &&
        origin.troops >= 2 &&
        getNeighbors(selectedHex).includes(hexId)
      ) {
        if (!cell.ownerId) {
          const next = moveTroops(state, selectedHex, hexId, 1);
          onStateChange(next);
          setSelectedHex(hexId);
          showToast('🏴 ¡Territorio neutral conquistado!');
          return;
        }
        if (cell.ownerId === activePlayer.id) {
          const next = moveTroops(state, selectedHex, hexId, 1);
          onStateChange(next);
          showToast('➕ Moviste 1 tropa de refuerzo');
          return;
        }
        // Enemy hex -> open Risk Battle Drawer
        setBattleFrom(selectedHex);
        setBattleTo(hexId);
        setBattleVolley(null);
        setBattleConquered(false);
        return;
      }
    }

    if (cell.ownerId === activePlayer.id) {
      setSelectedHex((prev) => (prev === hexId ? null : hexId));
    } else {
      showToast('Selecciona una casilla de tu reino');
    }
  };

  const handleRecruit = () => {
    if (!selectedHex || isBotTurn || state.phase !== 'action') return;
    if (!canAfford(activePlayer.resources, RECRUIT_COST)) return;
    const next = recruitTroop(state, selectedHex);
    onStateChange(next);
    showToast('⚔️ +1 tropa reclutada');
  };

  const handleUpgradeCastle = () => {
    if (!selectedHex || isBotTurn || state.phase !== 'action') return;
    const cell = state.hexes[selectedHex];
    if (!cell || cell.hasCastle || !canAfford(activePlayer.resources, CASTLE_COST)) return;
    const next = upgradeCastle(state, selectedHex);
    onStateChange(next);
    showToast('🏰 ¡Castillo construido! (+1 PV y +1 defensa)');
  };

  const handleOpenTrade = () => {
    const surplus = RESOURCE_LIST.find((rt) => activePlayer.resources[rt] >= 3);
    if (!surplus) {
      showToast('Necesitas 3 iguales para cambiar en el Banco');
      return;
    }
    setTradeGive(surplus);
    setTradeOpen((prev) => !prev);
  };

  const handleExecuteTrade = (receive: ResourceType) => {
    if (tradeGive === receive || activePlayer.resources[tradeGive] < 3) return;
    const next = bankTrade(state, tradeGive, receive);
    onStateChange(next);
    setTradeOpen(false);
    showToast(
      `⚖️ -3 ${RESOURCE_META[tradeGive].emoji} → +1 ${RESOURCE_META[receive].emoji}`,
    );
  };

  const handleBattleRollOnce = () => {
    if (!battleFrom || !battleTo || battleRolling || battleConquered) return;
    setBattleRolling(true);
    const res = attackVolley(state, battleFrom, battleTo);
    window.setTimeout(() => {
      setBattleRolling(false);
      setBattleVolley(res.battle);
      setBattleConquered(res.battle.conquered);
      onStateChange(res.nextState);
      if (res.battle.conquered) {
        setSelectedHex(battleTo);
      }
    }, 180);
  };

  const handleBattleResolveAll = () => {
    if (!battleFrom || !battleTo || battleRolling || battleConquered) return;
    const res = resolveFullBattle(state, battleFrom, battleTo);
    const last = res.volleys[res.volleys.length - 1] ?? null;
    setBattleVolley(last);
    setBattleConquered(!!last?.conquered);
    onStateChange(res.nextState);
    if (last?.conquered) {
      setSelectedHex(battleTo);
    }
  };

  const handleCloseBattle = () => {
    setBattleFrom(null);
    setBattleTo(null);
    setBattleVolley(null);
    setBattleConquered(false);
  };

  const handleEndTurn = () => {
    if (isBotTurn || state.status !== 'active' || state.phase !== 'action') return;
    onStateChange(endTurn(state));
  };

  const selectedCell = selectedHex ? state.hexes[selectedHex] : null;
  const canRecruitHere =
    state.phase === 'action' &&
    !isBotTurn &&
    !!selectedCell &&
    selectedCell.ownerId === activePlayer.id &&
    canAfford(activePlayer.resources, RECRUIT_COST);
  const canCastleHere =
    state.phase === 'action' &&
    !isBotTurn &&
    !!selectedCell &&
    selectedCell.ownerId === activePlayer.id &&
    !selectedCell.hasCastle &&
    canAfford(activePlayer.resources, CASTLE_COST);
  const hasBankSurplus =
    !isBotTurn &&
    state.phase === 'action' &&
    RESOURCE_LIST.some((rt) => activePlayer.resources[rt] >= 3);

  const guidanceText = isBotTurn
    ? `Turno de ${activePlayer.name} (Bot)…`
    : state.phase === 'roll'
      ? `Turno de ${activePlayer.name}: ¡tira los 2 dados!`
      : state.phase === 'robber'
        ? 'Toca cualquier casilla iluminada para mover al Ladrón'
        : selectedCell
          ? 'Toca una casilla vecina para mover o atacar'
          : 'Toca una casilla tuya para reclutar, construir o atacar';

  const battleFromCell = battleFrom ? state.hexes[battleFrom] : null;
  const battleToCell = battleTo ? state.hexes[battleTo] : null;
  const battleDefender =
    battleToCell && battleToCell.ownerId
      ? state.players.find((p) => p.id === battleToCell.ownerId) ??
        (battleVolley
          ? state.players.find((p) => p.id === battleVolley.defenderId) ?? null
          : null)
      : battleVolley
        ? state.players.find((p) => p.id === battleVolley.defenderId) ?? null
        : null;

  const standings = useMemo(() => {
    return [...state.players]
      .map((p) => ({
        player: p,
        vp: getPlayerVP(state, p.id),
        troops: getTotalTroops(state, p.id),
      }))
      .sort((a, b) => b.vp.total - a.vp.total || b.troops - a.troops);
  }, [state]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      {/* Top bar */}
      <header className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold shadow-xs"
            style={{
              backgroundColor: activePalette.fill,
              borderColor: activePalette.ink,
              color: activePalette.ink,
            }}
          >
            <span>T{state.turnNumber}</span>
            <span>·</span>
            <span className="max-w-[92px] truncate">{activePlayer.name}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenRules}
            className="rounded-xl border-2 border-[#C8B296] border-b-[3px] bg-[#FFF4E2] px-2.5 py-1 text-xs font-extrabold text-[#5E4A36] active:translate-y-0.5"
          >
            📖 Reglas
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="rounded-xl border-2 border-[#C8B296] border-b-[3px] bg-[#F5E9D6] px-2.5 py-1 text-xs font-extrabold text-[#5E4A36] active:translate-y-0.5"
          >
            Menú
          </button>
        </div>
      </header>

      {/* 4 Kingdom scoreboard pills */}
      <section className="mb-2 grid grid-cols-4 gap-1.5" aria-label="Marcador">
        {state.players.map((p) => {
          const pal = getKingdomPalette(p.seat);
          const vp = getPlayerVP(state, p.id);
          const troops = getTotalTroops(state, p.id);
          const isActive = p.seat === state.currentSeat;
          const hasArmy = biggestArmyOwner === p.id;
          return (
            <div
              key={p.id}
              className={`rounded-xl border-2 px-1.5 py-1 text-center transition ${
                isActive ? 'scale-[1.03] shadow-[0_3px_0_rgba(74,59,76,0.22)]' : 'opacity-85'
              }`}
              style={{
                backgroundColor: isActive ? pal.fill : pal.badgeBg,
                borderColor: isActive ? pal.ink : pal.border,
                color: pal.ink,
              }}
            >
              <div className="flex items-center justify-center gap-0.5 truncate text-[10px] font-extrabold">
                {hasArmy && <span aria-label="Ejército más grande">🏆</span>}
                <span className="truncate">{p.name}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-center gap-1 text-[10px] font-extrabold">
                <span>⭐{vp.total}/{state.targetVp}</span>
                <span className="opacity-85">⚔{troops}</span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Live guidance banner */}
      <div
        className="mb-2 flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-1.5 text-xs font-extrabold"
        style={{
          backgroundColor: activePalette.badgeBg,
          borderColor: activePalette.border,
          color: activePalette.ink,
        }}
      >
        <span className="min-w-0 truncate">{toast ?? guidanceText}</span>
        {isBotTurn && (
          <button
            type="button"
            onClick={handleSkipBot}
            className="shrink-0 rounded-lg border border-current/35 bg-white/80 px-2 py-0.5 text-[10px] font-extrabold"
          >
            Saltar ⏭
          </button>
        )}
      </div>

      {/* Main pastel island board */}
      <IslandBoard
        state={state}
        selectedHex={selectedHex}
        onHexClick={handleHexClick}
        produced={produced}
        productionSeq={productionSeq}
        interactive={!isBotTurn && state.status === 'active'}
      />

      {/* Resource Tray + Bank 3:1 inline popover */}
      <section className="relative mt-2.5 rounded-2xl border-2 border-[#C8B296] bg-[#FFF8F0] p-2 shadow-[0_3px_0_#DFCFB8]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            {RESOURCE_LIST.map((rt) => {
              const meta = RESOURCE_META[rt];
              return (
                <div
                  key={rt}
                  className="inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold"
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: meta.ink,
                  }}
                >
                  <span>{meta.emoji}</span>
                  <span>{activePlayer.resources[rt]}</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!hasBankSurplus}
            onClick={handleOpenTrade}
            className="rounded-xl border-2 border-[#8F6519] border-b-[3px] bg-[#FFE49A] px-2.5 py-1 text-[11px] font-extrabold text-[#573B07] active:translate-y-0.5 disabled:border-[#D4C7B4] disabled:bg-[#F0E6D6] disabled:text-[#8E7F6D]"
          >
            ⚖️ Banco 3:1
          </button>
        </div>

        <AnimatePresence>
          {tradeOpen && hasBankSurplus && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-2 rounded-xl border-2 border-[#DFB65B] bg-[#FFF8E2] p-2"
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold text-[#6E541E]">
                <span>Cambia 3 iguales por 1:</span>
                <button type="button" onClick={() => setTradeOpen(false)} className="px-1">
                  ✕
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {RESOURCE_LIST.filter((rt) => activePlayer.resources[rt] >= 3).map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => setTradeGive(rt)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                      tradeGive === rt
                        ? 'border-[#573B07] bg-[#FFD36E] text-[#573B07]'
                        : 'border-[#D4BE8C] bg-white text-[#6E541E]'
                    }`}
                  >
                    Dar 3{RESOURCE_META[rt].emoji}
                  </button>
                ))}
                <span className="text-xs font-extrabold text-[#6E541E]">→</span>
                {RESOURCE_LIST.filter((rt) => rt !== tradeGive).map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => handleExecuteTrade(rt)}
                    className="rounded-lg border-2 border-[#256343] bg-[#A5E6C2] px-2 py-0.5 text-[11px] font-extrabold text-[#1A4730]"
                  >
                    +1{RESOURCE_META[rt].emoji}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Contextual Action Bar */}
      <section className="mt-2.5 flex-1">
        {state.phase === 'roll' && !isBotTurn && (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#D4C0A6] bg-[#FFF8EB] p-1.5">
              <motion.div
                animate={rollingDice ? { rotate: [0, -18, 18, 0], scale: [1, 0.9, 1.08, 1] } : {}}
                transition={{ duration: 0.28 }}
              >
                <DieFace value={state.lastDice?.[0] ?? 3} tone="cream" size={38} />
              </motion.div>
              <motion.div
                animate={rollingDice ? { rotate: [0, 18, -18, 0], scale: [1, 0.9, 1.08, 1] } : {}}
                transition={{ duration: 0.28 }}
              >
                <DieFace value={state.lastDice?.[1] ?? 4} tone="cream" size={38} />
              </motion.div>
            </div>
            <button
              type="button"
              disabled={rollingDice}
              onClick={handleRollDice}
              className="font-display flex-1 rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-3.5 text-lg font-bold text-[#1A4730] active:translate-y-0.5 active:border-b-[2px] disabled:opacity-70"
            >
              🎲 ¡Tirar Dados!
            </button>
          </div>
        )}

        {state.phase === 'robber' && !isBotTurn && (
          <div className="rounded-2xl border-2 border-[#D9A136] bg-[#FFF3D1] px-3 py-2.5 text-center text-sm font-extrabold text-[#6E4D12]">
            🦹 ¡Salió 7! Toca una casilla de la isla para mover al Ladrón y robar 1 recurso.
          </div>
        )}

        {state.phase === 'action' && !isBotTurn && (
          <div className="space-y-2">
            {selectedCell && selectedCell.ownerId === activePlayer.id && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canRecruitHere}
                  onClick={handleRecruit}
                  className="font-display rounded-2xl border-2 border-[#7D2838] border-b-[4px] bg-[#FF9FAD] px-2 py-2 text-xs font-bold text-[#5A1925] active:translate-y-0.5 disabled:border-[#D4C5B6] disabled:bg-[#EFE6DB] disabled:text-[#8E7F72]"
                >
                  ⚔️ +1 Tropa (1🪵 1🌾)
                </button>
                <button
                  type="button"
                  disabled={!canCastleHere}
                  onClick={handleUpgradeCastle}
                  className="font-display rounded-2xl border-2 border-[#5B3E8F] border-b-[4px] bg-[#DFCCFF] px-2 py-2 text-xs font-bold text-[#422B6B] active:translate-y-0.5 disabled:border-[#D4C5B6] disabled:bg-[#EFE6DB] disabled:text-[#8E7F72]"
                >
                  {selectedCell.hasCastle
                    ? '🏰 Ya tiene castillo'
                    : '🏰 Castillo (2🪵 2⛏️)'}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#D4C0A6] bg-[#FFF8EB] px-2 py-1 text-xs font-extrabold text-[#5B4B5E]">
                {state.lastDice ? (
                  <>
                    <span>🎲 {state.lastDice[0]}+{state.lastDice[1]}={state.lastDice[0] + state.lastDice[1]}</span>
                  </>
                ) : (
                  <span>Fase acción</span>
                )}
              </div>
              <button
                type="button"
                onClick={handleEndTurn}
                className="font-display flex-1 rounded-2xl border-2 border-[#2D608C] border-b-[5px] bg-[#9FD2FF] py-2.5 text-sm font-bold text-[#1F4566] active:translate-y-0.5 active:border-b-[2px]"
              >
                🏁 Terminar Turno
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Risk Battle Drawer */}
      <BattleDrawer
        open={!!battleFrom && !!battleTo}
        fromCell={battleFromCell}
        toCell={battleToCell}
        attacker={activePlayer}
        defender={battleDefender}
        lastVolley={battleVolley}
        rolling={battleRolling}
        conquered={battleConquered}
        onRollOnce={handleBattleRollOnce}
        onResolveAll={handleBattleResolveAll}
        onClose={handleCloseBattle}
      />

      {/* Victory Podium Overlay */}
      <AnimatePresence>
        {state.status === 'finished' && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#322638]/55 p-4 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="w-full max-w-[390px] rounded-[28px] border-[3px] border-[#4A3B4C] bg-[#FFF8F0] p-5 text-center shadow-[0_8px_0_#4A3B4C,0_18px_36px_rgba(40,28,44,0.35)]"
              initial={{ scale: 0.88, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            >
              <div className="text-4xl">🏆</div>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#4A3B4C]">
                ¡{standings[0]?.player.name} ganó!
              </h2>
              <p className="text-xs font-bold text-[#6E5B70]">
                Alcanzó {standings[0]?.vp.total} Puntos de Victoria
              </p>

              <div className="mt-3 space-y-2 text-left">
                {standings.map((row, idx) => {
                  const pal = getKingdomPalette(row.player.seat);
                  return (
                    <div
                      key={row.player.id}
                      className="flex items-center justify-between rounded-2xl border-2 px-3 py-2"
                      style={{
                        backgroundColor: pal.badgeBg,
                        borderColor: pal.border,
                        color: pal.ink,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-display truncate text-sm font-bold">
                          {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '4.'}{' '}
                          {row.player.name}
                        </div>
                        <div className="text-[10px] font-bold opacity-85">
                          Hexes {row.vp.hexes} · Castillos {row.vp.castles} · Ejército{' '}
                          {row.vp.biggestArmy > 0 ? `+${row.vp.biggestArmy}` : '0'}
                        </div>
                      </div>
                      <div className="font-display shrink-0 rounded-full border border-current/25 bg-white/85 px-2.5 py-0.5 text-sm font-bold">
                        ⭐ {row.vp.total}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onNewGame}
                className="font-display mt-4 w-full rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-3 text-base font-bold text-[#1A4730] active:translate-y-0.5 active:border-b-[2px]"
              >
                🎲 Nueva Partida
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
