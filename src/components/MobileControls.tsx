import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Crosshair,
  Flame,
  Volume2,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (active: boolean) => void;
  onJump: (active: boolean) => void;
  onDrive: (throttle: number, steer: number) => void;
  onBoost: (active: boolean) => void;
  onDrift: (active: boolean) => void;
  onToggleVehicle: () => void;
  onHorn: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onMove,
  onLook,
  onFire,
  onJump,
  onDrive,
  onBoost,
  onDrift,
  onToggleVehicle,
  onHorn,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const driveState = useRef({ gas: false, brake: false, left: false, right: false });

  const syncDrive = () => {
    const s = driveState.current;
    const throttle = (s.gas ? 1 : 0) - (s.brake ? 1 : 0);
    const steer = (s.left ? 1 : 0) - (s.right ? 1 : 0);
    onDrive(throttle, steer);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onMove(dx / maxR, -(dy / maxR));
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  // On mobile: no weapon controls in Normal mode; fire appears only when armed (e.g. in Attack Mode)
  const canFireOnMobile = hud.weaponEquipped;

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none touch-none">
      {/* Right-half invisible touch-swipe area for smooth 3D camera look */}
      <div
        className="fixed top-20 bottom-6 right-0 w-[58%] pointer-events-auto touch-none"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
      />

      {/* BOTTOM-LEFT: Virtual Joystick (on foot) OR Steering Pads (in car) */}
      <div className="fixed left-5 bottom-6 pointer-events-auto touch-none">
        {!hud.inVehicle ? (
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              if (stickPointerId.current !== null) return;
              stickPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (stickPointerId.current === e.pointerId) resetStick();
            }}
            onPointerCancel={(e) => {
              if (stickPointerId.current === e.pointerId) resetStick();
            }}
            className="relative w-28 h-28 rounded-full bg-[#0b0f17]/70 border-2 border-white/20 flex items-center justify-center shadow-lg"
            aria-label="Джойстик движения"
          >
            <div className="w-12 h-12 rounded-full border border-white/10" />
            <div
              className="absolute w-12 h-12 rounded-full bg-amber-500/90 border-2 border-white/80 shadow-md"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                driveState.current.left = true;
                syncDrive();
              }}
              onPointerUp={() => {
                driveState.current.left = false;
                syncDrive();
              }}
              onPointerCancel={() => {
                driveState.current.left = false;
                syncDrive();
              }}
              className="w-15 h-15 rounded-xl bg-[#0b0f17]/85 active:bg-amber-500 active:text-slate-950 border border-white/25 text-white flex items-center justify-center shadow-lg"
              aria-label="Руль влево"
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                driveState.current.right = true;
                syncDrive();
              }}
              onPointerUp={() => {
                driveState.current.right = false;
                syncDrive();
              }}
              onPointerCancel={() => {
                driveState.current.right = false;
                syncDrive();
              }}
              className="w-15 h-15 rounded-xl bg-[#0b0f17]/85 active:bg-amber-500 active:text-slate-950 border border-white/25 text-white flex items-center justify-center shadow-lg"
              aria-label="Руль вправо"
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT ACTION CLUSTER (no weapon UI in Normal mode on mobile!) */}
      <div className="fixed right-5 bottom-6 flex flex-col items-end gap-2.5 pointer-events-auto touch-none">
        <div className="flex items-center gap-2">
          {(hud.inVehicle || hud.nearbyVehicleName) && (
            <button
              type="button"
              onClick={onToggleVehicle}
              className="h-12 px-4 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg"
            >
              <Car className="w-4 h-4" />
              <span>{hud.inVehicle ? 'Выйти' : 'В авто'}</span>
            </button>
          )}

          {hud.inVehicle && (
            <button
              type="button"
              onClick={onHorn}
              className="w-12 h-12 rounded-xl bg-[#0b0f17]/85 active:bg-white/20 border border-white/20 text-white flex items-center justify-center shadow-lg"
              aria-label="Гудок"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          )}
        </div>

        {!hud.inVehicle ? (
          <div className="flex items-end gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onJump(true);
              }}
              onPointerUp={() => onJump(false)}
              onPointerCancel={() => onJump(false)}
              className="w-15 h-15 rounded-full bg-[#0b0f17]/85 active:bg-sky-500 border border-white/25 text-white text-xs font-bold flex items-center justify-center shadow-lg"
            >
              Прыг
            </button>

            {canFireOnMobile && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onFire(true);
                }}
                onPointerUp={() => onFire(false)}
                onPointerCancel={() => onFire(false)}
                className="w-18 h-18 rounded-full bg-red-600 active:bg-red-500 border-2 border-amber-300 text-white font-display text-xs flex flex-col items-center justify-center gap-0.5 shadow-xl"
                aria-label="Огонь"
              >
                <Crosshair className="w-6 h-6" />
                <span>ОГОНЬ</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-end gap-2">
            {canFireOnMobile && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onFire(true);
                }}
                onPointerUp={() => onFire(false)}
                onPointerCancel={() => onFire(false)}
                className="w-14 h-14 rounded-full bg-red-600 active:bg-red-500 border-2 border-amber-300 text-white flex items-center justify-center shadow-lg"
                aria-label="Огонь"
              >
                <Crosshair className="w-6 h-6" />
              </button>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onBoost(true);
                }}
                onPointerUp={() => onBoost(false)}
                onPointerCancel={() => onBoost(false)}
                className="w-13 h-11 rounded-xl bg-sky-600 active:bg-sky-400 border border-sky-300/60 text-white text-[11px] font-bold flex items-center justify-center gap-0.5 shadow-lg"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>N2O</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onDrift(true);
                }}
                onPointerUp={() => onDrift(false)}
                onPointerCancel={() => onDrift(false)}
                className="w-13 h-11 rounded-xl bg-[#0b0f17]/85 active:bg-amber-500 active:text-slate-950 border border-white/25 text-white text-[11px] font-bold flex items-center justify-center shadow-lg"
              >
                Дрифт
              </button>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                driveState.current.brake = true;
                syncDrive();
              }}
              onPointerUp={() => {
                driveState.current.brake = false;
                syncDrive();
              }}
              onPointerCancel={() => {
                driveState.current.brake = false;
                syncDrive();
              }}
              className="w-14 h-16 rounded-xl bg-[#0b0f17]/85 active:bg-red-500 border border-white/25 text-white flex flex-col items-center justify-center gap-0.5 shadow-lg"
            >
              <ArrowDown className="w-5 h-5" />
              <span className="text-[10px] font-bold">СТОП</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                driveState.current.gas = true;
                syncDrive();
              }}
              onPointerUp={() => {
                driveState.current.gas = false;
                syncDrive();
              }}
              onPointerCancel={() => {
                driveState.current.gas = false;
                syncDrive();
              }}
              className="w-15 h-20 rounded-xl bg-emerald-600 active:bg-emerald-500 border-2 border-emerald-300/70 text-white flex flex-col items-center justify-center gap-0.5 shadow-xl"
            >
              <ArrowUp className="w-6 h-6" />
              <span className="text-xs font-bold">ГАЗ</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
