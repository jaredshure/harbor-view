/**
 * Harbor View 2.0 — main entry point.
 *
 * Manages the animation loop, view switching, scenario selection, and
 * full-screen support. Both views share a single canvas; the active view
 * owns each frame.
 *
 * Keyboard controls:
 *   Tab / V     — toggle Living Harbor ↔ Harbor & Air
 *   ← / →       — previous / next scenario
 *   1–6         — jump to scenario by number
 *   F           — toggle full-screen
 *   P           — toggle presentation mode (hides dev controls)
 *
 * Touch controls (on the canvas):
 *   Tap         — switch view
 *   Swipe left  — next scenario
 *   Swipe right — previous scenario
 *
 * URL parameters:
 *   ?mode=present — start in presentation mode (controls hidden on load)
 */

import { LivingHarborView } from './views/living-harbor.js';
import { HarborAirView } from './views/harbor-air.js';
import { SCENARIOS, DEFAULT_SCENARIO_INDEX } from './simulation/scenarios.js';

type ViewName = 'living' | 'air';

// ─── State ───────────────────────────────────────────────────────────────────

let activeView: ViewName = 'living';
let scenarioIndex = DEFAULT_SCENARIO_INDEX;
let presentationMode = new URLSearchParams(window.location.search).get('mode') === 'present';

const livingHarborView = new LivingHarborView();
const harborAirView = new HarborAirView();

// ─── Canvas setup ─────────────────────────────────────────────────────────────

const canvas = document.getElementById('harbor-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function resizeCanvas(): void {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ─── Scenario management ──────────────────────────────────────────────────────

function applyScenario(index: number): void {
  scenarioIndex = Math.max(0, Math.min(index, SCENARIOS.length - 1));
  const sc = SCENARIOS[scenarioIndex];

  livingHarborView.reset();
  harborAirView.reset();

  // Enable parade mode if this scenario provides one
  if (sc.makeParade) {
    livingHarborView.setParade(sc.makeParade());
  }

  const snapshot = sc.makeSnapshot();
  livingHarborView.updateSnapshot(snapshot);
  harborAirView.updateSnapshot(snapshot);
  updateHUD();
}

// ─── Animation loop ───────────────────────────────────────────────────────────

let lastTimestamp = 0;

function frame(timestamp: number): void {
  if (timestamp - lastTimestamp < 8) { // cap at ~120fps
    requestAnimationFrame(frame);
    return;
  }
  lastTimestamp = timestamp;

  const W = canvas.width;
  const H = canvas.height;
  const nowMs = Date.now();

  if (activeView === 'living') {
    livingHarborView.draw(ctx, W, H, nowMs);
  } else {
    harborAirView.draw(ctx, W, H, nowMs);
  }

  requestAnimationFrame(frame);
}

// ─── HUD overlay ─────────────────────────────────────────────────────────────

interface HUDElements {
  overlay: HTMLElement;
  viewLabel: HTMLElement;
  scenarioLabel: HTMLElement;
  scenarioDesc: HTMLElement;
  dotContainer: HTMLElement;
}

let hud: HUDElements | null = null;

function buildHUD(): void {
  const overlay = document.createElement('div');
  overlay.id = 'hud-overlay';
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
    pointer-events: none; z-index: 10;
    font-family: system-ui, sans-serif;
  `;

  const viewLabel = document.createElement('div');
  viewLabel.style.cssText = `
    position: absolute; top: 16px; left: 20px;
    color: rgba(255,255,255,0.72); font-size: 12px; letter-spacing: 0.12em;
    text-transform: uppercase; font-weight: 500; text-shadow: 0 1px 3px rgba(0,0,0,0.5);
  `;

  const scenarioPicker = document.createElement('div');
  scenarioPicker.style.cssText = `
    position: absolute; top: 12px; left: 50%; transform: translateX(-50%);
    text-align: center; pointer-events: auto;
  `;

  const scenarioLabel = document.createElement('div');
  scenarioLabel.style.cssText = `
    color: rgba(255,255,255,0.80); font-size: 12px; letter-spacing: 0.10em;
    text-transform: uppercase; font-weight: 500;
    text-shadow: 0 1px 3px rgba(0,0,0,0.6);
    background: rgba(0,0,0,0.30); padding: 3px 12px; border-radius: 3px;
  `;

  const scenarioDesc = document.createElement('div');
  scenarioDesc.style.cssText = `
    color: rgba(200,215,225,0.65); font-size: 10px; margin-top: 4px;
    text-shadow: 0 1px 2px rgba(0,0,0,0.5); max-width: 420px; line-height: 1.4;
  `;

  const dotContainer = document.createElement('div');
  dotContainer.style.cssText = `display: flex; gap: 6px; justify-content: center; margin-top: 6px;`;

  scenarioPicker.appendChild(scenarioLabel);
  scenarioPicker.appendChild(scenarioDesc);
  scenarioPicker.appendChild(dotContainer);

  const hints = document.createElement('div');
  hints.style.cssText = `
    position: absolute; bottom: 16px; right: 20px;
    color: rgba(200,215,220,0.50); font-size: 10px; text-align: right;
    line-height: 1.6; text-shadow: 0 1px 2px rgba(0,0,0,0.5);
  `;
  hints.innerHTML = `Tab / V — switch view<br>← → / 1–8 — scenario<br>F — fullscreen<br>P — presentation`;

  overlay.appendChild(viewLabel);
  overlay.appendChild(scenarioPicker);
  overlay.appendChild(hints);
  document.body.appendChild(overlay);

  hud = { overlay, viewLabel, scenarioLabel, scenarioDesc, dotContainer };
}

function updateHUD(): void {
  if (!hud) return;
  const { viewLabel, scenarioLabel, scenarioDesc, dotContainer } = hud;

  viewLabel.textContent = activeView === 'living' ? 'Living Harbor' : 'Harbor & Air';

  const sc = SCENARIOS[scenarioIndex];
  scenarioLabel.textContent = sc.label;
  scenarioDesc.textContent = sc.description;

  dotContainer.innerHTML = '';
  for (let i = 0; i < SCENARIOS.length; i++) {
    const d = document.createElement('div');
    d.style.cssText = `
      width: 6px; height: 6px; border-radius: 50%; cursor: pointer;
      background: ${i === scenarioIndex ? 'rgba(255,255,255,0.90)' : 'rgba(255,255,255,0.30)'};
      transition: background 0.2s;
    `;
    const capturedI = i;
    d.addEventListener('click', () => applyScenario(capturedI));
    dotContainer.appendChild(d);
  }
}

function toggleView(): void {
  activeView = activeView === 'living' ? 'air' : 'living';
  updateHUD();
}

function setPresentationMode(active: boolean): void {
  presentationMode = active;
  if (hud) {
    hud.overlay.style.visibility = active ? 'hidden' : 'visible';
  }
}

// ─── Keyboard & fullscreen ────────────────────────────────────────────────────

document.addEventListener('keydown', (e: KeyboardEvent) => {
  switch (e.key) {
    case 'Tab':
      e.preventDefault();
      toggleView();
      break;
    case 'v':
    case 'V':
      toggleView();
      break;
    case 'ArrowLeft':
      applyScenario(scenarioIndex - 1);
      break;
    case 'ArrowRight':
      applyScenario(scenarioIndex + 1);
      break;
    case 'f':
    case 'F':
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {/* ok */});
      } else {
        document.exitFullscreen().catch(() => {/* ok */});
      }
      break;
    case 'p':
    case 'P':
      setPresentationMode(!presentationMode);
      break;
    default: {
      const digit = parseInt(e.key, 10);
      if (digit >= 1 && digit <= SCENARIOS.length) {
        applyScenario(digit - 1);
      }
    }
  }
});

// ─── Touch controls ───────────────────────────────────────────────────────────

let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;

canvas.addEventListener('touchstart', (e: TouchEvent) => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  touchStartTime = Date.now();
}, { passive: true });

canvas.addEventListener('touchend', (e: TouchEvent) => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  const dt = Date.now() - touchStartTime;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 15 && dt < 300) {
    // Tap: switch view
    toggleView();
  } else if (dist >= 50 && Math.abs(dx) > Math.abs(dy)) {
    // Horizontal swipe: change scenario
    applyScenario(scenarioIndex + (dx < 0 ? 1 : -1));
  }
}, { passive: true });

// ─── Bootstrap ───────────────────────────────────────────────────────────────

buildHUD();
applyScenario(DEFAULT_SCENARIO_INDEX);
if (presentationMode) setPresentationMode(true);
requestAnimationFrame(frame);
