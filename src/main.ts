import './styles.css';
import { SoundEngine } from './audio/SoundEngine';
import { InputManager } from './core/InputManager';
import { loadSaveData } from './core/SaveSystem';
import { GameEngine } from './game/GameEngine';
import { UIManager } from './ui/UIManager';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const saveData = loadSaveData();
const sound = new SoundEngine();
const input = new InputManager(canvas);

let ui: UIManager;

const engine = new GameEngine(canvas, input, sound, saveData, {
  onHudUpdate: (hud) => ui?.updateHud(hud),
  onStageEnd: (result) => ui?.showResult(result),
  onPauseRequest: () => ui?.showPause(),
  onOpenTypewriter: () => ui?.showTypewriter(),
  onOpenLore: (stage) => ui?.showLore(stage),
  onOpenPuzzle: (stage) => ui?.showPuzzle(stage),
  onOpenCodec: (stage) => ui?.showCodec(stage),
  onOpenInventory: (pending, onPlaced) => ui?.showAttacheCase(pending, onPlaced)
});

ui = new UIManager(uiRoot, saveData, engine, input, sound);
