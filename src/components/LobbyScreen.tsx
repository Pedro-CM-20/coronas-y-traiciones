import { getKingdomPalette } from '../theme/island';
import { WoodCornerRivet, WoodGrainOverlay } from './IslandArt';

export interface PlayerSlotConfig {
  id: string;
  name: string;
  seat: number;
  isBot: boolean;
}

export interface LobbyScreenProps {
  slots: PlayerSlotConfig[];
  hasSavedGame: boolean;
  onUpdateSlot: (seat: number, patch: Partial<Pick<PlayerSlotConfig, 'name' | 'isBot'>>) => void;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenRules: () => void;
}

export function LobbyScreen({
  slots,
  hasSavedGame,
  onUpdateSlot,
  onStartNew,
  onContinue,
  onOpenRules,
}: LobbyScreenProps) {
  const humanCount = slots.filter((s) => !s.isBot).length;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
      {/* Title plaque */}
      <div className="mb-4 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#8F6519] bg-[#FFF4D4] px-3 py-0.5 text-xs font-extrabold text-[#7A5915] shadow-[0_2px_0_#C89F49]">
          <span>🏝️ Catan × Risk</span>
        </div>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#4A3B4C]">
          Isla de Conquista
        </h1>
        <p className="mt-1 text-sm font-semibold text-[#6E5B70]">
          Reúne recursos, levanta castillos y conquista la isla
        </p>
      </div>

      {/* Honey-oak wooden framed card */}
      <div
        className="relative rounded-[26px] border-[3px] border-[#6E4725] p-2.5 shadow-[0_7px_0_#7B502B,0_14px_26px_rgba(74,59,76,0.2)]"
        style={{
          background: 'linear-gradient(155deg, #E2B37D 0%, #C78E53 52%, #A66E3A 100%)',
        }}
      >
        <WoodGrainOverlay />
        <WoodCornerRivet className="top-1.5 left-1.5" />
        <WoodCornerRivet className="top-1.5 right-1.5" />
        <WoodCornerRivet className="bottom-1.5 left-1.5" />
        <WoodCornerRivet className="bottom-1.5 right-1.5" />

        <div className="relative rounded-[18px] border-2 border-[#B5895A] bg-[#FFF8F0] p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#4A3B4C]">
              Los 4 Reinos
            </h2>
            <span className="rounded-full bg-[#F3E8D8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#6E5B70]">
              {humanCount} {humanCount === 1 ? 'Humano' : 'Humanos'}
            </span>
          </div>

          <div className="space-y-2">
            {slots.map((slot) => {
              const pal = getKingdomPalette(slot.seat);
              return (
                <div
                  key={slot.id}
                  className="flex items-center gap-2 rounded-2xl border-2 p-2"
                  style={{
                    backgroundColor: pal.badgeBg,
                    borderColor: pal.border,
                  }}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border-2"
                    style={{
                      backgroundColor: pal.fill,
                      borderColor: pal.ink,
                    }}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={slot.name}
                    maxLength={14}
                    aria-label={`Nombre del reino ${pal.name}`}
                    onChange={(e) => onUpdateSlot(slot.seat, { name: e.target.value })}
                    className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white/90 px-2.5 py-1.5 text-sm font-bold text-[#4A3B4C] outline-none focus:border-[#4A3B4C]"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateSlot(slot.seat, { isBot: !slot.isBot })}
                    className="shrink-0 rounded-xl border-2 border-b-[3px] px-2.5 py-1 text-xs font-extrabold transition active:translate-y-0.5"
                    style={{
                      backgroundColor: slot.isBot ? '#EDE4F7' : '#FFFFFF',
                      borderColor: slot.isBot ? '#9B84BA' : pal.ink,
                      color: slot.isBot ? '#5A4678' : pal.ink,
                    }}
                  >
                    {slot.isBot ? '🤖 Bot' : '🧑 Humano'}
                  </button>
                </div>
              );
            })}
          </div>

          {humanCount === 0 && (
            <p className="mt-2.5 rounded-xl border border-[#E8A98A] bg-[#FFF1EA] px-2.5 py-1.5 text-center text-xs font-bold text-[#8A4123]">
              Pon al menos 1 Humano para jugar (si no, verás a los bots).
            </p>
          )}

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={onStartNew}
              className="font-display w-full rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-3 text-lg font-bold text-[#1A4730] shadow-sm active:translate-y-0.5 active:border-b-[2px]"
            >
              🎲 ¡Empezar Partida!
            </button>

            {hasSavedGame && (
              <button
                type="button"
                onClick={onContinue}
                className="font-display w-full rounded-2xl border-2 border-[#2D608C] border-b-[5px] bg-[#9FD2FF] py-2.5 text-base font-bold text-[#1F4566] active:translate-y-0.5 active:border-b-[2px]"
              >
                ▶ Continuar
              </button>
            )}

            <button
              type="button"
              onClick={onOpenRules}
              className="w-full rounded-2xl border-2 border-[#C8B296] border-b-[4px] bg-[#F5E9D6] py-2 text-sm font-extrabold text-[#5E4A36] active:translate-y-0.5 active:border-b-[2px]"
            >
              📖 ¿Cómo se juega? (10 seg)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
