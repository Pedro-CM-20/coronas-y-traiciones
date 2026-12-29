import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { TOKEN_ORDER } from '../engine/game';
import { TABLETOP_COLORS, TOKEN_THEMES } from '../theme/tabletop';
import { TokenIcon } from './DioramaArt';

const RULES_SEEN_KEY = 'botin_rules_seen_v2';

export function hasSeenRules(): boolean {
  try {
    return window.localStorage.getItem(RULES_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markRulesSeen(): void {
  try {
    window.localStorage.setItem(RULES_SEEN_KEY, '1');
  } catch {
    // ignore storage failures
  }
}

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  const handleClose = () => {
    markRulesSeen();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A3B4C]/45 p-3 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="relative max-h-[88dvh] w-full max-w-[400px] overflow-y-auto rounded-[26px] border-2 border-[#4A3B4C] border-b-[6px] border-b-[#8F6039] p-2.5 shadow-[0_18px_40px_rgba(74,59,76,0.35)]"
            style={{
              background: `linear-gradient(155deg, ${TABLETOP_COLORS.woodLight} 0%, ${TABLETOP_COLORS.woodMid} 55%, ${TABLETOP_COLORS.woodDark} 100%)`,
            }}
            initial={{ scale: 0.94, y: 16, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Cómo se juega en 10 segundos"
          >
            <div
              className="rounded-[18px] border-2 border-[#8F6039]/45 p-3.5"
              style={{ backgroundColor: TABLETOP_COLORS.felt }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full border border-[#D9A736] bg-[#FFE89E] px-2 py-0.5 text-[10px] font-extrabold text-[#5A410E]">
                    ⏱️ 10 segundos
                  </span>
                  <h2 className="mt-1 font-display text-xl font-bold leading-tight text-[#4A3B4C]">
                    ¿Cómo se juega?
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Cerrar reglas"
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#4A3B4C] bg-[#FFF8EE] text-[#4A3B4C] active:translate-y-[1px]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 3 quick bullets */}
              <div className="mt-3 space-y-2 text-[12.5px] font-semibold leading-snug text-[#4A3B4C]">
                <div className="rounded-2xl border-2 border-[#E2D4C0] bg-[#FFFDF8] p-2.5">
                  <p>
                    <b>🎯 Gana</b> quien tenga más monedas 🪙 tras <b>6 rondas</b> (o llegue a{' '}
                    <b>25 🪙</b>). Cada gema 💎 vale <b>+3 🪙</b> y desempata.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#E2D4C0] bg-[#FFFDF8] p-2.5">
                  <p>
                    <b>👆 Tu turno (2 toques):</b> toca <b>1 lugar</b> del mapa + <b>1 ficha</b> en
                    secreto. ¡Todos revelan a la vez!
                  </p>
                  <p className="mt-1 text-[11.5px] text-[#6F5E72]">
                    Si nadie cobra un lugar, suma <b>+2 🪙 Acum.</b> la siguiente ronda. La ficha que
                    uses <b>descansa 1 ronda</b> (mira arriba qué ficha descansa cada rival).
                  </p>
                </div>
              </div>

              {/* All 5 tokens clearly explained */}
              <div className="mt-3 rounded-2xl border-2 border-dashed border-[#D6C7B2] bg-[#FAF4EA] p-2.5">
                <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[#8C7A6B]">
                  Las 5 fichas de madera
                </p>
                <div className="space-y-1.5">
                  {TOKEN_ORDER.map((tId) => {
                    const t = TOKEN_THEMES[tId];
                    return (
                      <div key={tId} className="flex items-start gap-2 text-[11.5px] leading-snug">
                        <span
                          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#4A3B4C]"
                          style={{ backgroundColor: t.face }}
                        >
                          <TokenIcon token={tId} className="h-4 w-4" />
                        </span>
                        <div>
                          <span className="font-extrabold text-[#4A3B4C]">{t.nameEs}: </span>
                          <span className="font-semibold text-[#5E4E62]">{t.shortRuleEs}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="mt-3.5 w-full rounded-2xl border-2 border-[#4A3B4C] border-b-[5px] border-b-[#B87D1E] bg-[#FFD86B] px-4 py-2.5 font-display text-base font-bold text-[#4A3B4C] transition-transform active:translate-y-[2px]"
              >
                ¡Entendido, a jugar! 🎲
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
