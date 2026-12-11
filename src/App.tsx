import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import {
  AttackModeConfirmOverlay,
  GameOverOverlay,
  PauseOverlay,
  RestaurantMenuOverlay,
  StartOverlay,
} from './components/Overlays';
import { GameEngine } from './game/engine';
import { HudSnapshot, WEAPON_SPECS } from './game/types';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        disableVerticalSwipes?: () => void;
      };
    };
  }
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  gameMode: 'normal',
  locationName: 'Дыбенко',
  confirmAttackModal: false,
  restaurantMenuOpen: false,
  nearRestaurantCounter: false,
  insideRestaurant: false,
  health: 100,
  maxHealth: 100,
  score: 0,
  bestScore: 0,
  money: 0,
  runMoney: 0,
  kills: 0,
  wave: 1,
  enemiesRemaining: 0,
  weaponId: 'rifle',
  weaponEquipped: false,
  weaponMenuOpen: false,
  weapons: {
    pistol: { mag: WEAPON_SPECS.pistol.magSize, reserve: 999 },
    rifle: { mag: WEAPON_SPECS.rifle.magSize, reserve: 150 },
    shotgun: { mag: WEAPON_SPECS.shotgun.magSize, reserve: 30 },
  },
  reloading: false,
  reloadProgress: 0,
  inVehicle: false,
  vehicleName: '',
  vehicleHealth: 0,
  vehicleMaxHealth: 100,
  speedKmh: 0,
  nitro: 100,
  nearbyVehicleName: null,
  distanceToAttackBuilding: 32,
  pointerLocked: false,
  cameraMode: 'chase',
  hitMarker: 0,
  damageFlash: 0,
  playerX: 0,
  playerZ: 0,
  playerYaw: Math.PI,
  minimapEntities: [],
  killFeed: [],
  muted: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [mobileControlsEnabled, setMobileControlsEnabled] = useState<boolean>(detectTouchDevice);

  useEffect(() => {
    try {
      const tg = window.Telegram?.WebApp;
      if (tg) {
        tg.ready();
        tg.expand();
        tg.disableVerticalSwipes?.();
      }
    } catch {
      // ignore outside Telegram
    }

    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new GameEngine(mount, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Не удалось инициализировать WebGL.');
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f17] touch-none">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="w-full h-full touch-none"
        aria-label="3D игровая сцена Дыбенко"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0f17] p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-slate-900 p-6">
            <h1 className="font-display text-2xl text-white">Ушанка Драйв 3D: Дыбенко</h1>
            <p className="mt-2 text-sm text-slate-300">
              WebGL недоступен в этом браузере: {webglError}
            </p>
          </div>
        </div>
      )}

      {!webglError && hud.phase === 'menu' && (
        <StartOverlay
          bestScore={hud.bestScore}
          money={hud.money}
          onStart={() => engineRef.current?.startGame('normal')}
        />
      )}

      {!webglError && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHUD
          hud={hud}
          mobileControlsEnabled={mobileControlsEnabled}
          onToggleMobileControls={() => setMobileControlsEnabled((v) => !v)}
          onEquipWeapon={(id) => engineRef.current?.equipWeapon(id)}
          onCloseWeaponMenu={() => engineRef.current?.setWeaponMenuOpen(false)}
          onOpenRestaurantMenu={() => engineRef.current?.openRestaurantMenu()}
          onExtractWithMoney={() => engineRef.current?.extractWithMoney()}
          onToggleVehicle={() => engineRef.current?.triggerVehicleToggle()}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseGame()}
        />
      )}

      {/* Multi-touch Mobile Controls Overlay (no weapon UI in Normal mode) */}
      {!webglError &&
        hud.phase === 'playing' &&
        !hud.confirmAttackModal &&
        !hud.restaurantMenuOpen &&
        mobileControlsEnabled && (
          <MobileControls
            hud={hud}
            onMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
            onLook={(dx, dy) => engineRef.current?.addVirtualLook(dx, dy)}
            onFire={(active) => engineRef.current?.setVirtualFire(active)}
            onJump={(active) => engineRef.current?.setVirtualJump(active)}
            onDrive={(throttle, steer) => engineRef.current?.setVirtualDrive(throttle, steer)}
            onBoost={(active) => engineRef.current?.setVirtualBoost(active)}
            onDrift={(active) => engineRef.current?.setVirtualDrift(active)}
            onToggleVehicle={() => engineRef.current?.triggerVehicleToggle()}
            onHorn={() => engineRef.current?.triggerHorn()}
          />
        )}

      {/* Confirmation prompt when entering the "РЕЖИМ АТАКИ" building */}
      {!webglError && hud.phase === 'playing' && hud.confirmAttackModal && (
        <AttackModeConfirmOverlay
          onConfirm={() => engineRef.current?.confirmEnterAttackMode()}
          onDecline={() => engineRef.current?.declineEnterAttackMode()}
        />
      )}

      {/* Vkusno i Tochka ordering counter overlay */}
      {!webglError && hud.phase === 'playing' && hud.restaurantMenuOpen && (
        <RestaurantMenuOverlay
          hud={hud}
          onBuy={(id) =>
            engineRef.current?.buyFoodItem(id) ?? { ok: false, message: 'Ошибка кассы' }
          }
          onClose={() => engineRef.current?.closeRestaurantMenu()}
        />
      )}

      {!webglError && hud.phase === 'paused' && (
        <PauseOverlay
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onReturnNormal={() => {
            engineRef.current?.resumeGame();
            engineRef.current?.extractWithMoney();
          }}
          onRestart={() => engineRef.current?.startGame('normal')}
        />
      )}

      {!webglError && hud.phase === 'gameover' && (
        <GameOverOverlay
          hud={hud}
          onRestartAttack={() => engineRef.current?.startGame('attack')}
          onReturnNormal={() => engineRef.current?.startGame('normal')}
        />
      )}
    </main>
  );
}
