import React, { useState } from 'react';
import {
  Banknote,
  Car,
  Crosshair,
  Heart,
  MapPin,
  Play,
  RotateCcw,
  ShieldAlert,
  Swords,
  Trophy,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CHARACTER_PORTRAIT_URL,
  FOOD_MENU_ITEMS,
  FoodItemId,
  HudSnapshot,
  MAX_PLAYER_HEALTH_CAP,
} from '../game/types';

interface StartOverlayProps {
  bestScore: number;
  money: number;
  onStart: () => void;
}

export const StartOverlay: React.FC<StartOverlayProps> = ({ bestScore, money, onStart }) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-start p-4 sm:p-10 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-md rounded-xl bg-[#0b0f17]/92 border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-4">
          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-lg overflow-hidden border-2 border-amber-400/70 shrink-0 bg-slate-800">
            <img
              src={CHARACTER_PORTRAIT_URL}
              alt="Главный герой в ушанке"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Локация: Дыбенко · 3D Шутер</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-white leading-tight mt-0.5">
              Ушанка Драйв 3D
            </h1>
            <div className="mt-1 flex items-center gap-3 text-xs text-slate-300 font-mono-num">
              <span className="flex items-center gap-1 text-emerald-400 font-bold">
                <Banknote className="w-3.5 h-3.5" />
                {money.toLocaleString('ru-RU')} ₽
              </span>
              {bestScore > 0 && (
                <span className="flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {bestScore}
                </span>
              )}
            </div>
          </div>
        </div>

        <p className="mt-3.5 text-sm text-slate-300 leading-relaxed">
          Гуляй и катайся по району Дыбенко. Заходи в <strong className="text-emerald-400">«Вкусно — и точка»</strong>,
          чтобы купить еду и увеличить лимит здоровья, или отправляйся в здание боя за деньгами.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5 text-xs text-slate-300">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              <span>Пешком / Сенсор</span>
            </div>
            <div>WASD / Джойстик — бег</div>
            <div>Tab — оружие (на ПК)</div>
            <div>Мышь / Свайп — обзор</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <Car className="w-3.5 h-3.5 text-amber-400" />
              <span>За рулём</span>
            </div>
            <div>F / «В авто» — сесть в машину</div>
            <div>Shift / N2O — нитро</div>
            <div>Space / Дрифт — ручник</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="mt-5 w-full flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-display text-lg tracking-wide transition-colors cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Войти в Дыбенко</span>
        </button>
      </div>
    </div>
  );
};

interface AttackModeConfirmOverlayProps {
  onConfirm: () => void;
  onDecline: () => void;
}

export const AttackModeConfirmOverlay: React.FC<AttackModeConfirmOverlayProps> = ({
  onConfirm,
  onDecline,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-xl bg-[#0b0f17]/96 border border-red-500/45 p-6 shadow-2xl text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div className="mt-3 text-xs font-semibold text-amber-400">
          Здание «Режим атаки» · Дыбенко
        </div>

        <h2 className="font-display text-2xl text-white mt-1 leading-snug">
          Вы точно хотите войти в Режим атаки?
        </h2>

        <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
          На улицах Дыбенко начнутся волны врагов. С врагов и за зачистку волн падают деньги —
          нажми <strong className="text-emerald-400">T</strong> в любой момент, чтобы выйти и забрать добычу.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onDecline}
            className="flex-1 py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
          >
            Нет, остаться
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            <span>Да, войти в бой</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseOverlayProps {
  hud: HudSnapshot;
  onResume: () => void;
  onReturnNormal: () => void;
  onRestart: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  hud,
  onResume,
  onReturnNormal,
  onRestart,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-sm rounded-xl bg-[#0b0f17]/95 border border-white/15 p-6 shadow-2xl text-center">
        <div className="text-xs text-amber-400 font-medium">
          Дыбенко · {hud.gameMode === 'attack' ? 'Режим атаки' : 'Обычный режим'}
        </div>
        <h2 className="font-display text-2xl text-white mt-1">Пауза</h2>
        {hud.gameMode === 'attack' && (
          <div className="mt-2 flex items-center justify-center gap-3 text-sm text-slate-300 font-mono-num">
            <span>Волна {hud.wave}</span>
            <span className="text-slate-600">·</span>
            <span>Счёт {hud.score}</span>
            <span className="text-slate-600">·</span>
            <span>Убито {hud.kills}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Продолжить</span>
          </button>

          {hud.gameMode === 'attack' && (
            <button
              type="button"
              onClick={onReturnNormal}
              className="w-full py-2.5 px-5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              Выйти с деньгами (T){hud.runMoney > 0 ? ` +${hud.runMoney} ₽` : ''}
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Начать заново (Дыбенко)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverOverlayProps {
  hud: HudSnapshot;
  onRestartAttack: () => void;
  onReturnNormal: () => void;
}

export const GameOverOverlay: React.FC<GameOverOverlayProps> = ({
  hud,
  onRestartAttack,
  onReturnNormal,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-xl bg-[#0b0f17]/95 border border-red-500/30 p-6 shadow-2xl text-center">
        <div className="w-20 h-20 mx-auto rounded-lg overflow-hidden border-2 border-red-500/60 bg-slate-800">
          <img
            src={CHARACTER_PORTRAIT_URL}
            alt="Портрет героя"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
        </div>

        <h2 className="font-display text-3xl text-red-400 mt-4">Потрачено</h2>
        <p className="text-sm text-slate-300 mt-1">
          Герой в ушанке выстоял в Дыбенко до волны {hud.wave}.
          {hud.runMoney > 0 && (
            <span className="block text-red-300 text-xs mt-1">
              Невынесенная добыча потеряна: {hud.runMoney.toLocaleString('ru-RU')} ₽
            </span>
          )}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-3 font-mono-num">
          <div>
            <div className="text-[11px] text-slate-400">Кошелёк</div>
            <div className="text-xl font-bold text-emerald-400">{hud.money.toLocaleString('ru-RU')} ₽</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Рекорд</div>
            <div className="text-xl font-bold text-amber-400">{hud.bestScore}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Убито</div>
            <div className="text-xl font-bold text-white">{hud.kills}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestartAttack}
            className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base tracking-wide transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Повторить Режим атаки</span>
          </button>

          <button
            type="button"
            onClick={onReturnNormal}
            className="w-full py-2.5 px-5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
          >
            Вернуться в Обычный режим (Дыбенко)
          </button>
        </div>
      </div>
    </div>
  );
};

interface RestaurantMenuOverlayProps {
  hud: HudSnapshot;
  onBuy: (id: FoodItemId) => { ok: boolean; message: string };
  onClose: () => void;
}

export const RestaurantMenuOverlay: React.FC<RestaurantMenuOverlayProps> = ({
  hud,
  onBuy,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const capPct = Math.min(100, Math.round((hud.maxHealth / MAX_PLAYER_HEALTH_CAP) * 100));

  const handleOrder = (id: FoodItemId) => {
    const res = onBuy(id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-lg rounded-xl bg-[#0b1812] border border-emerald-500/35 p-5 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#14532d] border border-orange-500/50 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="text-xs text-orange-400 font-medium">
                Касса · Район Дыбенко
              </div>
              <h2 className="font-display text-xl sm:text-2xl text-white leading-tight">
                Вкусно — и точка
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть меню"
            className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player Wallet & Health Limit Summary */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 font-mono-num">
            <Banknote className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-slate-300">Кошелёк:</span>
            <strong className="text-emerald-400 text-base">
              {hud.money.toLocaleString('ru-RU')} ₽
            </strong>
          </div>

          <div className="flex items-center gap-2 font-mono-num">
            <Heart className="w-4 h-4 text-red-400 shrink-0" />
            <span className="text-slate-300">Лимит HP:</span>
            <strong className="text-white">
              {hud.health} / {hud.maxHealth}
            </strong>
            <span className="text-xs text-slate-400">(макс {MAX_PLAYER_HEALTH_CAP})</span>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full bg-white/10 rounded-sm overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-150"
            style={{ width: `${capPct}%` }}
          />
        </div>

        {/* Menu Items */}
        <div className="mt-4 space-y-2.5">
          {FOOD_MENU_ITEMS.map((item) => {
            const canAfford = hud.money >= item.price;
            const atFullCap = hud.maxHealth >= MAX_PLAYER_HEALTH_CAP && hud.health >= hud.maxHealth;
            const disabled = !canAfford || atFullCap;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-[#12261c] border border-white/10 p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-base text-white">{item.name}</span>
                    <span className="text-xs font-mono-num font-semibold text-emerald-400 whitespace-nowrap">
                      +{item.maxHpBonus} к лимиту HP
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOrder(item.id)}
                  disabled={disabled}
                  className={`shrink-0 px-4 py-2 rounded-lg font-mono-num font-bold text-sm transition-colors whitespace-nowrap ${
                    disabled
                      ? 'bg-white/8 text-slate-500 cursor-not-allowed'
                      : 'bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-slate-950 cursor-pointer'
                  }`}
                >
                  {item.price} ₽
                </button>
              </div>
            );
          })}
        </div>

        {/* Status Feedback */}
        {feedback && (
          <div
            className={`mt-3 text-xs font-medium px-3 py-2 rounded-lg border ${
              feedback.ok
                ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                : 'bg-red-950/70 border-red-500/40 text-red-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5 text-xs text-slate-400">
          <span>
            {hud.money < 150
              ? 'Заработай деньги в здании боя (выход по кнопке T).'
              : 'Кассир готов выдать заказ на подносе.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            Выйти от кассы
          </button>
        </div>
      </div>
    </div>
  );
};

