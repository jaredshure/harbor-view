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
 */

import { LivingHarborView } from './views/living-harbor.js';
import { HarborAirView } from './views/harbor-air.js';
import { SCENARIOS, DEFAULT_SCENARIO_INDEX } from './simulation/scenarios.js';
import type { Snapshot } from './types.js';

type ViewName = 'living' | 'air';

// ─── State ───────────────────────────────────────────────────────────────────

let activeView: ViewName = 'living';
let scenarioIndex = DEFAULT_SCENARIO_INDEX;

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
  const scenario = SCENARIOS[scenarioIndex];
  const snapshot: Snapshot = {
    ...scenario.snapshot,
    // Re-stamp snapshot_at so freshness is always relative to now.
    // Per-object position_timestamp values are NOT modified: a stale scenario
    // keeps its original old timestamps so staleness rendering works correctly.
    snapshot_at: Date.now(),
  };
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
  // position_timestamp values are Date.now() (wall-clock ms), not RAF time.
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
  viewLabel: HTMLElement;
  scenarioLabel: HTMLElement;
  scenarioDesc: HTMLElement;
  dot: HTMLElement;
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

  // Top-left: view name
  const viewLabel = document.createElement('div');
  viewLabel.style.cssText = `
    position: absolute; top: 16px; left: 20px;
    color: rgba(255,255,255,0.72); font-size: 12px; letter-spacing: 0.12em;
    text-transform: uppercase; font-weight: 500; text-shadow: 0 1px 3px rgba(0,0,0,0.5);
  `;

  // Bottom center: scenario picker
  const scenarioPicker = document.createElement('div');
  scenarioPicker.style.cssText = `
    position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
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

  const dot = document.createElement('div'); // placeholder; rebuilt in updateHUD
  dotContainer.appendChild(dot);
  scenarioPicker.appendChild(scenarioLabel);
  scenarioPicker.appendChild(scenarioDesc);
  scenarioPicker.appendChild(dotContainer);

  // Bottom-right: keyboard hints
  const hints = document.createElement('div');
  hints.style.cssText = `
    position: absolute; bottom: 16px; right: 20px;
    color: rgba(200,215,220,0.50); font-size: 10px; text-align: right;
    line-height: 1.6; text-shadow: 0 1px 2px rgba(0,0,0,0.5);
  `;
  hints.innerHTML = `Tab / V — switch view<br>← → — scenario<br>F — fullscreen`;

  overlay.appendChild(viewLabel);
  overlay.appendChild(scenarioPicker);
  overlay.appendChild(hints);
  document.body.appendChild(overlay);

  hud = { viewLabel, scenarioLabel, scenarioDesc, dot, dotContainer };
}

function updateHUD(): void {
  if (!hud) return;
  const { viewLabel, scenarioLabel, scenarioDesc, dotContainer } = hud;

  viewLabel.textContent = activeView === 'living' ? 'Living Harbor' : 'Harbor & Air';

  const sc = SCENARIOS[scenarioIndex];
  scenarioLabel.textContent = sc.label;
  scenarioDesc.textContent = sc.description;

  // Rebuild dots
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
    default:
      // 1–6 keys jump to scenario
      if (e.key >= '1' && e.key <= '6') {
        applyScenario(parseInt(e.key, 10) - 1);
      }
  }
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────

buildHUD();
applyScenario(DEFAULT_SCENARIO_INDEX);
requestAnimationFrame(frame);
