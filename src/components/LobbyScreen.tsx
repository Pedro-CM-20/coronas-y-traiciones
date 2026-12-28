import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CASTLE_HEX_IDS,
  generateMap,
  type HexCell,
  type PlayerState,
} from '../engine';
import { CANVAS, getKingdom } from '../theme/pastel';
import { HexBoard } from './HexBoard';
import { OnboardingModal, markTutorialSeen } from './OnboardingModal';

export interface SeatConfig {
  name: string;
  isBot: boolean;
}

export const DEFAULT_SEATS: SeatConfig[] = [
  { name: 'Pedro', isBot: false },
  { name: 'Ana', isBot: true },
  { name: 'Luis', isBot: true },
  { name: 'Sofía', isBot: true },
];

interface LobbyScreenProps {
  seats: SeatConfig[];
  mapSeed: number;
  savedSummary?: string | null;
  onChangeSeats: (seats: SeatConfig[]) => void;
  onNewMap: () => void;
  onStart: () => void;
  onContinue?: () => void;
}

export function LobbyScreen({
  seats,
  mapSeed,
  savedSummary,
  onChangeSeats,
  onNewMap,
  onStart,
  onContinue,
}: LobbyScreenProps) {
  const preview = useMemo(() => {
    const cells = generateMap(mapSeed);
    const hexes: Record<string, HexCell> = {};
    for (const cell of cells) hexes[cell.id] = { ...cell };
    const players: PlayerState[] = seats.map((s, i) => {
      const castleId = CASTLE_HEX_IDS[i];
      if (hexes[castleId]) {
        hexes[castleId] = {
          ...hexes[castleId],
          ownerId: `preview-${i}`,
          castleOwnerId: `preview-${i}`,
        };
      }
      const k = getKingdom(i);
      return {
        id: `preview-${i}`,
        name: s.name.trim() || `Jugador ${i + 1}`,
        seat: i,
        color: k.border,
        crest: k.crestEs,
        vp: 0,
        hand: [],
      };
    });
    return { hexes, players };
  }, [mapSeed, seats]);

  const humanCount = seats.filter((s) => !s.isBot).length;
  const botCount = 4 - humanCount;
  const namesValid = seats.every((s) => s.name.trim().length > 0);
  const canStart = humanCount >= 1 && namesValid;
  const [showTutorial, setShowTutorial] = useState(false);

  const updateSeat = (index: number, patch: Partial<SeatConfig>) => {
    onChangeSeats(seats.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  return (
    <div
      className="relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-hidden px-4"
      style={{
        paddingTop: 'calc(1.25rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))',
        background:
          'radial-gradient(120% 55% at 12% 0%, #FFE7EE 0%, rgba(255,231,238,0) 60%), radial-gradient(110% 50% at 95% 10%, #E9F4FF 0%, rgba(233,244,255,0) 55%), radial-gradient(100% 45% at 50% 100%, #F2E9FF 0%, rgba(242,233,255,0) 60%), #FDF8F2',
      }}
    >
      {/* Hero */}
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="pt-1 text-center"
      >
        <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full border-2 border-b-4 border-[#E88CA5] bg-[#FFE4EC] text-3xl shadow-[0_8px_20px_rgba(232,140,165,0.25)]">
          👑
        </div>
        <h1
          className="font-display text-[32px] leading-[1.05] font-bold tracking-tight"
          style={{ color: CANVAS.ink }}
        >
          Coronas y Traiciones
        </h1>
        <p className="mx-auto mt-1.5 max-w-[300px] text-[13.5px] leading-snug font-semibold text-[#8B7C92]">
          Cuatro reinos pastel, un tablero y muchas traiciones bonitas. ¡Trama, saquea y gana la corona!
        </p>
      </motion.header>

      {/* Quick onboarding */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04 }}
        className="mt-4"
      >
        <button
          type="button"
          onClick={() => setShowTutorial(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#B08CE8] bg-[#E5D4FF] px-4 py-3 font-display text-[16px] font-semibold text-[#5B3E8F] shadow-[0_6px_14px_rgba(147,112,212,0.2)] transition active:translate-y-[2px] active:border-b-2"
        >
          <span aria-hidden="true">📖</span> Cómo jugar (30s)
        </button>
      </motion.section>

      {savedSummary && onContinue && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mt-4 rounded-3xl border-2 border-b-4 border-[#78C79B] bg-[#E7F8EE] p-3"
        >
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">💾</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-semibold text-[#2C6B49]">Partida guardada</p>
              <p className="truncate text-[12px] font-semibold text-[#4F7F64]">{savedSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onContinue}
            className="mt-2.5 w-full rounded-2xl border-2 border-b-4 border-[#58B182] bg-[#78C79B] px-4 py-3 font-display text-[17px] font-semibold text-white transition active:translate-y-[2px] active:border-b-2"
          >
            ▶ Continuar partida
          </button>
        </motion.section>
      )}

      {/* Seats */}
      <section className="mt-4 rounded-3xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9]/90 p-3 shadow-[0_8px_24px_rgba(67,57,74,0.06)]">
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="font-display text-[16px] font-semibold text-[#43394A]">Los 4 reinos</h2>
          <span className="text-[11.5px] font-bold text-[#9A8BA0]">Nombre y modo</span>
        </div>
        <div className="space-y-2">
          {seats.map((seat, i) => {
            const k = getKingdom(i);
            return (
              <div
                key={i}
                className="flex items-center gap-2 rounded-2xl border-2 p-1.5"
                style={{ backgroundColor: k.soft, borderColor: `${k.border}66` }}
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 text-base font-bold"
                  style={{ backgroundColor: k.fill, borderColor: k.border, color: k.ink }}
                  title={k.nameEs}
                  aria-label={`Asiento ${i + 1}: ${k.nameEs}`}
                >
                  {k.crestEmoji}
                </div>
                <input
                  type="text"
                  value={seat.name}
                  onChange={(e) => updateSeat(i, { name: e.target.value.slice(0, 14) })}
                  placeholder={`Jugador ${i + 1}`}
                  maxLength={14}
                  aria-label={`Nombre del asiento ${i + 1}`}
                  className="h-10 min-w-0 flex-1 rounded-xl border-2 border-[#EADFD3] bg-white px-2.5 text-base font-bold text-[#43394A] outline-none placeholder:text-[#B8AABD] focus:border-[#B08CE8]"
                />
                <div
                  className="flex shrink-0 rounded-xl border-2 border-[#EADFD3] bg-white p-0.5"
                  role="group"
                  aria-label={`Modo del asiento ${i + 1}`}
                >
                  <button
                    type="button"
                    aria-pressed={!seat.isBot}
                    onClick={() => updateSeat(i, { isBot: false })}
                    className="rounded-lg px-1.5 py-1.5 text-[11px] font-extrabold transition"
                    style={
                      !seat.isBot
                        ? { backgroundColor: k.fill, color: k.ink }
                        : { color: '#A99BAF' }
                    }
                  >
                    🧑 Humano
                  </button>
                  <button
                    type="button"
                    aria-pressed={seat.isBot}
                    onClick={() => updateSeat(i, { isBot: true })}
                    className="rounded-lg px-1.5 py-1.5 text-[11px] font-extrabold transition"
                    style={
                      seat.isBot
                        ? { backgroundColor: '#EDE4FB', color: '#5B3E8F' }
                        : { color: '#A99BAF' }
                    }
                  >
                    🤖 Bot
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-[11.5px] leading-snug font-semibold text-[#9A8BA0]">
          {humanCount === 0
            ? 'Elige al menos 1 Humano para poder jugar. (Los bots juegan solos si dejas alguno activo).'
            : botCount === 0
              ? '4 humanos: modo “pasa el móvil”, con cortina de privacidad entre turnos.'
              : `${humanCount} humano${humanCount === 1 ? '' : 's'} y ${botCount} bot${botCount === 1 ? '' : 's'} · los bots completan sus órdenes automáticamente.`}
        </p>
      </section>

      {/* Map preview */}
      <section className="mt-4 rounded-3xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9]/90 p-3 shadow-[0_8px_24px_rgba(67,57,74,0.06)]">
        <div className="mb-1 flex items-center justify-between gap-2 px-1">
          <h2 className="font-display text-[16px] font-semibold text-[#43394A]">Mapa del reino</h2>
          <button
            type="button"
            onClick={onNewMap}
            className="rounded-xl border-2 border-b-4 border-[#7EB8E8] bg-[#CDE8FF] px-3 py-1.5 text-[12.5px] font-extrabold text-[#2D608C] transition active:translate-y-[2px] active:border-b-2"
          >
            🎲 Nuevo mapa
          </button>
        </div>
        <div
          className="mx-auto mt-1 max-w-[272px] rounded-2xl px-1 py-1"
          style={{
            background:
              'radial-gradient(70% 70% at 50% 40%, #FFFFFF 0%, rgba(255,255,255,0) 100%)',
          }}
        >
          <HexBoard
            hexes={preview.hexes}
            players={preview.players}
            interactive={false}
            leaderId={null}
          />
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#8B7C92]">
          <span>🏰 Castillo</span>
          <span>💎 Santuario</span>
          <span>🗼 Torre</span>
          <span>⛏️ Mina</span>
          <span>⛰️ Montaña</span>
        </div>
      </section>

      {/* Start CTA */}
      <div className="mt-4">
        <button
          type="button"
          disabled={!canStart}
          onClick={onStart}
          className="w-full rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-5 py-[15px] font-display text-[19px] font-semibold text-white shadow-[0_10px_22px_rgba(238,108,143,0.3)] transition active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:border-[#D9CEC4] disabled:bg-[#E9DFD6] disabled:text-[#A395A8] disabled:shadow-none"
        >
          ✨ Empezar partida
        </button>
        {!namesValid && (
          <p className="mt-2 text-center text-[12px] font-bold text-[#8F3D56]">
            Ponle nombre a los cuatro reinos para empezar.
          </p>
        )}
        <p className="mt-2.5 text-center text-[11px] font-semibold text-[#A99BAF]">
          Partida local guardada en este dispositivo · Sin instalar nada
        </p>
      </div>

      {showTutorial && (
        <OnboardingModal
          onClose={() => {
            markTutorialSeen();
            setShowTutorial(false);
          }}
        />
      )}
    </div>
  );
}
