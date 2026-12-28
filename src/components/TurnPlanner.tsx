import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  BoardOrder,
  CardId,
  CardPlay,
  GameState,
  HexId,
  OrderType,
  TurnSubmission,
} from '../engine';
import {
  ALL_HEX_IDS,
  CARD_REGISTRY,
  getLeaderId,
  validateSubmission,
} from '../engine';
import {
  CARD_EMOJI,
  MAX_ORDERS,
  ORDER_BUTTON_ORDER,
  ORDER_STYLES,
  PHASE_META,
  TERRAIN_STYLES,
  getKingdom,
} from '../theme/pastel';
import { HexBoard } from './HexBoard';
import { OnboardingModal } from './OnboardingModal';

export interface TurnPlannerProps {
  state: GameState;
  playerId: string;
  onSubmit: (submission: TurnSubmission) => void;
  onExitToLobby: () => void;
}

function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#43394A]/30 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="max-h-[82dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border-t-2 border-[#EFE3D7] bg-[#FFFDF9] px-4 pt-3 shadow-[0_-12px_40px_rgba(67,57,74,0.2)]"
          style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
          initial={{ y: 48, opacity: 0.5 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 48, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-[#EADFD3]" />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[19px] font-semibold text-[#43394A]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border-2 border-b-[3px] border-[#EADFD3] bg-[#FBF5EE] px-3 py-1 text-[12.5px] font-extrabold text-[#6F6276] transition active:translate-y-[1px] active:border-b-2"
            >
              Cerrar
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function RulesContent() {
  return (
    <div className="space-y-3 text-[13px] leading-snug font-semibold text-[#5F5266]">
      <div className="rounded-2xl border-2 border-[#F0DCC8] bg-[#FFF6EA] p-3">
        <p className="font-display text-[14px] font-semibold text-[#8A5A1E]">🎯 Objetivo</p>
        <p className="mt-1">
          Gana quien al final de una ronda tenga <b>12 Coronas 👑</b> o controle{' '}
          <b>3 Reliquias 💎</b> (Santuarios). ¡Nadie queda eliminado: tu Castillo solo se saquea!
        </p>
      </div>

      <div>
        <p className="font-display text-[14px] font-semibold text-[#43394A]">📝 Cada ronda</p>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Eliges <b>hasta 2 órdenes</b> en el tablero y, si quieres, <b>1 Carta de Intriga</b>.</li>
          <li>Todos eligen a la vez: nadie ve las órdenes rivales hasta resolver.</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {ORDER_BUTTON_ORDER.map((type) => {
          const st = ORDER_STYLES[type];
          return (
            <div
              key={type}
              className="flex items-start gap-2 rounded-2xl border-2 p-2.5"
              style={{ backgroundColor: st.fill, borderColor: st.border, color: st.ink }}
            >
              <span className="text-[20px] leading-none">{st.emoji}</span>
              <div>
                <p className="font-display text-[13.5px] font-semibold">{st.labelEs}</p>
                <p className="text-[12px] leading-snug opacity-90">{st.descriptionEs}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <p className="font-display text-[14px] font-semibold text-[#43394A]">⚔️ Las 5 fases de la ronda</p>
        <div className="mt-1.5 space-y-1.5">
          {([1, 2, 3, 4, 5] as const).map((phase) => {
            const meta = PHASE_META[phase];
            return (
              <div key={phase} className="flex items-center gap-2">
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2 py-0.5 text-[11px] font-extrabold"
                  style={{ backgroundColor: meta.fill, borderColor: meta.border, color: meta.ink }}
                >
                  {meta.emoji} {meta.labelEs}
                </span>
                <span className="text-[11.5px] text-[#8B7C92]">
                  {phase === 1 && 'Se revelan y resuelven las cartas.'}
                  {phase === 2 && 'Se arman Fortificaciones y Emboscadas.'}
                  {phase === 3 && 'Avances y choques: gana la fuerza única mayor.'}
                  {phase === 4 && 'Saqueos: roban Coronas y profanan Santuarios.'}
                  {phase === 5 && 'Puntos por Reliquias, Dominio, cartas y victoria.'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#EADFD3] bg-[#FBF5EE] p-3">
        <p className="font-display text-[14px] font-semibold text-[#43394A]">👑 La Corona del Objetivo</p>
        <p className="mt-1">
          Desde la ronda 2, si alguien lidera en solitario con 3+ Coronas, su Castillo luce corona.
          Saquear cualquier hex suyo da <b>+1 Corona extra</b> (una vez por ronda).
        </p>
      </div>

      <div className="rounded-2xl border-2 border-[#EADFD3] bg-[#FBF5EE] p-3">
        <p className="font-display text-[14px] font-semibold text-[#43394A]">🏞️ Terrenos</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">
          <li><b>Santuario 💎:</b> +1 Corona cada ronda si lo controlas (si no está Profanado).</li>
          <li><b>Torre de Vigía 🗼:</b> +1 Defensa extra para quien la posee.</li>
          <li><b>Mina de Oro ⛏️:</b> robas +1 carta extra al final de la ronda (mano máx. 4).</li>
          <li><b>Montaña ⛰️:</b> imposible de atravesar o reclamar.</li>
        </ul>
      </div>
    </div>
  );
}

function hexName(state: GameState, id: HexId): string {
  const cell = state.hexes[id];
  if (!cell) return id;
  return `${TERRAIN_STYLES[cell.terrain].shortEs} (${cell.r},${cell.c})`;
}

const ORDER_SUBTITLES: Record<OrderType, string> = {
  march: 'Conquista',
  fortify: '+2 Def',
  raid: 'Roba 👑',
  ambush: 'Trampa',
};

const TERRAIN_EMOJI: Record<string, string> = {
  castle: '🏰',
  shrine: '💎',
  watchtower: '🗼',
  mine: '⛏️',
  plains: '🌾',
  mountain: '⛰️',
};

const TERRAIN_EFFECT_ES: Record<string, string> = {
  castle: 'No se puede capturar: solo se saquea.',
  shrine: '+1 👑 por ronda para su dueño (si no está profanado).',
  watchtower: '+1 defensa extra para su dueño.',
  mine: '+1 carta extra al final de la ronda.',
  plains: 'Tierra abierta: se puede reclamar y capturar.',
  mountain: 'Imposible de atravesar o reclamar.',
};

interface HexInspection {
  emoji: string;
  title: string;
  ownerLine: string;
  defenseLine: string;
  effectLine: string;
}

function inspectHexInfo(state: GameState, id: HexId): HexInspection | null {
  const cell = state.hexes[id];
  if (!cell) return null;
  const style = TERRAIN_STYLES[cell.terrain];
  const ownerId = cell.terrain === 'castle' ? (cell.castleOwnerId ?? cell.ownerId) : cell.ownerId;
  const owner = ownerId ? state.players.find((p) => p.id === ownerId) : undefined;
  let defenseLine: string;
  if (cell.terrain === 'castle') defenseLine = '🔒 No se puede capturar.';
  else if (ownerId === null) defenseLine = 'Sin defensa: hex neutral.';
  else if (cell.terrain === 'watchtower') defenseLine = '🛡️ Defensa 2 (base del terreno).';
  else defenseLine = '🛡️ Defensa 1 (base). Fortificar la suma +2.';
  return {
    emoji: TERRAIN_EMOJI[cell.terrain] ?? '✨',
    title: style.labelEs,
    ownerLine: owner ? `De ${owner.name} ${getKingdom(owner.seat).crestEmoji}` : 'Neutral (sin dueño)',
    defenseLine,
    effectLine: TERRAIN_EFFECT_ES[cell.terrain] ?? '',
  };
}

function cardNoTargetsHint(targetType: string): string {
  switch (targetType) {
    case 'ownMarchHex':
      return 'Coloca primero una orden de Avanzar y luego elige su hex.';
    case 'enemyHexWithin2':
      return 'Coloca primero una orden de Saquear (a distancia 2 o menos) y luego elige su hex.';
    case 'enemyHex':
      return 'No hay hex enemigos válidos ahora mismo.';
    case 'ownedHex':
      return 'No tienes hex propios válidos para esta carta.';
    default:
      return 'No hay objetivos válidos para esta carta.';
  }
}

export function TurnPlanner({
  state,
  playerId,
  onSubmit,
  onExitToLobby,
}: TurnPlannerProps) {
  const player = state.players.find((p) => p.id === playerId) ?? state.players[0];
  const [orders, setOrders] = useState<BoardOrder[]>([]);
  const [armedOrder, setArmedOrder] = useState<OrderType | null>(null);
  const [selectedCard, setSelectedCard] = useState<CardId | null>(null);
  const [cardTargetHex, setCardTargetHex] = useState<HexId | null>(null);
  const [cardTargetPlayerId, setCardTargetPlayerId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showSpy, setShowSpy] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [inspectHex, setInspectHex] = useState<HexId | null>(null);
  const [cardsOpen, setCardsOpen] = useState<boolean | null>(null);
  const autoArmedRef = useRef(false);

  const leaderId = useMemo(() => getLeaderId(state), [state]);
  const def = selectedCard ? CARD_REGISTRY[selectedCard] : null;
  const targetType = def?.targetType ?? null;
  const needsHex =
    targetType === 'enemyHex' ||
    targetType === 'ownMarchHex' ||
    targetType === 'ownedHex' ||
    targetType === 'enemyHexWithin2';
  const needsRival = targetType === 'rivalPlayer';

  const relicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cell of Object.values(state.hexes)) {
      if (cell.terrain === 'shrine' && cell.ownerId) {
        counts[cell.ownerId] = (counts[cell.ownerId] ?? 0) + 1;
      }
    }
    return counts;
  }, [state.hexes]);

  const cardPlay: CardPlay | null = useMemo(() => {
    if (!selectedCard) return null;
    const play: CardPlay = { cardId: selectedCard };
    if (needsHex && cardTargetHex) play.targetHex = cardTargetHex;
    if (needsRival && cardTargetPlayerId) play.targetPlayerId = cardTargetPlayerId;
    return play;
  }, [selectedCard, needsHex, cardTargetHex, needsRival, cardTargetPlayerId]);

  const submission: TurnSubmission = useMemo(
    () => ({ orders, card: cardPlay }),
    [orders, cardPlay],
  );
  const validation = useMemo(
    () => validateSubmission(state, playerId, submission),
    [state, playerId, submission],
  );

  const validOrderTargets = useMemo(() => {
    if (!armedOrder || orders.length >= MAX_ORDERS) return [] as HexId[];
    return ALL_HEX_IDS.filter((id) =>
      validateSubmission(state, playerId, {
        orders: [...orders, { type: armedOrder, targetHex: id }],
        card: null,
      }).valid,
    );
  }, [armedOrder, orders, state, playerId]);

  const validCardTargets = useMemo(() => {
    if (!selectedCard || !needsHex) return [] as HexId[];
    return ALL_HEX_IDS.filter((id) =>
      validateSubmission(state, playerId, {
        orders,
        card: { cardId: selectedCard, targetHex: id },
      }).valid,
    );
  }, [selectedCard, needsHex, orders, state, playerId]);

  // Auto-arm "Avanzar" once per turn so adjacent hexes glow and are tappable.
  useEffect(() => {
    if (orders.length === 0 && armedOrder === null && !autoArmedRef.current) {
      autoArmedRef.current = true;
      setArmedOrder('march');
    }
  }, [orders, armedOrder]);

  const orderAvailability = useMemo(() => {
    const counts: Record<OrderType, number> = { march: 0, fortify: 0, raid: 0, ambush: 0 };
    if (orders.length >= MAX_ORDERS) return counts;
    for (const type of ORDER_BUTTON_ORDER) {
      for (const id of ALL_HEX_IDS) {
        if (
          validateSubmission(state, playerId, {
            orders: [...orders, { type, targetHex: id }],
            card: null,
          }).valid
        ) {
          counts[type] += 1;
        }
      }
    }
    return counts;
  }, [orders, state, playerId]);

  if (!player) return null;

  const kingdom = getKingdom(player.seat);
  const highlightHexes = armedOrder
    ? validOrderTargets
    : selectedCard && needsHex
      ? validCardTargets
      : [];
  const highlightColor = armedOrder
    ? ORDER_STYLES[armedOrder].shadow
    : '#9370D4';

  const reveals = state.revealedHands?.[playerId] ?? {};
  const spyEntries = Object.entries(reveals);
  const rivals = state.players
    .filter((p) => p.id !== playerId)
    .sort((a, b) => {
      const al = a.id === leaderId ? 1 : 0;
      const bl = b.id === leaderId ? 1 : 0;
      if (al !== bl) return bl - al;
      if (b.vp !== a.vp) return b.vp - a.vp;
      return a.seat - b.seat;
    });

  const handleOrderButton = (type: OrderType) => {
    if (orders.length >= MAX_ORDERS) return;
    setArmedOrder((prev) => (prev === type ? null : type));
  };

  const handleHexTap = (hexId: HexId) => {
    if (armedOrder && orders.length < MAX_ORDERS && validOrderTargets.includes(hexId)) {
      const nextOrders: BoardOrder[] = [...orders, { type: armedOrder, targetHex: hexId }];
      setOrders(nextOrders);
      if (nextOrders.length >= MAX_ORDERS) setArmedOrder(null);
      if (selectedCard && needsHex && cardTargetHex) {
        const stillValid = validateSubmission(state, playerId, {
          orders: nextOrders,
          card: { cardId: selectedCard, targetHex: cardTargetHex },
        }).valid;
        if (!stillValid) setCardTargetHex(null);
      }
      setInspectHex(null);
      return;
    }
    if (!armedOrder && selectedCard && needsHex && validCardTargets.includes(hexId)) {
      setCardTargetHex(hexId);
      setInspectHex(null);
      return;
    }
    // Tap-to-inspect: any other hex shows its info pill.
    setInspectHex(hexId);
  };

  const removeOrder = (index: number) => {
    const nextOrders = orders.filter((_, i) => i !== index);
    setOrders(nextOrders);
    if (selectedCard && needsHex && cardTargetHex) {
      const stillValid = validateSubmission(state, playerId, {
        orders: nextOrders,
        card: { cardId: selectedCard, targetHex: cardTargetHex },
      }).valid;
      if (!stillValid) setCardTargetHex(null);
    }
  };

  const handleCardTap = (cardId: CardId) => {
    if (selectedCard === cardId) {
      setSelectedCard(null);
      setCardTargetHex(null);
      setCardTargetPlayerId(null);
      return;
    }
    setSelectedCard(cardId);
    setCardTargetHex(null);
    setCardTargetPlayerId(null);
  };

  let hintText: string;
  let hintTone: 'info' | 'warn' | 'ok' = 'info';
  if (armedOrder) {
    const st = ORDER_STYLES[armedOrder];
    hintText =
      validOrderTargets.length > 0
        ? `Toca un hex resaltado para ${st.labelEs}.`
        : `No hay hex válidos para ${st.labelEs}. Toca otra vez la orden para cancelar.`;
    if (validOrderTargets.length === 0) hintTone = 'warn';
  } else if (selectedCard && def && needsHex && !cardTargetHex) {
    const noTargets = validCardTargets.length === 0;
    hintText = noTargets
      ? cardNoTargetsHint(def.targetType)
      : `Toca un hex resaltado para lanzar ${def.nameEs}.`;
    hintTone = noTargets ? 'warn' : 'info';
  } else if (selectedCard && def && needsRival && !cardTargetPlayerId) {
    hintText = `Elige un rival para lanzar ${def.nameEs}.`;
  } else if (!validation.valid) {
    hintText = validation.errors[0] ?? 'Revisa tus órdenes antes de confirmar.';
    hintTone = 'warn';
  } else if (orders.length === 0 && !selectedCard) {
    hintText = 'Elige hasta 2 órdenes en el tablero y, si quieres, 1 carta de intriga.';
  } else if (orders.length < MAX_ORDERS) {
    hintText = 'Todo válido. Puedes añadir otra orden o confirmar así.';
  } else {
    hintText = '¡Todo listo! Confirma tus órdenes para resolver la ronda.';
    hintTone = 'ok';
  }

  const hintStyle =
    hintTone === 'ok'
      ? { backgroundColor: '#DDF5E6', borderColor: '#78C79B', color: '#2C6B49' }
      : hintTone === 'warn'
        ? { backgroundColor: '#FFE6EA', borderColor: '#E88CA5', color: '#8F3D56' }
        : { backgroundColor: '#F7F1EA', borderColor: '#EADFD3', color: '#6F6276' };

  // Live step-by-step coach line shown right above the board.
  let coachText: string;
  if (armedOrder && orders.length === 0) {
    const st = ORDER_STYLES[armedOrder];
    coachText =
      validOrderTargets.length > 0
        ? `👆 ${st.emoji} ${st.labelEs} listo: toca un hex que brilla en el mapa.`
        : `💡 ${st.labelEs} no tiene hex válidos ahora. Prueba con otra orden.`;
  } else if (selectedCard && def && needsHex && !cardTargetHex) {
    coachText =
      validCardTargets.length > 0
        ? `👉 Toca un hex brillante para lanzar ${def.nameEs}.`
        : `💡 Esta carta no tiene objetivos ahora. Elige otra carta o una orden.`;
  } else if (selectedCard && def && needsRival && !cardTargetPlayerId) {
    coachText = `👉 Elige un rival para tu carta ${def.nameEs}.`;
  } else if (orders.length === 1) {
    coachText = '👏 ¡1 orden lista! Toca otro hex para tu 2.ª orden (o confirma ya).';
  } else if (orders.length >= MAX_ORDERS) {
    coachText = '✅ ¡2 órdenes listas! Pulsa "Confirmar Órdenes" para resolver la ronda.';
  } else {
    coachText = '👆 Elige una orden arriba y luego toca un hex en el mapa.';
  }

  // Cards start collapsed on Round 1, open from Round 2 on or once a card is picked.
  const cardsExpanded = selectedCard !== null || (cardsOpen ?? state.round > 1);

  return (
    <div
      className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden"
      style={{
        background:
          'radial-gradient(90% 42% at 8% 0%, #FFE9F0 0%, rgba(255,233,240,0) 62%), radial-gradient(90% 40% at 96% 6%, #E6F3FF 0%, rgba(230,243,255,0) 58%), radial-gradient(100% 45% at 50% 100%, #F1E8FF 0%, rgba(241,232,255,0) 55%), #FDF8F2',
      }}
    >
      <header className="px-3 pt-[calc(0.55rem+env(safe-area-inset-top))]">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[#EADFD3] bg-[#FFFDF9] px-2.5 py-1 font-display text-[12px] font-semibold text-[#43394A]">
            👑 Ronda {state.round}
            {state.suddenDeath ? ' · ⚔️ Muerte Súbita' : ''}
          </span>
          <span
            className="min-w-0 flex-1 truncate font-display text-[13px] font-semibold"
            style={{ color: kingdom.ink }}
          >
            Turno de {player.name}
          </span>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            aria-label="¿Cómo jugar? (guía rápida)"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-b-[3px] border-[#EADFD3] bg-[#FFFDF9] text-[14px] font-extrabold text-[#6F6276] transition active:translate-y-[1px] active:border-b-2"
          >
            ?
          </button>
          <button
            type="button"
            onClick={() => setShowMenu(true)}
            className="h-8 shrink-0 rounded-xl border-2 border-b-[3px] border-[#EADFD3] bg-[#FFFDF9] px-2.5 text-[12px] font-extrabold text-[#6F6276] transition active:translate-y-[1px] active:border-b-2"
          >
            Menú
          </button>
        </div>

        {/* Compact 4-player scoreboard */}
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {state.players.map((p) => {
            const k = getKingdom(p.seat);
            const isMe = p.id === playerId;
            const isLeader = leaderId === p.id;
            return (
              <div
                key={p.id}
                className="relative rounded-2xl border-2 border-b-4 px-1 py-1.5 text-center"
                style={{
                  backgroundColor: k.fill,
                  borderColor: isMe ? k.ink : k.border,
                  color: k.ink,
                  boxShadow: isMe ? `0 0 0 2px #FFFDF9, 0 0 0 3px ${k.ink}` : undefined,
                }}
              >
                <p className="flex items-center justify-center gap-0.5 truncate font-display text-[11.5px] font-semibold leading-tight">
                  <span aria-hidden="true">{k.crestEmoji}</span>
                  <span className="truncate">{p.name}</span>
                </p>
                <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[11.5px] font-extrabold leading-none">
                  <span>👑 {p.vp}</span>
                  <span>💎 {relicCounts[p.id] ?? 0}</span>
                </p>
                {isLeader && (
                  <span
                    className="absolute -right-1.5 -top-2 text-[14px] leading-none drop-shadow-sm"
                    title="Líder · Corona del Objetivo"
                    aria-label="Líder"
                  >
                    👑
                  </span>
                )}
                {isMe && (
                  <span
                    className="absolute -left-1 -top-1.5 rounded-full border border-white px-1 text-[8px] font-black uppercase tracking-wide text-white"
                    style={{ backgroundColor: k.ink }}
                  >
                    Tú
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </header>

      <main className="flex-1 px-2 pt-1.5">
        {spyEntries.length > 0 && (
          <div className="mx-auto mb-1 w-full max-w-[372px]">
            <button
              type="button"
              onClick={() => setShowSpy((v) => !v)}
              aria-expanded={showSpy}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border-2 border-b-[3px] border-[#B08CE8] bg-[#F3ECFF] px-3 py-1.5 text-left text-[12px] font-extrabold text-[#5B3E8F] transition active:translate-y-[1px] active:border-b-2"
            >
              <span className="truncate">
                🔍 Espía Real · {spyEntries.map(([tid]) =>
                  state.players.find((p) => p.id === tid)?.name ?? tid,
                ).join(', ')}
              </span>
              <span className="shrink-0 text-[11px]">{showSpy ? 'Ocultar ▲' : 'Ver mano ▼'}</span>
            </button>
            <AnimatePresence>
              {showSpy && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-1 space-y-2 rounded-2xl border-2 border-[#E3D5F7] bg-[#FFFDF9]/95 p-2.5">
                    {spyEntries.map(([targetId, cards]) => {
                      const target = state.players.find((p) => p.id === targetId);
                      return (
                        <div key={targetId}>
                          <p className="text-[11.5px] font-extrabold text-[#5B3E8F]">
                            {target?.name ?? targetId} tiene {cards.length} carta
                            {cards.length === 1 ? '' : 's'}:
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {cards.length === 0 ? (
                              <span className="text-[11px] font-bold text-[#A99BAF]">Sin cartas</span>
                            ) : (
                              cards.map((cid, i) => (
                                <span
                                  key={`${cid}-${i}`}
                                  className="rounded-full border border-[#E3D5F7] bg-[#F7F2FF] px-2 py-0.5 text-[11px] font-bold text-[#5B3E8F]"
                                >
                                  {CARD_EMOJI[cid]} {CARD_REGISTRY[cid]?.nameEs ?? cid}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div
          className="mx-auto mb-1.5 flex w-full max-w-[372px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] px-3 py-1.5 text-[12px] font-extrabold leading-snug text-[#6F6276]"
          role="status"
          aria-live="polite"
        >
          <span className="shrink-0 text-[13px] leading-none" aria-hidden="true">🧭</span>
          <span>{coachText}</span>
        </div>

        <div className="mx-auto w-full max-w-[372px]">
          <HexBoard
            hexes={state.hexes}
            players={state.players}
            leaderId={leaderId}
            highlightHexes={highlightHexes}
            highlightColor={highlightColor}
            onHexTap={handleHexTap}
            orders={orders}
          />
        </div>

        {inspectHex && (() => {
          const info = inspectHexInfo(state, inspectHex);
          if (!info) return null;
          return (
            <div className="mx-auto mt-1.5 flex w-full max-w-[372px] items-start gap-2 rounded-2xl border-2 border-[#E3D5F7] bg-[#F7F2FF] px-3 py-2">
              <span className="text-[20px] leading-none" aria-hidden="true">{info.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[13px] font-semibold text-[#5B3E8F]">
                  {info.title} · <span className="font-sans text-[11.5px] font-bold">{info.ownerLine}</span>
                </p>
                <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-[#6F6276]">
                  {info.defenseLine} {info.effectLine}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectHex(null)}
                aria-label="Cerrar información del hex"
                className="mt-0.5 shrink-0 rounded-full border-2 border-[#E3D5F7] bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#8B7C92] transition active:translate-y-[1px]"
              >
                ✕
              </button>
            </div>
          );
        })()}
      </main>

      {/* Bottom one-thumb tray */}
      <section
        className="relative mt-1 rounded-t-3xl border-t-2 border-[#EFE3D7] bg-[#FFFDF9]/95 px-3 pt-2.5 shadow-[0_-10px_28px_rgba(67,57,74,0.08)]"
        style={{ paddingBottom: 'calc(0.7rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mb-1 flex items-center justify-between px-0.5">
          <h3 className="font-display text-[12.5px] font-semibold text-[#43394A]">
            Tus órdenes <span className="font-sans text-[11px] font-bold text-[#A99BAF]">({orders.length}/{MAX_ORDERS})</span>
          </h3>
          <span className="text-[10.5px] font-bold text-[#A99BAF]">Toca una ficha para quitarla</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[0, 1].map((i) => {
            const order = orders[i];
            if (!order) {
              return (
                <div
                  key={i}
                  className="flex h-[50px] items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#DCCFC4] bg-[#FBF5EE] font-display text-[12.5px] font-semibold text-[#A99BAF]"
                >
                  ＋ Orden {i + 1}
                </div>
              );
            }
            const st = ORDER_STYLES[order.type];
            return (
              <button
                key={i}
                type="button"
                onClick={() => removeOrder(i)}
                aria-label={`Quitar ${st.labelEs} de ${hexName(state, order.targetHex)}`}
                className="flex h-[50px] items-center gap-2 rounded-2xl border-2 border-b-4 px-2 text-left transition active:translate-y-[2px] active:border-b-2"
                style={{ backgroundColor: st.fill, borderColor: st.shadow, color: st.ink }}
              >
                <span className="text-[19px] leading-none" aria-hidden="true">{st.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[13px] font-semibold leading-tight">
                    {st.labelEs}
                  </span>
                  <span className="block truncate text-[10.5px] font-bold opacity-80">
                    {hexName(state, order.targetHex)}
                  </span>
                </span>
                <span className="text-[11px] font-extrabold opacity-55" aria-hidden="true">✕</span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {ORDER_BUTTON_ORDER.map((type) => {
            const st = ORDER_STYLES[type];
            const armed = armedOrder === type;
            const full = orders.length >= MAX_ORDERS;
            const hasTargets = orderAvailability[type] > 0;
            return (
              <button
                key={type}
                type="button"
                disabled={(full || !hasTargets) && !armed}
                aria-pressed={armed}
                onClick={() => handleOrderButton(type)}
                className="flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-b-4 px-1 py-2 transition active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: st.fill,
                  borderColor: st.shadow,
                  color: st.ink,
                  boxShadow: armed ? `0 0 0 2px #FFFDF9, 0 0 0 4px ${st.ink}` : undefined,
                }}
              >
                <span className="text-[19px] leading-none" aria-hidden="true">{st.emoji}</span>
                <span className="font-display text-[12.5px] font-semibold leading-none">
                  {st.labelEs}
                </span>
                <span className="text-[9.5px] font-extrabold leading-none opacity-75">
                  {hasTargets ? ORDER_SUBTITLES[type] : 'Sin objetivo'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCardsOpen(!cardsExpanded)}
          aria-expanded={cardsExpanded}
          className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-2xl border-2 border-[#E3D5F7] bg-[#F3ECFF] px-3 py-1.5 text-left transition active:translate-y-[1px]"
        >
          <span className="font-display text-[12.5px] font-semibold text-[#5B3E8F]">
            🃏 Cartas de Intriga (opcional){' '}
            <span className="font-sans text-[11px] font-bold text-[#8B7C92]">
              ({player.hand.length})
            </span>
          </span>
          <span className="shrink-0 text-[11px] font-extrabold text-[#8B7C92]">
            {cardsExpanded ? 'Ocultar ▲' : 'Ver cartas ▼'}
          </span>
        </button>
        <AnimatePresence initial={false}>
          {cardsExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="-mx-3 mt-1 flex gap-2 overflow-x-auto px-3 pb-1.5 pt-1.5">
          {player.hand.length === 0 && (
            <div className="flex h-[88px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-[#DCCFC4] text-[12px] font-bold text-[#A99BAF]">
              No tienes cartas este turno
            </div>
          )}
          {player.hand.map((cardId, idx) => {
            const cardDef = CARD_REGISTRY[cardId];
            if (!cardDef) return null;
            const phase = PHASE_META[cardDef.phase];
            const selected = selectedCard === cardId;
            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                aria-pressed={selected}
                onClick={() => handleCardTap(cardId)}
                className={`relative w-[134px] shrink-0 rounded-2xl border-2 border-b-4 p-2 text-left transition ${
                  selected
                    ? '-translate-y-1 shadow-[0_8px_16px_rgba(147,112,212,0.28)]'
                    : 'shadow-[0_3px_8px_rgba(67,57,74,0.07)]'
                }`}
                style={{
                  backgroundColor: selected ? phase.fill : '#FFFDF9',
                  borderColor: selected ? phase.border : '#EADFD3',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[17px] leading-none" aria-hidden="true">
                    {CARD_EMOJI[cardId]}
                  </span>
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[9px] font-extrabold leading-none"
                    style={{ backgroundColor: phase.fill, color: phase.ink }}
                  >
                    F{cardDef.phase}
                  </span>
                </div>
                <p className="mt-1 font-display text-[12.5px] font-semibold leading-tight text-[#43394A]">
                  {cardDef.nameEs}
                </p>
                <p className="mt-0.5 line-clamp-3 text-[10px] font-semibold leading-[1.25] text-[#8B7C92]">
                  {cardDef.descriptionEs}
                </p>
                {selected && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#8E6FCB] text-[10px] font-black text-white">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedCard && needsRival && (
          <div className="mb-2">
            <p className="mb-1 text-[11px] font-extrabold text-[#8B7C92]">
              ¿Sobre qué rival lanzas {def?.nameEs}?
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {rivals.map((r) => {
                const k = getKingdom(r.seat);
                const chosen = cardTargetPlayerId === r.id;
                const isLeader = leaderId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() =>
                      setCardTargetPlayerId((prev) => (prev === r.id ? null : r.id))
                    }
                    className="flex flex-col items-center rounded-2xl border-2 border-b-4 px-1 py-1.5 transition active:translate-y-[2px] active:border-b-2"
                    style={{
                      backgroundColor: k.fill,
                      borderColor: chosen ? k.ink : k.shadow,
                      color: k.ink,
                      boxShadow: chosen ? `0 0 0 2px #FFFDF9, 0 0 0 4px ${k.ink}` : undefined,
                    }}
                  >
                    <span className="text-[15px] leading-none" aria-hidden="true">
                      {k.crestEmoji}
                      {isLeader ? '👑' : ''}
                    </span>
                    <span className="mt-0.5 max-w-full truncate font-display text-[12px] font-semibold">
                      {r.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div
          className="mt-0.5 flex min-h-[34px] items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 text-[11.5px] font-bold leading-snug"
          style={hintStyle}
          role="status"
          aria-live="polite"
        >
          <span aria-hidden="true">
            {hintTone === 'ok' ? '✅' : hintTone === 'warn' ? '💡' : '👉'}
          </span>
          <span>{hintText}</span>
        </div>

        <button
          type="button"
          disabled={!validation.valid}
          onClick={() => {
            if (validation.valid) onSubmit(submission);
          }}
          className="mt-2 w-full rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-5 py-3.5 font-display text-[18px] font-semibold text-white shadow-[0_8px_18px_rgba(238,108,143,0.3)] transition active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:border-[#D9CEC4] disabled:bg-[#E9DFD6] disabled:text-[#A395A8] disabled:shadow-none"
        >
          Confirmar Órdenes
        </button>
      </section>

      {showTutorial && <OnboardingModal onClose={() => setShowTutorial(false)} />}

      {showRules && (
        <Sheet title="¿Cómo jugar?" onClose={() => setShowRules(false)}>
          <RulesContent />
        </Sheet>
      )}

      {showMenu && (
        <Sheet title="Menú" onClose={() => setShowMenu(false)}>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                setShowRules(true);
              }}
              className="w-full rounded-2xl border-2 border-b-4 border-[#7EB8E8] bg-[#CDE8FF] px-4 py-3 text-left font-display text-[15px] font-semibold text-[#2D608C] transition active:translate-y-[2px] active:border-b-2"
            >
              ❓ ¿Cómo jugar?
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onExitToLobby();
              }}
              className="w-full rounded-2xl border-2 border-b-4 border-[#58B182] bg-[#CCF0DC] px-4 py-3 text-left transition active:translate-y-[2px] active:border-b-2"
            >
              <span className="block font-display text-[15px] font-semibold text-[#2C6B49]">
                🏠 Volver al inicio
              </span>
              <span className="mt-0.5 block text-[11.5px] font-bold text-[#4F7F64]">
                Tu partida queda guardada. Podrás continuar desde la pantalla de inicio.
              </span>
            </button>
            <p className="px-1 text-[11.5px] font-semibold text-[#9A8BA0]">
              Turno de {player.name} · {kingdom.nameEs} {kingdom.crestEmoji}
            </p>
          </div>
        </Sheet>
      )}
    </div>
  );
}
