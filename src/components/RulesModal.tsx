import { motion, AnimatePresence } from 'framer-motion';

export interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#322638]/50 p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="max-h-[88dvh] w-full max-w-[390px] overflow-y-auto rounded-[26px] border-[3px] border-[#4A3B4C] bg-[#FFF8F0] p-4 shadow-[0_8px_0_#4A3B4C,0_16px_32px_rgba(40,28,44,0.3)]"
            initial={{ scale: 0.92, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#4A3B4C]">
                📖 Cómo jugar (10 seg)
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border-2 border-[#4A3B4C] bg-[#F5ECE0] px-2.5 py-1 text-xs font-extrabold text-[#4A3B4C]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5 text-[13px] font-semibold text-[#4A3B4C]">
              <div className="rounded-2xl border-2 border-[#E8C882] bg-[#FFF4D4] p-2.5">
                <div className="font-display text-sm font-bold text-[#7A5915]">
                  🏆 Objetivo: 10 Puntos (PV)
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[#6E541E]">
                  Cada hex propio = <strong>1 PV</strong> · Castillo = <strong>+1 PV</strong> ·{' '}
                  Ejército Más Grande (8+ tropas) = <strong>+2 PV</strong>.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-[#8AB88A] bg-[#E8F4E5] p-2.5">
                <div className="font-display text-sm font-bold text-[#2C6B49]">
                  🎲 2d6 y El Ladrón
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[#2E573E]">
                  Al tirar 2 dados producen tus casillas con ese número (<strong>+2</strong> si hay
                  Castillo). Si sale <strong>7</strong>, mueves al Ladrón: bloquea ese hex y roba
                  1 recurso al dueño.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-[#AD9BC6] bg-[#F2ECFA] p-2.5">
                <div className="font-display text-sm font-bold text-[#5B3E8F]">
                  🏗️ Costes y Banco
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1.5 text-center text-[11px] font-extrabold">
                  <div className="rounded-xl border border-[#AD9BC6] bg-white/80 px-1.5 py-1">
                    ⚔️ +1 Tropa
                    <div className="text-[#5B3E8F]">1🪵 1🌾</div>
                  </div>
                  <div className="rounded-xl border border-[#AD9BC6] bg-white/80 px-1.5 py-1">
                    🏰 Castillo
                    <div className="text-[#5B3E8F]">2🪵 2⛏️</div>
                  </div>
                  <div className="rounded-xl border border-[#AD9BC6] bg-white/80 px-1.5 py-1">
                    ⚖️ Banco
                    <div className="text-[#5B3E8F]">3 iguales → 1</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#E88CA5] bg-[#FFF0F4] p-2.5">
                <div className="font-display text-sm font-bold text-[#8F3D56]">
                  ⚔️ Batallas estilo Risk
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[#733246]">
                  Toca una casilla tuya con <strong>2+ tropas</strong> y luego una vecina para
                  expandirte o atacar. El <strong>defensor gana empates</strong> y su{' '}
                  <strong>Castillo suma +1</strong> al dado más alto.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="font-display mt-4 w-full rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-2.5 text-base font-bold text-[#1A4730] active:translate-y-0.5 active:border-b-[2px]"
            >
              ¡Entendido, a jugar!
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
