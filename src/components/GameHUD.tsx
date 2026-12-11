import React from 'react';
import {
  Banknote,
  Car,
  Eye,
  LogOut,
  MapPin,
  Pause,
  Smartphone,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHARACTER_PORTRAIT_URL,
  HudSnapshot,
  WEAPON_SPECS,
  WeaponId,
} from '../game/types';
import { Minimap } from './Minimap';

interface GameHUDProps {
  hud: HudSnapshot;
  mobileControlsEnabled: boolean;
  onToggleMobileControls: () => void;
  onEquipWeapon: (id: WeaponId | null) => void;
  onCloseWeaponMenu: () => void;
  onOpenRestaurantMenu: () => void;
  onExtractWithMoney: () => void;
  onToggleVehicle: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  mobileControlsEnabled,
  onToggleMobileControls,
  onEquipWeapon,
  onCloseWeaponMenu,
  onOpenRestaurantMenu,
  onExtractWithMoney,
  onToggleVehicle,
  onToggleCamera,
  onToggleMute,
  onPause,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Subtle damage flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: hud.damageFlash * 0.55,
            boxShadow: 'inset 0 0 110px 36px rgba(220, 38, 38, 0.85)',
          }}
        />
      )}

      {/* Center Reticle — shown ONLY when holding a weapon */}
      {hud.weaponEquipped && !hud.weaponMenuOpen && !hud.restaurantMenuOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-6 h-6 flex items-center justify-center">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-1.5 bg-white/90" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-1.5 bg-white/90" />
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-1.5 bg-white/90" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 h-[2px] w-1.5 bg-white/90" />
            <span className="w-1 h-1 rounded-full bg-amber-400" />

            {hud.hitMarker > 0.05 && (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                className="absolute inset-0"
                style={{ opacity: Math.min(1, hud.hitMarker) }}
              >
                <line x1="5" y1="5" x2="9" y2="9" stroke="#f59e0b" strokeWidth="2.2" />
                <line x1="19" y1="5" x2="15" y2="9" stroke="#f59e0b" strokeWidth="2.2" />
                <line x1="5" y1="19" x2="9" y2="15" stroke="#f59e0b" strokeWidth="2.2" />
                <line x1="19" y1="19" x2="15" y2="15" stroke="#f59e0b" strokeWidth="2.2" />
              </svg>
            )}
          </div>

          {hud.reloading && (
            <div className="mt-2 w-16 mx-auto">
              <div className="h-1 w-full bg-black/70 rounded overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top-Left GTA: San Andreas Inspired Status: Portrait + Dybenko + Crimson HP + Green Cash */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-2.5 bg-[#0e1116]/88 border-2 border-black ring-1 ring-amber-200/25 rounded-lg p-2 shadow-[0_6px_20px_rgba(0,0,0,0.65)] pointer-events-auto">
        <div className="w-10 h-10 rounded-md overflow-hidden border-2 border-black ring-1 ring-amber-300/40 shrink-0 bg-slate-800">
          <img
            src={CHARACTER_PORTRAIT_URL}
            alt="Персонаж в ушанке"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
        </div>

        <div className="min-w-[142px] sm:min-w-[164px]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1 font-display tracking-wide text-amber-300 drop-shadow-[0_1.5px_0_rgba(0,0,0,0.95)] whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              {hud.locationName}
            </span>
            {hud.gameMode === 'attack' && (
              <span className="font-mono-num text-[11px] font-bold text-amber-100 drop-shadow-[0_1px_0_rgba(0,0,0,0.9)] whitespace-nowrap">
                В{hud.wave} · <strong className="text-red-400">{hud.enemiesRemaining}</strong>
              </span>
            )}
          </div>

          {/* Classic San Andreas Green HP Bar with crisp black border */}
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-2.5 bg-[#0d2e1a] border-[1.5px] border-black overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hpPct > 25 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] font-extrabold text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.95)] whitespace-nowrap text-right">
              {hud.health}
              <span className="text-amber-100/70 font-semibold">/{hud.maxHealth}</span>
            </span>
          </div>

          {/* Classic GTA: San Andreas Bold Green Outlined Cash Readout */}
          <div className="mt-1 flex items-center justify-between gap-2 text-[12px] font-mono-num">
            <span className="flex items-center gap-1 text-[#4ade80] font-black tracking-tight drop-shadow-[0_1.5px_0_rgba(0,0,0,0.98)]">
              <Banknote className="w-3.5 h-3.5 shrink-0 text-[#22c55e]" />
              {hud.money.toLocaleString('ru-RU')} ₽
            </span>
            {hud.gameMode === 'attack' && hud.runMoney > 0 && (
              <span className="text-amber-300 font-extrabold drop-shadow-[0_1px_0_rgba(0,0,0,0.95)] whitespace-nowrap">
                +{hud.runMoney.toLocaleString('ru-RU')} ₽
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Top-Right Compact Radar + Tiny Icon Controls */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2">
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              title="Пауза (Esc)"
              className="w-9 h-9 rounded-lg bg-[#0b0f17]/84 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Звук (M)"
              className="w-9 h-9 rounded-lg bg-[#0b0f17]/84 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center transition-colors"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              title="Камера (V)"
              className="w-9 h-9 rounded-lg bg-[#0b0f17]/84 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMobileControls}
              title="Мобильное управление"
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                mobileControlsEnabled
                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                  : 'bg-[#0b0f17]/84 hover:bg-white/15 border-white/15 text-slate-200'
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {/* Classic San Andreas Top-Right Fist / Active Weapon Icon Box */}
            <div
              title={
                hud.weaponEquipped
                  ? WEAPON_SPECS[hud.weaponId].name
                  : 'Кулак (Tab — выбрать оружие)'
              }
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#0e1116]/90 border-2 border-black ring-1 ring-amber-200/30 shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
            >
              {hud.weaponEquipped ? (
                <div className="flex items-center gap-2">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-amber-300 shrink-0"
                  >
                    <path
                      d="M3 10h14l2-2h2v4h-3l-2 2h-4l-1 5H8l1-5H5l-2-2v-2z"
                      fill="currentColor"
                      stroke="#000"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="leading-tight">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-amber-300">
                      {WEAPON_SPECS[hud.weaponId].shortName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-white">
                      {hud.weapons[hud.weaponId].mag}/
                      {WEAPON_SPECS[hud.weaponId].infiniteReserve
                        ? '∞'
                        : hud.weapons[hud.weaponId].reserve}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-amber-200 shrink-0"
                    aria-label="Кулак"
                  >
                    <path
                      d="M7 10V7.5a1.5 1.5 0 0 1 3 0V9m0-2a1.5 1.5 0 0 1 3 0v2m0-1.5a1.5 1.5 0 0 1 3 0V10m0-1a1.5 1.5 0 0 1 3 0v5.2c0 3.2-2.4 5.8-5.8 5.8H11c-2.8 0-5-2.2-5-5v-3.5a1.5 1.5 0 0 1 2.2-1.3"
                      fill="#e8c39e"
                      stroke="#0f172a"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>

            <Minimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerYaw={hud.playerYaw}
              entities={hud.minimapEntities}
            />
          </div>
        </div>

        {/* Minimal Kill / Cash Feed */}
        {hud.killFeed.length > 0 && (
          <div className="flex flex-col items-end gap-1 max-w-[215px]">
            {hud.killFeed.slice(0, 2).map((item) => (
              <div
                key={item.id}
                className={`px-2 py-0.5 rounded text-[11px] font-medium bg-[#0b0f17]/82 border border-white/10 ${
                  item.accent === 'pickup' ? 'text-emerald-300' : 'text-slate-100'
                }`}
              >
                {item.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Contextual Action Bar: Wave Extract with Cash (T), Enter-Car Prompt, or Speedometer */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto ${
          mobileControlsEnabled ? 'top-3' : 'bottom-6'
        }`}
      >
        {/* Press T (or tap) to exit wave mode and bank earned money */}
        {hud.gameMode === 'attack' && (
          <button
            type="button"
            onClick={onExtractWithMoney}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold text-xs shadow-lg border border-emerald-400/40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>
              T — Выйти с деньгами
              {hud.runMoney > 0 ? ` (+${hud.runMoney.toLocaleString('ru-RU')} ₽)` : ''}
            </span>
          </button>
        )}

        {!hud.inVehicle && hud.nearRestaurantCounter && !hud.restaurantMenuOpen && (
          <button
            type="button"
            onClick={onOpenRestaurantMenu}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#15803d] hover:bg-[#16a34a] text-white font-bold text-sm shadow-lg border border-orange-400/70 transition-colors whitespace-nowrap cursor-pointer"
          >
            <UtensilsCrossed className="w-4 h-4 shrink-0 text-orange-300" />
            <span>{mobileControlsEnabled ? 'Заказать на кассе' : 'E — Касса «Вкусно — и точка»'}</span>
          </button>
        )}

        {!hud.inVehicle && hud.nearbyVehicleName && !mobileControlsEnabled && (
          <button
            type="button"
            onClick={onToggleVehicle}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
          >
            <Car className="w-4 h-4 shrink-0" />
            <span>F — Сесть в «{hud.nearbyVehicleName}»</span>
          </button>
        )}

        {hud.inVehicle && (
          <div className="flex items-center gap-3.5 px-3.5 py-1.5 rounded-lg bg-[#0b0f17]/86 border border-white/15 shadow-lg">
            <div className="font-mono-num text-xl font-bold text-amber-400 leading-none">
              {hud.speedKmh}{' '}
              <span className="text-[11px] font-medium text-slate-400">км/ч</span>
            </div>
            <div className="h-5 w-px bg-white/10" />
            <div className="w-20">
              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span>N2O</span>
                <span className="font-mono-num text-sky-400">{hud.nitro}%</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div className="h-full bg-sky-400" style={{ width: `${hud.nitro}%` }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PC-only TAB Weapon Picker (completely hidden until Tab is pressed; never shown on phone!) */}
      {!mobileControlsEnabled && hud.weaponMenuOpen && (
        <div className="fixed inset-0 z-25 flex items-center justify-center bg-black/45 pointer-events-auto p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0b0f17]/95 border border-white/15 p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-base text-white">Выбор оружия (Tab)</span>
              <button
                type="button"
                onClick={onCloseWeaponMenu}
                className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['pistol', 'rifle', 'shotgun'] as WeaponId[]).map((wid) => {
                const spec = WEAPON_SPECS[wid];
                const st = hud.weapons[wid];
                const active = hud.weaponEquipped && hud.weaponId === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => onEquipWeapon(wid)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-white/5 hover:bg-white/12 text-white border-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-mono-num opacity-75">[{spec.slot}]</div>
                    <div className="font-bold text-sm mt-0.5">{spec.shortName}</div>
                    <div className="font-mono-num text-xs mt-1 opacity-85">
                      {st.mag} / {spec.infiniteReserve ? '∞' : st.reserve}
                    </div>
                  </button>
                );
              })}
            </div>

            {hud.weaponEquipped && (
              <button
                type="button"
                onClick={() => onEquipWeapon(null)}
                className="mt-2.5 w-full py-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Убрать оружие
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
