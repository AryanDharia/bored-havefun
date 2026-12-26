import { Suspense, lazy, useEffect } from 'react';
import { useCurrentRoute } from './lib/router';
import { applyHomeSeo } from './lib/seo';
import { Navbar } from './components/Navbar';
import { Home } from './pages/Home';
import { Footer } from './components/Footer';

// Lazy load game modules to maximize homepage performance and minimize initial bundle size
const TicTacToe = lazy(() => import('./games/tictactoe/TicTacToe').then(m => ({ default: m.TicTacToe })));
const RockPaperScissors = lazy(() => import('./games/rps/RockPaperScissors').then(m => ({ default: m.RockPaperScissors })));
const Snake = lazy(() => import('./games/snake/Snake').then(m => ({ default: m.Snake })));
const MathRush = lazy(() => import('./games/math-rush/MathRush').then(m => ({ default: m.MathRush })));
const MemoryMatch = lazy(() => import('./games/memory/MemoryMatch').then(m => ({ default: m.MemoryMatch })));
const ConnectFour = lazy(() => import('./games/connect4/ConnectFour').then(m => ({ default: m.ConnectFour })));
const Checkers = lazy(() => import('./games/checkers/Checkers').then(m => ({ default: m.Checkers })));
const Sudoku = lazy(() => import('./games/sudoku/Sudoku').then(m => ({ default: m.Sudoku })));
const SnakesAndLadders = lazy(() => import('./games/snakes-ladders/SnakesAndLadders').then(m => ({ default: m.SnakesAndLadders })));
const Ludo = lazy(() => import('./games/ludo/Ludo').then(m => ({ default: m.Ludo })));
const Chess = lazy(() => import('./games/chess/Chess').then(m => ({ default: m.Chess })));
const TankTrouble = lazy(() => import('./games/tank-trouble/TankTrouble').then(m => ({ default: m.TankTrouble })));
const PsychGame = lazy(() => import('./games/psych/PsychGame').then(m => ({ default: m.PsychGame })));
const Game2048 = lazy(() => import('./games/game-2048/Game2048').then(m => ({ default: m.Game2048 })));
const Minesweeper = lazy(() => import('./games/minesweeper/Minesweeper').then(m => ({ default: m.Minesweeper })));
const PongGame = lazy(() => import('./games/pong/PongGame').then(m => ({ default: m.PongGame })));
const BreakoutGame = lazy(() => import('./games/breakout/BreakoutGame').then(m => ({ default: m.BreakoutGame })));
const ReactionTest = lazy(() => import('./games/reaction-test/ReactionTest').then(m => ({ default: m.ReactionTest })));
const DotsAndBoxes = lazy(() => import('./games/dots-and-boxes/DotsAndBoxes').then(m => ({ default: m.DotsAndBoxes })));
const WordQuest = lazy(() => import('./games/wordle/WordQuest').then(m => ({ default: m.WordQuest })));
const ImposterGame = lazy(() => import('./games/imposter/ImposterGame').then(m => ({ default: m.ImposterGame })));
const RetroRacing = lazy(() => import('./games/retro-racing/RetroRacing').then(m => ({ default: m.RetroRacing })));
const ScribbleGame = lazy(() => import('./games/scribble/ScribbleGame').then(m => ({ default: m.ScribbleGame })));
const BusinessTycoon = lazy(() => import('./games/business-tycoon/BusinessTycoon').then(m => ({ default: m.BusinessTycoon })));
const TypingSpeedRush = lazy(() => import('./games/typing-rush/TypingSpeedRush').then(m => ({ default: m.TypingSpeedRush })));
const FlappyRush = lazy(() => import('./games/flappy-rush/FlappyRush').then(m => ({ default: m.FlappyRush })));
const BlockStack = lazy(() => import('./games/block-stack/BlockStack').then(m => ({ default: m.BlockStack })));
const WallzArena = lazy(() => import('./games/wallz/WallzArena').then(m => ({ default: m.WallzArena })));
const MoonshotGame = lazy(() => import('./games/moonshot/MoonshotGame').then(m => ({ default: m.MoonshotGame })));
const CakeStack = lazy(() => import('./games/cake-stack/CakeStack').then(m => ({ default: m.CakeStack })));
const WordSearch = lazy(() => import('./games/word-search/WordSearch').then(m => ({ default: m.WordSearch })));
const QueensGame = lazy(() => import('./games/queens/QueensGame').then(m => ({ default: m.QueensGame })));
const ArcheryRange = lazy(() => import('./games/archery-range/ArcheryRange').then(m => ({ default: m.ArcheryRange })));
const FormulaApex = lazy(() => import('./games/formula-apex/FormulaApex').then(m => ({ default: m.FormulaApex })));
const WhackAMole = lazy(() => import('./games/whack-a-mole/WhackAMole').then(m => ({ default: m.WhackAMole })));
const BaseballArcade = lazy(() => import('./games/baseball-arcade/BaseballArcade').then(m => ({ default: m.BaseballArcade })));
const MiniGolfArcade = lazy(() => import('./games/mini-golf/MiniGolfArcade').then(m => ({ default: m.MiniGolfArcade })));
const AirHockey = lazy(() => import('./games/air-hockey/AirHockey').then(m => ({ default: m.AirHockey })));
const CarromBoard = lazy(() => import('./games/carrom/CarromBoard').then(m => ({ default: m.CarromBoard })));

function GameLoadingFallback() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#08090d] text-slate-100">
      <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center animate-spin mb-4 shadow-[0_0_20px_rgba(249,115,22,0.25)]">
        <div className="w-4 h-4 rounded-full bg-orange-500" />
      </div>
      <p className="text-sm font-bold text-slate-300">Loading Game Engine...</p>
    </div>
  );
}

export function App() {
  const currentRoute = useCurrentRoute();

  // Route parser: match /games/:id or #/games/:id
  const matchGame = currentRoute.match(/^\/games\/([a-z0-9-]+)/i);
  const gameId = matchGame ? matchGame[1] : null;

  useEffect(() => {
    if (!gameId) {
      applyHomeSeo();
    }
  }, [gameId]);

  const renderGame = (id: string) => {
    switch (id) {
      case 'tic-tac-toe':
        return <TicTacToe />;
      case 'rock-paper-scissors':
        return <RockPaperScissors />;
      case 'snake':
        return <Snake />;
      case 'math-rush':
        return <MathRush />;
      case 'memory':
        return <MemoryMatch />;
      case 'connect-four':
        return <ConnectFour />;
      case 'checkers':
        return <Checkers />;
      case 'sudoku':
      case 'mini-sudoku':
      case 'sudoku-6x6':
        return <Sudoku />;
      case 'snakes-and-ladders':
        return <SnakesAndLadders />;
      case 'ludo':
        return <Ludo />;
      case 'chess':
        return <Chess />;
      case 'tank-trouble':
      case 'pocket-tanks':
        return <TankTrouble />;
      case 'psych':
        return <PsychGame />;
      case '2048':
        return <Game2048 />;
      case 'minesweeper':
        return <Minesweeper />;
      case 'pong':
        return <PongGame />;
      case 'breakout':
        return <BreakoutGame />;
      case 'reaction-test':
        return <ReactionTest />;
      case 'dots-and-boxes':
        return <DotsAndBoxes />;
      case 'wordle':
        return <WordQuest />;
      case 'imposter':
        return <ImposterGame />;
      case 'retro-racing':
      case 'car-racing':
        return <RetroRacing />;
      case 'scribble':
        return <ScribbleGame />;
      case 'business-tycoon':
        return <BusinessTycoon />;
      case 'typing-speed-rush':
      case 'typing-rush':
      case 'dash-quest':
      case 'sonic-dash':
      case 'sonic':
      case 'pixel-runner':
      case 'platformer':
        return <TypingSpeedRush />;
      case 'flappy-rush':
      case 'flappy':
      case 'flappy-bird':
        return <FlappyRush />;
      case 'block-stack':
      case 'tetris':
      case 'blockstack':
      case 'blocks':
        return <BlockStack />;
      case 'wallz':
      case 'wallz-strategy-arena':
      case 'wallz-arena':
      case 'quoridor':
        return <WallzArena />;
      case 'moonshot':
      case 'moonshot-rocket-rescue':
      case 'rocket-rescue':
      case 'flashteroids':
        return <MoonshotGame />;
      case 'cake-stack':
      case 'cake':
      case 'cake-tower':
        return <CakeStack />;
      case 'word-search':
      case 'wordsearch':
        return <WordSearch />;
      case 'queens':
      case 'queen':
        return <QueensGame />;
      case 'archery-range':
      case 'archery':
        return <ArcheryRange />;
      case 'formula-apex':
        return <FormulaApex />;
      case 'whack-a-mole':
      case 'whackamole':
      case 'whack':
        return <WhackAMole />;
      case 'baseball-arcade':
      case 'baseball':
        return <BaseballArcade />;
      case 'mini-golf':
      case 'mini-golf-arcade':
      case 'minigolf':
      case 'golf':
        return <MiniGolfArcade />;
      case 'air-hockey':
      case 'airhockey':
      case 'hockey':
        return <AirHockey />;
      case 'carrom':
      case 'carrom-board':
        return <CarromBoard />;
      default:
        return (
          <div className="min-h-screen flex flex-col bg-[#090a0f] text-slate-100">
            <Navbar />
            <main className="flex-1">
              <Home />
            </main>
            <Footer />
          </div>
        );
    }
  };

  if (gameId) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        {renderGame(gameId)}
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#090a0f] text-slate-100">
      <Navbar />
      <main className="flex-1">
        <Home />
      </main>
      <Footer />
    </div>
  );
}

export default App;
