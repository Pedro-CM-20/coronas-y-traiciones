import { useState } from 'react';
import { motion } from 'framer-motion';

export const TUTORIAL_SEEN_KEY = 'coronas_tutorial_seen_v1';

export function markTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
  } catch {
    // Storage unavailable: the tutorial simply shows again next time.
  }
}

export function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

const TERRAIN_CARDS = [
  { emoji: '🏰', title: 'Castillo', text: 'Tu base. No se captura.' },
  { emoji: '💎', title: 'Santuario', text: '+1 👑 por ronda si lo controlas.' },
  { emoji: '⛏️', title: 'Mina', text: '+1 carta extra al final de la ronda.' },
  { emoji: '🗼', title: 'Torre', text: '+1 defensa para su dueño.' },
  { emoji: '🃏', title: 'Cartas de Intriga', text: 'Opcionales: sabotea a tus rivales.' },
];

export function OnboardingModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === 2;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#43394A]/40 px-3 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cómo jugar en 30 segundos"
    >
      <motion.div
        className="w-full max-w-[400px] rounded-3xl border-2 border-b-4 border-[#EADFD3] bg-[#FFFDF9] p-4 shadow-[0_14px_34px_rgba(67,57,74,0.22)]"
        initial={{ opacity: 0, scale: 0.92, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      >
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.22 }}
          className="min-h-[190px]"
        >
          {step === 0 && (
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[#43394A]">
                🎯 Tu objetivo
              </h2>
              <p className="mt-2 text-[13px] font-semibold leading-snug text-[#5F5266]">
                Gana al final de una ronda con <b>12 Coronas 👑</b> o controlando{' '}
                <b>3 Santuarios 💎</b> a la vez.
              </p>
              <p className="mt-2 text-[13px] font-semibold leading-snug text-[#5F5266]">
                Todos enviamos órdenes <b>en secreto</b> al mismo tiempo… ¡y luego
                ves cómo ocurrió todo en el <b>replay</b>! 🎬
              </p>
            </div>
          )}
          {step === 1 && (
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[#43394A]">
                👆 Tu turno en 2 toques
              </h2>
              <div className="mt-2 space-y-1.5 text-[13px] font-semibold leading-snug text-[#5F5266]">
                <p>
                  <b>1.</b> Toca una orden, como <b>⚔️ Avanzar</b>.
                </p>
                <p>
                  <b>2.</b> Toca un hex que <b>brilla</b> en el mapa. ✨
                </p>
                <p>
                  Tienes <b>2 órdenes</b> por ronda. ¡Toca el mismo hex dos veces para
                  un <b>Doble Avance ×2</b> y vencer las defensas enemigas! 💪
                </p>
              </div>
            </div>
          )}
          {step === 2 && (
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[#43394A]">
                🏞️ Mapa y Cartas
              </h2>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                {TERRAIN_CARDS.map((c) => (
                  <div
                    key={c.title}
                    className="flex items-center gap-2 rounded-2xl border-2 border-[#F0DCC8] bg-[#FFF6EA] px-2.5 py-1.5"
                  >
                    <span className="text-[18px] leading-none" aria-hidden="true">
                      {c.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-[12.5px] font-semibold text-[#8A5A1E]">
                        {c.title}
                      </p>
                      <p className="text-[11.5px] font-semibold leading-snug text-[#6F6276]">
                        {c.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Ir a la guía ${i + 1}`}
              onClick={() => setStep(i)}
              className={`h-2.5 rounded-full transition ${
                i === step ? 'w-4 bg-[#8E6FCB]' : 'w-2.5 bg-[#EADFD3]'
              }`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-[#EADFD3] bg-[#FBF5EE] px-3 py-2 text-[12.5px] font-extrabold text-[#6F6276] transition active:translate-y-[1px] active:border-b-2"
          >
            Saltar
          </button>
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="rounded-xl border-2 border-b-4 border-[#7EB8E8] bg-[#CDE8FF] px-3 py-2 font-display text-[13.5px] font-semibold text-[#2D608C] transition active:translate-y-[1px] active:border-b-2"
            >
              ← Anterior
            </button>
          ) : (
            <span className="text-[11.5px] font-bold text-[#A99BAF]">Guía 1/3 · 30s ⏱️</span>
          )}
          {last ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-4 py-2 font-display text-[14px] font-semibold text-white shadow-[0_6px_14px_rgba(238,108,143,0.28)] transition active:translate-y-[1px] active:border-b-2"
            >
              ¡Entendido, a jugar! 🎮
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="rounded-2xl border-2 border-b-4 border-[#C74D70] bg-[#EE6C8F] px-4 py-2 font-display text-[14px] font-semibold text-white shadow-[0_6px_14px_rgba(238,108,143,0.28)] transition active:translate-y-[1px] active:border-b-2"
            >
              Siguiente →
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}