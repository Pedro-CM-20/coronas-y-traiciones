import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import type {
  GameState,
  HexCell,
  HexId,
  PlayerState,
  RoundEvent,
} from '../engine';
import { PHASE_META, getKingdom } from '../theme/pastel';
import { HexBoard } from './HexBoard';

export interface ReplayData {
  before: GameState;
  nextState: GameState;
  events: RoundEvent[];
  summaryEs: string;
}

export interface ReplayViewProps {
  data: ReplayData;
  onNextRound: () => void;
  onNewGame: () => void;
}

function leaderFromVp(
  round: number,
  players: readonly PlayerState[],
  vp: Record<string, number>,
): string | null {
  if (round < 2 || players.length === 0) return null;
  let top = -Infinity;
  for (const p of players) top = Math.max(top, vp[p.id] ?? p.vp);
  if (top < 3) return null;
  const leaders = players.filter((p) => (vp[p.id] ?? p.vp) === top);
  return leaders.length === 1 ? leaders[0].id : null;
}

function hexCountOf(state: GameState, playerId: string): number {
  return Object.values(state.hexes).filter((c) => c.ownerId === playerId).length;
}

function relicCountOf(state: GameState, playerId: string): number {
  return Object.values(state.hexes).filter(
    (c) => c.ownerId === playerId && c.terrain === 'shrine',
  ).length;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function CopyButton({
  text,
  copyState,
  onCopy,
}: {
  text: string;
  copyState: 'idle' | 'copied' | 'error';
  onCopy: (text: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onCopy(text)}
      className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#58B182] bg-[#CCF0DC] px-4 py-3 font-display text-[15px] font-semibold text-[#2C6B49] transition active:translate-y-[2px] active:border-b-2"
    >
      {copyState === 'copied' ? (
        <>
          <Check size={18} strokeWidth={3} />
          <span>✓ ¡Copiado!</span>
        </>
      ) : (
        <>
          <Copy size={17} strokeWidth={2.8} />
          <span>{copyState === 'error' ? 'No se pudo copiar · toca de nuevo' : 'Copiar resumen para WhatsApp'}</span>
        </>
      )}
    </button>
  );
}

function ScoreStrip({
  players,
  vpMap,
  leaderId,
  activeActorId,
}: {
  players: readonly PlayerState[];
  vpMap: Record<string, number>;
  leaderId: string | null;
  activeActorId?: string;
}) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {players.map((p) => {
        const k = getKingdom(p.seat);
        const isLeader = leaderId === p.id;
        const isActor = activeActorId === p.id;
        const vp = vpMap[p.id] ?? p.vp;
        return (
          <div
            key={p.id}
            className="relative rounded-2xl border-2 border-b-4 px-1 py-1.5 text-center"
            style={{
              backgroundColor: k.fill,
              borderColor: isActor ? k.ink : k.border,
              color: k.ink,
              boxShadow: isActor ? `0 0 0 2px #FFFDF9, 0 0 0 3px ${k.ink}` : undefined,
            }}
          >
            <p className="flex items-center justify-center gap-0.5 truncate font-display text-[11.5px] font-semibold leading-tight">
              <span aria-hidden="true">{k.crestEmoji}</span>
              <span className="truncate">{p.name}</span>
            </p>
            <p className="mt-0.5 flex items-center justify-center text-[13px] font-extrabold leading-none">
              <span aria-hidden="true">👑</span>
              <motion.span
                key={vp}
                initial={{ scale: 1.45 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 16 }}
                className="ml-0.5 inline-block tabular-nums"
              >
                {vp}
              </motion.span>
            </p>
            {isLeader && (
              <span
                className="absolute -right-1.5 -top-2 text-[14px] leading-none"
                title="Líder · Corona del Objetivo"
                aria-label="Líder"
              >
                👑
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function VictoryPanel({
  nextState,
  winner,
  summaryEs,
  copyState,
  onCopy,
  onNewGame,
}: {
  nextState: GameState;
  winner: PlayerState;
  summaryEs: string;
  copyState: 'idle' | 'copied' | 'error';
  onCopy: (text: string) => void;
  onNewGame: () => void;
}) {
  const k = getKingdom(winner.seat);
  const standings = [...nextState.players].sort((a, b) => {
    if (b.vp !== a.vp) return b.vp - a.vp;
    const ra = relicCountOf(nextState, a.id);
    const rb = relicCountOf(nextState, b.id);
    if (rb !== ra) return rb - ra;
    const ha = hexCountOf(nextState, a.id);
    const hb = hexCountOf(nextState, b.id);
    if (hb !== ha) return hb - ha;
    return a.seat - b.seat;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="overflow-hidden rounded-3xl border-2 border-b-4 p-4 text-center"
      style={{
        borderColor: k.border,
        background: `radial-gradient(120% 80% at 50% 0%, #FFFFFF 0%, ${k.soft} 55%, ${k.fill} 100%)`,
      }}
    >
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em]" style={{ color: k.ink }}>
        🏆 Gran victoria
      </p>
      <div
        className="mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-full border-4 border-b-[6px] text-[38px] shadow-[0_10px_22px_rgba(67,57,74,0.14)]"
        style={{ backgroundColor: k.fill, borderColor: k.border }}
        aria-hidden="true"
      >
        {k.crestEmoji}
      </div>
      <div className="mt-2 flex items-center justify-center gap-1.5">
        <span className="text-[20px]" aria-hidden="true">👑</span>
        <h2 className="font-display text-[24px] leading-tight font-bold" style={{ color: k.ink }}>
          {winner.name}
        </h2>
      </div>
      <p className="mt-0.5 text-[12.5px] font-bold" style={{ color: k.ink }}>
        {k.nameEs} · {k.crestEs} · {winner.vp} Coronas
      </p>
      <p className="mt-1 text-[13px] font-semibold text-[#6F6276]">
        ¡La corona es suya tras {nextState.finishedRound ?? nextState.round} ronda
        {(nextState.finishedRound ?? nextState.round) === 1 ? '' : 's'} de intrigas!
      </p>

      <div className="mt-3 space-y-1.5 text-left">
        {standings.map((p, idx) => {
          const pk = getKingdom(p.seat);
          const isWinner = p.id === winner.id;
          return (
            <div
              key={p.id}
              className="flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5"
              style={{
                backgroundColor: '#FFFDF9',
                borderColor: isWinner ? pk.border : '#EADFD3',
              }}
            >
              <span className="w-5 shrink-0 text-center font-display text-[15px] font-bold text-[#8B7C92]">
                {idx + 1}
              </span>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 text-[16px]"
                style={{ backgroundColor: pk.fill, borderColor: pk.border }}
                aria-hidden="true"
              >
                {pk.crestEmoji}
              </span>
              <span className="min-w-0 flex-1 truncate font-display text-[13.5px] font-semibold text-[#43394A]">
                {p.name}
                {isWinner ? ' 👑' : ''}
              </span>
              <span className="shrink-0 text-[12px] font-extrabold text-[#43394A]">
                👑 {p.vp}
              </span>
              <span className="shrink-0 text-[12px] font-extrabold text-[#6F6276]">
                💎 {relicCountOf(nextState, p.id)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 space-y-2">
        <CopyButton text={summaryEs} copyState={copyState} onCopy={onCopy} />
        <button
          type="button"
          onClick={onNewGame}
          className="w-full rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-4 py-3.5 font-display text-[18px] font-semibold text-white shadow-[0_8px_18px_rgba(238,108,143,0.3)] transition active:translate-y-[2px] active:border-b-2"
        >
          ✨ Nueva Partida
        </button>
      </div>
    </motion.div>
  );
}

export function ReplayView({ data, onNextRound, onNewGame }: ReplayViewProps) {
  const { before, nextState, events, summaryEs } = data;
  const lastIndex = Math.max(0, events.length - 1);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(events.length > 1);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const endRef = useRef<HTMLDivElement | null>(null);
  const wasLastRef = useRef(false);

  const isLast = events.length === 0 || index >= lastIndex;

  useEffect(() => {
    if (!playing) return;
    if (events.length === 0 || index >= lastIndex) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => {
      setIndex((i) => Math.min(i + 1, lastIndex));
    }, 1400);
    return () => window.clearTimeout(t);
  }, [playing, index, lastIndex, events.length]);

  useEffect(() => {
    if (isLast && !wasLastRef.current) {
      wasLastRef.current = true;
      const t = window.setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 380);
      return () => window.clearTimeout(t);
    }
    if (!isLast) wasLastRef.current = false;
    return undefined;
  }, [isLast]);

  useEffect(() => {
    if (copyState === 'idle') return;
    const t = window.setTimeout(() => setCopyState('idle'), 2200);
    return () => window.clearTimeout(t);
  }, [copyState]);

  const ev = events.length > 0 ? events[Math.min(index, lastIndex)] : null;
  const vpMap: Record<string, number> = {};
  for (const p of before.players) {
    const v = ev?.vpSnapshot?.[p.id];
    vpMap[p.id] = typeof v === 'number' ? v : p.vp;
  }
  const leaderId = leaderFromVp(before.round, before.players, vpMap);
  const hexes = hexesFromSnapshot(ev?.boardSnapshot, before.hexes);
  const phaseMeta = PHASE_META[ev?.phase ?? 5];
  const actor =
    ev && ev.actorId !== 'system'
      ? before.players.find((p) => p.id === ev.actorId) ?? null
      : null;
  const actorKingdom = actor ? getKingdom(actor.seat) : null;
  const winner = nextState.winnerId
    ? nextState.players.find((p) => p.id === nextState.winnerId) ?? null
    : null;
  const isFinished = nextState.status === 'finished' && winner !== null;
  const progress =
    events.length === 0
      ? 100
      : ((Math.min(index, lastIndex) + 1) / events.length) * 100;

  const goPrev = () => {
    setPlaying(false);
    setIndex((i) => Math.max(0, i - 1));
  };
  const goNext = () => {
    setPlaying(false);
    setIndex((i) => Math.min(lastIndex, i + 1));
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (index >= lastIndex) {
      setIndex(0);
      setCopyState('idle');
    }
    setPlaying(true);
  };
  const skipToEnd = () => {
    setPlaying(false);
    setIndex(lastIndex);
  };
  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    setCopyState(ok ? 'copied' : 'error');
  };

  return (
    <div
      className="relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-hidden px-3"
      style={{
        paddingTop: 'calc(0.6rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))',
        background:
          'radial-gradient(95% 42% at 8% 0%, #FFE9F0 0%, rgba(255,233,240,0) 62%), radial-gradient(95% 40% at 96% 6%, #E6F3FF 0%, rgba(230,243,255,0) 58%), radial-gradient(100% 45% at 50% 100%, #F1E8FF 0%, rgba(241,232,255,0) 55%), #FDF8F2',
      }}
    >
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-display text-[18px] font-bold text-[#43394A]">
          🎬 Ronda {before.round} · Replay
        </h1>
        <span className="shrink-0 rounded-full border-2 border-[#EADFD3] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-extrabold text-[#8B7C92]">
          {Math.min(index, lastIndex) + 1} / {Math.max(1, events.length)}
        </span>
      </header>

      <div className="mt-2">
        <ScoreStrip
          players={before.players}
          vpMap={vpMap}
          leaderId={leaderId}
          activeActorId={actor?.id}
        />
      </div>

      <main className="mt-1.5">
        <div className="mx-auto w-full max-w-[360px]">
          <HexBoard
            hexes={hexes}
            players={before.players}
            leaderId={leaderId}
            interactive={false}
            activeEvent={ev}
            pulseKey={index}
          />
        </div>
      </main>

      <section className="mt-1.5">
        <div className="flex min-h-[30px] items-center justify-between gap-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={phaseMeta.labelEs}
              initial={{ opacity: 0, scale: 0.85, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.18 }}
              className="inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-1 font-display text-[12px] font-semibold"
              style={{
                backgroundColor: phaseMeta.fill,
                borderColor: phaseMeta.border,
                color: phaseMeta.ink,
              }}
            >
              <span aria-hidden="true">{phaseMeta.emoji}</span> {phaseMeta.labelEs}
            </motion.span>
          </AnimatePresence>
          {isFinished ? (
            <span className="rounded-full border-2 border-[#B08CE8] bg-[#EFE4FF] px-2.5 py-1 text-[11px] font-extrabold text-[#5B3E8F]">
              🏁 Fin de la partida
            </span>
          ) : (
            isLast &&
            nextState.suddenDeath && (
              <span className="rounded-full border-2 border-[#E88CA5] bg-[#FFE4EC] px-2.5 py-1 text-[11px] font-extrabold text-[#8F3D56]">
                ⚔️ Muerte Súbita
              </span>
            )
          )}
        </div>

        {/* Event progress bar */}
        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[#EADFD3] bg-[#F3EAE1]">
          <motion.div
            className="h-full rounded-full"
            style={{ background: 'linear-gradient(90deg,#F59CB2,#B08CE8)' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>

        {/* Active narrative card */}
        <div className="relative mt-2 min-h-[92px] overflow-hidden rounded-3xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] p-3 shadow-[0_6px_16px_rgba(67,57,74,0.06)]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={ev ? ev.stepIndex : -1}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              {actor && actorKingdom ? (
                <div className="mb-1 flex items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 text-[10.5px] font-extrabold"
                    style={{
                      backgroundColor: actorKingdom.fill,
                      borderColor: actorKingdom.border,
                      color: actorKingdom.ink,
                    }}
                  >
                    {actorKingdom.crestEmoji} {actor.name}
                  </span>
                  {ev?.cardId && (
                    <span className="rounded-full border border-[#EADFD3] bg-[#FBF5EE] px-2 py-0.5 text-[10.5px] font-bold text-[#6F6276]">
                      🃏 carta
                    </span>
                  )}
                </div>
              ) : (
                <div className="mb-1">
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#EADFD3] bg-[#FBF5EE] px-2 py-0.5 text-[10.5px] font-extrabold text-[#6F6276]">
                    ✨ El reino
                  </span>
                </div>
              )}
              <p className="font-display text-[15.5px] font-semibold leading-snug text-[#43394A]">
                {ev ? ev.narrativeEs : `Ronda ${before.round} lista para revivir.`}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Replay controls */}
        <div className="mt-2.5 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={goPrev}
            disabled={index <= 0}
            aria-label="Anterior"
            className="flex h-12 items-center justify-center rounded-2xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] text-[#6F6276] transition active:translate-y-[2px] active:border-b-2 disabled:opacity-40 disabled:active:translate-y-0 disabled:active:border-b-4"
          >
            <ChevronLeft size={22} strokeWidth={3} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pausar' : isLast ? 'Repetir' : 'Reproducir'}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] font-display text-[14px] font-semibold text-white transition active:translate-y-[2px] active:border-b-2"
          >
            {playing ? (
              <Pause size={20} strokeWidth={3} fill="currentColor" />
            ) : (
              <Play size={20} strokeWidth={3} fill="currentColor" />
            )}
            <span>{playing ? 'Pausa' : isLast ? 'Repetir' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={isLast}
            aria-label="Siguiente"
            className="flex h-12 items-center justify-center rounded-2xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] text-[#6F6276] transition active:translate-y-[2px] active:border-b-2 disabled:opacity-40 disabled:active:translate-y-0 disabled:active:border-b-4"
          >
            <ChevronRight size={22} strokeWidth={3} />
          </button>
          <button
            type="button"
            onClick={skipToEnd}
            disabled={isLast}
            aria-label="Saltar al final"
            className="flex h-12 items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#B08CE8] bg-[#E5D4FF] font-display text-[12.5px] font-semibold text-[#5B3E8F] transition active:translate-y-[2px] active:border-b-2 disabled:opacity-40 disabled:active:translate-y-0 disabled:active:border-b-4"
          >
            <SkipForward size={17} strokeWidth={3} />
            <span>Final</span>
          </button>
        </div>

        {isLast && (
          <div ref={endRef} className="mt-3 space-y-3">
            {isFinished && winner ? (
              <VictoryPanel
                nextState={nextState}
                winner={winner}
                summaryEs={summaryEs}
                copyState={copyState}
                onCopy={handleCopy}
                onNewGame={onNewGame}
              />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                className="rounded-3xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] p-3 shadow-[0_8px_22px_rgba(67,57,74,0.07)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[18px] font-semibold text-[#43394A]">
                    🎉 ¡Ronda {before.round} resuelta!
                  </h2>
                  <span className="shrink-0 text-[11px] font-extrabold text-[#A99BAF]">
                    {nextState.suddenDeath ? '⚔️ Muerte Súbita' : `Ronda ${nextState.round}`}
                  </span>
                </div>
                <pre className="mt-2 max-h-[190px] overflow-y-auto whitespace-pre-wrap rounded-2xl border-2 border-[#EFE3D7] bg-[#FBF5EE] p-2.5 font-sans text-[12px] font-semibold leading-relaxed text-[#5F5266]">
                  {summaryEs}
                </pre>
                <div className="mt-2.5 space-y-2">
                  <CopyButton text={summaryEs} copyState={copyState} onCopy={handleCopy} />
                  <button
                    type="button"
                    onClick={onNextRound}
                    className="w-full rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-4 py-3.5 font-display text-[18px] font-semibold text-white shadow-[0_8px_18px_rgba(238,108,143,0.3)] transition active:translate-y-[2px] active:border-b-2"
                  >
                    {nextState.suddenDeath
                      ? '⚔️ Siguiente ronda (Muerte Súbita)'
                      : 'Siguiente Ronda'}
                  </button>
                </div>
                <p className="mt-2 text-center text-[11px] font-semibold text-[#A99BAF]">
                  Pasa el móvil cuando todos estén listos para la próxima ronda.
                </p>
              </motion.div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function hexesFromSnapshot(
  snapshot: readonly HexCell[] | undefined,
  fallback: Record<HexId, HexCell>,
): Record<HexId, HexCell> {
  if (!snapshot || snapshot.length === 0) return fallback;
  const map: Record<HexId, HexCell> = {};
  for (const cell of snapshot) map[cell.id] = cell;
  return map;
}
