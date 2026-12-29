import { motion, AnimatePresence } from 'framer-motion';
import type { BattleVolley, HexCell, PlayerState } from '../engine/types';
import { getKingdomPalette, INK } from '../theme/island';
import { DieFace } from './IslandArt';

export interface BattleDrawerProps {
  open: boolean;
  fromCell: HexCell | null;
  toCell: HexCell | null;
  attacker: PlayerState | null;
  defender: PlayerState | null;
  lastVolley: BattleVolley | null;
  rolling: boolean;
  conquered: boolean;
  onRollOnce: () => void;
  onResolveAll: () => void;
  onClose: () => void;
}

export function BattleDrawer({
  open,
  fromCell,
  toCell,
  attacker,
  defender,
  lastVolley,
  rolling,
  conquered,
  onRollOnce,
  onResolveAll,
  onClose,
}: BattleDrawerProps) {
  const canFight = !!fromCell && !!toCell && !conquered && fromCell.troops >= 2 && toCell.troops >= 1;
  const attPal = attacker ? getKingdomPalette(attacker.seat) : null;
  const defPal = defender ? getKingdomPalette(defender.seat) : null;

  const pairs = lastVolley
    ? Math.min(lastVolley.attackerDice.length, lastVolley.defenderDice.length)
    : 0;

  return (
    <AnimatePresence>
      {open && fromCell && toCell && attacker && defender && attPal && defPal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#322638]/45 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="w-full max-w-[410px] rounded-[26px] border-[3px] border-[#4A3B4C] bg-[#FFF8F0] p-4 shadow-[0_8px_0_#4A3B4C,0_16px_32px_rgba(40,28,44,0.3)]"
            initial={{ y: 90, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 70, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#4A3B4C]">
                {conquered ? '🎉 ¡Territorio Conquistado!' : '⚔️ Batalla de Dados'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border-2 border-[#4A3B4C] bg-[#F5ECE0] px-2.5 py-1 text-xs font-extrabold text-[#4A3B4C] active:translate-y-0.5"
              >
                Cerrar
              </button>
            </div>

            {/* Attacker vs Defender cards */}
            <div className="mb-3 grid grid-cols-2 gap-2.5">
              <div
                className="rounded-2xl border-2 p-2.5 text-center"
                style={{
                  backgroundColor: attPal.badgeBg,
                  borderColor: attPal.border,
                  color: attPal.ink,
                }}
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wide opacity-80">
                  Atacante
                </div>
                <div className="font-display truncate text-base font-bold">{attacker.name}</div>
                <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-current/25 bg-white/80 px-2.5 py-0.5 text-sm font-extrabold">
                  ⚔️ {fromCell.troops}
                </div>
              </div>

              <div
                className="rounded-2xl border-2 p-2.5 text-center"
                style={{
                  backgroundColor: defPal.badgeBg,
                  borderColor: defPal.border,
                  color: defPal.ink,
                }}
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wide opacity-80">
                  Defensor
                </div>
                <div className="font-display truncate text-base font-bold">{defender.name}</div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                  <span className="inline-flex items-center gap-1 rounded-full border border-current/25 bg-white/80 px-2.5 py-0.5 text-sm font-extrabold">
                    ⚔️ {conquered ? 0 : toCell.troops}
                  </span>
                  {toCell.hasCastle && (
                    <span className="rounded-full border border-[#8E774C] bg-[#FFF2C9] px-1.5 py-0.5 text-[10px] font-extrabold text-[#6E541E]">
                      🏰 +1 Defensa
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Volley dice comparison */}
            <div className="mb-3.5 rounded-2xl border-2 border-[#D8C5B0] bg-[#F7EEE2] p-3">
              {lastVolley ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-[11px] font-extrabold text-[#8F3D56]">
                        Ataque {lastVolley.attackerLosses > 0 ? `(-${lastVolley.attackerLosses} ⚔️)` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {lastVolley.attackerDice.map((val, idx) => {
                          const compared = idx < pairs;
                          const won = compared && val > lastVolley.defenderDice[idx];
                          return (
                            <motion.div
                              key={`att-${idx}-${val}-${rolling ? 'r' : 's'}`}
                              initial={{ rotate: -18, scale: 0.78 }}
                              animate={{ rotate: 0, scale: 1 }}
                              transition={{ duration: 0.22 }}
                            >
                              <DieFace
                                value={val}
                                tone="attacker"
                                size={42}
                                highlight={compared ? (won ? 'win' : 'lose') : 'none'}
                              />
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="font-display text-sm font-extrabold text-[#6E5B70]">VS</div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-extrabold text-[#2D608C]">
                        Defensa {lastVolley.defenderLosses > 0 ? `(-${lastVolley.defenderLosses} ⚔️)` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {lastVolley.defenderDice.map((val, idx) => {
                          const compared = idx < pairs;
                          const won = compared && val >= lastVolley.attackerDice[idx];
                          return (
                            <motion.div
                              key={`def-${idx}-${val}-${rolling ? 'r' : 's'}`}
                              initial={{ rotate: 18, scale: 0.78 }}
                              animate={{ rotate: 0, scale: 1 }}
                              transition={{ duration: 0.22 }}
                            >
                              <DieFace
                                value={val}
                                tone="defender"
                                size={42}
                                highlight={compared ? (won ? 'win' : 'lose') : 'none'}
                              />
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <p className="text-center text-xs font-bold" style={{ color: INK }}>
                    Empate gana defensa
                    {lastVolley.defenderCastleBonus ? ' · 🏰 +1 al dado mayor de defensa' : ''}
                  </p>
                </div>
              ) : (
                <div className="py-2 text-center text-sm font-bold text-[#6C5B70]">
                  Ataca con hasta <span className="text-[#C7475E]">{Math.min(3, Math.max(0, fromCell.troops - 1))} dados</span>{' '}
                  contra <span className="text-[#2D608C]">{Math.min(2, Math.max(0, toCell.troops))} dados</span>.
                  <div className="mt-1 text-xs opacity-80">Empates ganan los defensores.</div>
                </div>
              )}
            </div>

            {/* Actions */}
            {conquered ? (
              <button
                type="button"
                onClick={onClose}
                className="font-display w-full rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-3 text-base font-bold text-[#1A4730] active:translate-y-0.5 active:border-b-[2px]"
              >
                🎉 ¡Genial! Continuar
              </button>
            ) : canFight ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={rolling}
                    onClick={onRollOnce}
                    className="font-display rounded-2xl border-2 border-[#7D2838] border-b-[5px] bg-[#FF8B9C] py-2.5 text-sm font-bold text-[#5A1925] active:translate-y-0.5 active:border-b-[2px] disabled:opacity-60"
                  >
                    🎲 Lanzar Dados
                  </button>
                  <button
                    type="button"
                    disabled={rolling}
                    onClick={onResolveAll}
                    className="font-display rounded-2xl border-2 border-[#8F6519] border-b-[5px] bg-[#FFD36E] py-2.5 text-sm font-bold text-[#573B07] active:translate-y-0.5 active:border-b-[2px] disabled:opacity-60"
                  >
                    ⚡ Batalla Rápida
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl border-2 border-[#C8B8A6] border-b-[4px] bg-[#EFE4D6] py-2 text-xs font-extrabold text-[#594A5C] active:translate-y-0.5 active:border-b-[2px]"
                >
                  🏳️ Retirarse
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-center">
                <p className="text-sm font-bold text-[#7A3548]">
                  Te quedan solo 1 tropa aquí. No puedes seguir atacando desde esta casilla.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-display w-full rounded-2xl border-2 border-[#4A3B4C] border-b-[5px] bg-[#EFE4D6] py-2.5 text-sm font-bold text-[#4A3B4C] active:translate-y-0.5 active:border-b-[2px]"
                >
                  Volver al tablero
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
