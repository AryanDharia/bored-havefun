import type { GameInfo } from '../types';

export const GAMES: GameInfo[] = [
  // FLAGSHIP STRATEGY BOARD GAME
  {
    id: 'wallz',
    name: 'Wallz: Strategy Arena',
    subtitle: 'Tactical Maze & Wall Racing',
    description: 'Outsmart your opponent in a tactical race across the 9×9 arena. Move your pawn or deploy strategic walls to block their path!',
    icon: '🧱',
    badgeColor: '#f97316',
    category: 'Board',
    additionalCategories: ['Multiplayer', 'Brain'],
    playerCount: '1–2 Players',
    difficulty: 'Adaptive',
    estimatedTime: '3–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Be the first player to reach any square on the opposite goal edge of the 9×9 board.',
      'Each turn, perform exactly one action: move your pawn one square or place one of your 10 walls.',
      'Jump directly over an adjacent opponent; if a wall blocks the straight jump, jump diagonally!',
      'Use walls to create detours for your rival, but a wall can never completely seal every path to the goal!',
      'Play against the AI (Easy, Medium, Hard) or challenge a friend in local Pass & Play mode.'
    ],
    controls: [
      { key: 'Click / Tap', action: 'Move pawn or place wall' },
      { key: 'M', action: 'Select Move mode' },
      { key: 'H', action: 'Select Horizontal Wall mode' },
      { key: 'V', action: 'Select Vertical Wall mode' },
      { key: 'U', action: 'Undo action' },
      { key: 'R', action: 'Restart match' }
    ],
    tags: ['wallz', 'quoridor', 'strategy', 'board', 'tactics', 'maze', 'multiplayer', 'ai', 'turn-based', 'racing']
  },
  // TIER 1 - MUST BUILD FIRST
  {
    id: 'tic-tac-toe',
    name: 'Tic-Tac-Toe',
    description: 'Classic 3x3 strategy game. Play vs smart AI or friend with streak tracking.',
    icon: '❌',
    category: 'Board',
    additionalCategories: ['Quick Games', 'Multiplayer'],
    playerCount: '1–2 Players',
    difficulty: 'Easy',
    estimatedTime: '1 min',
    tier: 1,
    howToPlay: [
      'Take turns marking empty grid cells with X or O.',
      'Get three in a row horizontally, vertically, or diagonally to win.',
      'Switch AI difficulty (Easy, Medium, Hard) or challenge a friend locally.'
    ],
    controls: [
      { key: 'Click / Tap', action: 'Place your mark' },
      { key: 'R', action: 'Restart board' }
    ],
    tags: ['classic', 'xo', 'turn-based', 'quick']
  },
  {
    id: 'rock-paper-scissors',
    name: 'Rock Paper Scissors',
    description: 'Animated showdown against AI or player. High-energy rounds with streak counter.',
    icon: '✊',
    category: 'Quick Games',
    additionalCategories: ['Arcade', 'Party'],
    playerCount: '1–2 Players',
    difficulty: 'Casual',
    estimatedTime: '1 min',
    tier: 1,
    howToPlay: [
      'Rock beats Scissors, Scissors beats Paper, Paper beats Rock.',
      'Choose your move before the round countdown finishes.',
      'First to win the target rounds wins the match!'
    ],
    controls: [
      { key: 'Buttons / 1,2,3', action: 'Pick Rock, Paper, or Scissors' }
    ],
    tags: ['rps', 'quick', 'countdown', 'reaction']
  },
  {
    id: 'snake',
    name: 'Snake',
    description: 'The definitive retro arcade snake with wrap-around walls, progressive speed and high score save.',
    icon: '🐍',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '2 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Guide your snake to eat glowing food apples to grow longer and gain points.',
      'Snake wraps around outer walls. Avoid running into your own growing tail!',
      'Game speed ramps up as you score higher.'
    ],
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Change direction' },
      { key: 'Swipe / On-screen D-pad', action: 'Touch direction controls' },
      { key: 'Space', action: 'Pause / Resume' }
    ],
    tags: ['retro', 'arcade', 'speed', 'classic']
  },
  {
    id: 'math-rush',
    name: 'Math Rush',
    description: 'High-octane mental arithmetic sprint. Beat the timer and maintain your combo streak!',
    icon: '⚡',
    category: 'Brain',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '1 min',
    tier: 1,
    howToPlay: [
      'Answer fast mental math questions before the timer bar runs out.',
      'Consecutive correct answers trigger a Combo Multiplier.',
      'Select between Easy (+/-), Medium (*), and Hard (/ and mixed algebra).'
    ],
    controls: [
      { key: 'Number buttons / Keyboard', action: 'Select or type answer' },
      { key: 'Enter', action: 'Submit answer' }
    ],
    tags: ['numbers', 'puzzle', 'speed', 'educational', 'quiz']
  },
  {
    id: 'memory',
    name: 'Memory Match',
    description: 'Flip, match, and clear emoji pairs. Tests working memory across 4x4 and 6x6 grids.',
    icon: '🧠',
    category: 'Brain',
    additionalCategories: ['Puzzle', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '2 min',
    tier: 1,
    howToPlay: [
      'Click cards to flip and reveal hidden symbols.',
      'Find two matching symbols to clear them from the board.',
      'Complete the full board in the fewest moves and fastest time.'
    ],
    controls: [
      { key: 'Click / Tap', action: 'Flip card' }
    ],
    tags: ['cards', 'concentration', 'pairs', 'brain']
  },

  // TIER 2 - BOARD GAMES
  {
    id: 'connect-four',
    name: 'Connect 4',
    description: 'Vertical checkers drop duel. Connect four discs in a row before your opponent.',
    icon: '🟡',
    category: 'Board',
    additionalCategories: ['Multiplayer', 'Quick Games'],
    playerCount: '1–2 Players',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    tier: 2,
    howToPlay: [
      'Drop colored discs into one of 7 columns.',
      'Discs fall to the lowest unoccupied space in the selected column.',
      'Connect four of your discs horizontally, vertically, or diagonally to win.'
    ],
    controls: [
      { key: 'Column Click / 1-7 keys', action: 'Drop disc into column' }
    ],
    tags: ['board', 'gravity', 'strategy', 'pvp']
  },
  {
    id: 'checkers',
    name: 'Checkers',
    description: 'Playable 8x8 draughts with diagonal sliding, king promotion, and multi-jumps.',
    icon: '🏁',
    category: 'Board',
    additionalCategories: ['Multiplayer'],
    playerCount: '1–2 Players',
    difficulty: 'Medium',
    estimatedTime: '5 min',
    tier: 2,
    howToPlay: [
      'Move your pieces diagonally forward to vacant dark squares.',
      'Jump over opponent pieces to capture them.',
      'Reach the opposite end of the board to promote your piece to a King!'
    ],
    controls: [
      { key: 'Click piece & Click destination', action: 'Move or capture' }
    ],
    tags: ['board', 'draughts', 'classic', 'pvp']
  },
  {
    id: 'sudoku',
    name: 'Sudoku',
    subtitle: 'Classic 9×9 & Mini 6×6',
    description: 'Choose your Sudoku challenge — Classic 9×9 or Mini 6×6.',
    icon: '🔢',
    badgeColor: '#f97316',
    category: 'Puzzle',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player • Challenge Link',
    difficulty: 'Adaptive',
    estimatedTime: '2–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Choose Classic Sudoku (9×9 with 3×3 subgrids) or Mini Sudoku (6×6 with 2-row × 3-column boxes).',
      'Fill each row, column, and box without repeating digits (1–9 or 1–6).',
      'Use pencil Notes, Undo/Redo, Hints, Pause/Resume, or build your own validated custom puzzle.'
    ],
    controls: [
      { key: 'Click / Tap', action: 'Select cell' },
      { key: '1–9 / Backspace', action: 'Enter or erase number' },
      { key: 'N', action: 'Toggle Notes mode' },
      { key: 'Arrow Keys', action: 'Move selection' }
    ],
    tags: ['sudoku', 'mini-sudoku', 'classic', '6x6', '9x9', 'logic', 'numbers', 'puzzle', 'grid', 'custom']
  },
  {
    id: 'snakes-and-ladders',
    name: 'Snakes & Ladders',
    description: 'Classic 100-cell board race with smart AI opponents, animated dice, ladders, and snakes.',
    icon: '🪜',
    category: 'Board',
    additionalCategories: ['Party', 'Multiplayer'],
    playerCount: '1–4 Players',
    difficulty: 'Casual',
    estimatedTime: '5 min',
    tier: 2,
    howToPlay: [
      'Roll the 3D dice on your turn to advance across the 100-square board.',
      'Land on a ladder base to climb up to the upper square.',
      'Land on a snake head to slide down to its tail.',
      'Exact roll required to reach square 100 and claim victory!',
      'Play against 1 to 3 AI bots or pass-and-play with friends.'
    ],
    controls: [
      { key: 'Click Roll Dice / Space', action: 'Roll the 3D dice' }
    ],
    tags: ['dice', 'race', 'family', 'multiplayer', 'ai']
  },
  {
    id: 'ludo',
    name: 'Ludo',
    description: 'Authentic 4-token classic Ludo with smart AI difficulty tiers, 2–4 players, safe star cells, and captures.',
    icon: '🎲',
    category: 'Board',
    additionalCategories: ['Party', 'Multiplayer'],
    playerCount: '1–4 Players',
    difficulty: 'Casual',
    estimatedTime: '5–10 min',
    featured: true,
    tier: 2,
    howToPlay: [
      'Each player has 4 tokens starting in their colored home yard.',
      'Roll a 6 to bring a token out of base onto your starting cell.',
      'Rolling a 6 grants an extra bonus roll.',
      'Land on opponent tokens on normal cells to capture them back to base!',
      'Star squares and starting cells are safe zones where tokens cannot be captured.',
      'Navigate all 4 tokens around the board and into your home triangle to win!'
    ],
    controls: [
      { key: 'Click Dice to roll', action: 'Roll 3D die' },
      { key: 'Click Token', action: 'Select token to advance' }
    ],
    tags: ['ludo', 'parcheesi', 'dice', 'tokens', 'ai', 'classic']
  },

  // TIER 3 - ADVANCED GAMES
  {
    id: 'chess',
    name: 'Chess',
    description: 'Full tournament-rules chess. Check, checkmate, castling, en-passant & AI opponent.',
    icon: '♟️',
    category: 'Board',
    additionalCategories: ['Brain', 'Multiplayer'],
    playerCount: '1–2 Players',
    difficulty: 'Hard',
    estimatedTime: '10–15 min',
    tier: 3,
    howToPlay: [
      'Move your pieces according to legal FIDE chess rules.',
      'Defend your King and attack the opponent King until checkmate is reached.',
      'Supports Player vs AI or local Player vs Player with move history.'
    ],
    controls: [
      { key: 'Click piece & Click target square', action: 'Move piece' }
    ],
    tags: ['chess', 'grandmaster', 'tactics', 'strategy']
  },
  {
    id: 'tank-trouble',
    name: 'Tank Trouble',
    subtitle: 'Maze Ricochet Tank Battle',
    description: 'Navigate procedural maze corridors, bounce ricochet shots off walls, and outsmart AI or local rivals in real-time tank combat!',
    icon: '🛡️',
    badgeColor: '#f97316',
    category: 'Arcade',
    additionalCategories: ['Multiplayer', 'Quick Games'],
    playerCount: '1–2 Players',
    difficulty: 'Adaptive',
    estimatedTime: '2–4 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Drive through procedurally generated maze corridors and line up direct or bank-shot ricochets off walls.',
      'Play Single Player vs AI (Easy, Normal, Hard) or Local 2-Player simultaneous battle.',
      'Avoid getting hit by your own bouncing shells after they leave your barrel!',
      'First tank to win 3 rounds takes the match.'
    ],
    controls: [
      { key: 'WASD + Space', action: 'Player 1 Move & Fire' },
      { key: 'Arrows + Enter', action: 'Player 2 Move & Fire (2P)' },
      { key: 'Touch Pad + Fire', action: 'Mobile Controls' }
    ],
    tags: ['tank', 'tank-trouble', 'maze', 'ricochet', 'arcade', 'multiplayer', 'ai', 'battle']
  },
  {
    id: 'psych',
    name: 'Psych! Party',
    description: 'Wacky trivia bluffing party game. Write fake answers to trick other players!',
    icon: '🎭',
    category: 'Party',
    additionalCategories: ['Multiplayer', 'Brain'],
    playerCount: '2–6 Players',
    difficulty: 'Casual',
    estimatedTime: '3 min',
    tier: 3,
    howToPlay: [
      'A real obscure trivia fact or wacky prompt is displayed.',
      'Pass the device around: each player writes a clever, believable fake answer.',
      'All answers + the real one are shuffled. Everyone votes on which they think is true!',
      'Score points for guessing the truth, and for each fool who picks your bluff.'
    ],
    controls: [
      { key: 'Keyboard / Tap', action: 'Write bluffs & cast votes' }
    ],
    tags: ['party', 'bluff', 'trivia', 'social']
  },
  {
    id: 'imposter',
    name: 'Imposter',
    subtitle: 'Can you spot who doesn’t know the word?',
    description: 'Social deduction party word game. One player doesn’t know the secret word. Give subtle clues, blend in, and unmask the imposter!',
    icon: '🕵️‍♂️',
    category: 'Party',
    additionalCategories: ['Brain', 'Multiplayer', 'Quick Games'],
    playerCount: '3–8 Players',
    difficulty: 'Casual',
    estimatedTime: '3–5 min',
    tier: 3,
    howToPlay: [
      'Everyone knows the secret word except ONE Imposter.',
      'Take turns giving a short, clever clue about the secret word.',
      'The Imposter must blend in and fake their clue without knowing the word!',
      'Discuss, vote privately on who you suspect, and unmask the Imposter.',
      'If caught, the Imposter gets one last chance to steal victory by guessing the secret word!'
    ],
    controls: [
      { key: 'Pass & Play', action: 'Private role reveal & private voting' },
      { key: 'Text Input', action: 'Enter clues & final guess' }
    ],
    tags: ['imposter', 'party', 'social', 'words', 'deduction', 'multiplayer']
  },

  // TIER 4 / EXTRA QUICK GAMES
  {
    id: '2048',
    name: '2048',
    description: 'Join identical numbers and get to the legendary 2048 tile in this hypnotic slider.',
    icon: '🔢',
    category: 'Puzzle',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    featured: true,
    tier: 4,
    howToPlay: [
      'Swipe or use arrow keys to slide all tiles in one of 4 directions.',
      'When two tiles with the same number collide, they merge into one with double value.',
      'Try to reach 2048 before the board fills up completely!'
    ],
    controls: [
      { key: 'Arrow Keys / Swipe', action: 'Slide board' }
    ],
    tags: ['slide', 'merge', 'numbers', 'addictive']
  },
  {
    id: 'minesweeper',
    name: 'Minesweeper',
    description: 'Classic PC logic game. Uncover numbers, flag bombs, and sweep the minefield safely.',
    icon: '💣',
    category: 'Puzzle',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    tier: 4,
    howToPlay: [
      'Left click to uncover squares. Number indicates adjacent hidden mines.',
      'Right click or Toggle Flag button to place protective warning flags on mines.',
      'Uncover all non-mine tiles to win!'
    ],
    controls: [
      { key: 'Left Click / Tap', action: 'Reveal tile' },
      { key: 'Right Click / Flag Mode', action: 'Flag suspected mine' }
    ],
    tags: ['mines', 'logic', 'retro', 'sweep']
  },
  {
    id: 'pong',
    name: 'Pong Retro',
    description: 'Original table tennis showdown. Crisp physics, responsive paddles, 1P vs AI or 2P.',
    icon: '🏓',
    category: 'Arcade',
    additionalCategories: ['Multiplayer', 'Quick Games'],
    playerCount: '1–2 Players',
    difficulty: 'Casual',
    estimatedTime: '2 min',
    tier: 4,
    howToPlay: [
      'Control your paddle to deflect the speeding ball back into the opponent court.',
      'Angle your hits by striking with paddle edges.',
      'First to 7 points takes the arcade trophy!'
    ],
    controls: [
      { key: 'W/S or Up/Down', action: 'Move paddle' },
      { key: 'Touch slide', action: 'Mobile paddle control' }
    ],
    tags: ['retro', 'pong', 'arcade', 'table-tennis']
  },
  {
    id: 'breakout',
    name: 'Breakout',
    description: 'Smash colorful brick walls with ball bounces. High scores and satisfying cascades.',
    icon: '🧱',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    tier: 4,
    howToPlay: [
      'Bounce the ball with your bottom paddle to demolish all rows of brick blocks.',
      'Keep the ball in play without letting it fall past your paddle.',
      'Clear the entire wall to claim victory!'
    ],
    controls: [
      { key: 'Arrow Keys / Mouse / Touch', action: 'Move paddle horizontally' },
      { key: 'Space', action: 'Launch ball' }
    ],
    tags: ['brick', 'breakout', 'retro', 'arcade']
  },
  {
    id: 'reaction-test',
    name: 'Reaction Test',
    description: 'Formula starting-grid reaction challenge! Watch the 5 overhead gantry lights illuminate, wait for lights out, and react down to the millisecond.',
    icon: '⏱️',
    category: 'Quick Games',
    additionalCategories: ['Arcade', 'Brain'],
    playerCount: '1-2 Players',
    difficulty: 'Casual',
    estimatedTime: '1-2 min',
    tier: 3,
    howToPlay: [
      'Enter the cockpit and stage for race start. Five gantry lights illuminate in sequence.',
      'Hold still during the randomized interval. Any tap before lights extinguish is a False Start!',
      'The instant all 5 lights turn OFF simultaneously, tap immediately to record your reaction time.'
    ],
    controls: [
      { key: 'Tap / Click', action: 'Launch Reaction' }
    ],
    tags: ['reflex', 'formula', 'racing', 'cockpit', 'speed', 'test']
  },
  {
    id: 'dots-and-boxes',
    name: 'Dots & Boxes',
    description: 'Strategic pencil-and-paper classic on a 5×5 box grid. Connect dots, capture territory, and outsmart your opponent across 25 boxes.',
    icon: '📦',
    category: 'Board',
    additionalCategories: ['Brain', 'Multiplayer'],
    playerCount: '1–2 Players',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    tier: 4,
    howToPlay: [
      'Take turns drawing horizontal or vertical lines between adjacent dots on the 6×6 dot grid.',
      'Completing the fourth side of a box captures it for 1 point and awards an immediate bonus turn!',
      'The game ends when all 25 boxes are captured. Most captured boxes wins!'
    ],
    controls: [
      { key: 'Click / Tap edge', action: 'Draw connecting line' }
    ],
    tags: ['dots', 'boxes', 'strategy', 'grid']
  },
  {
    id: 'wordle',
    name: 'Word Quest',
    description: 'Guess the hidden 5-letter word in 6 attempts with color-coded feedback hints.',
    icon: '🔤',
    category: 'Brain',
    additionalCategories: ['Puzzle', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '3 min',
    tier: 4,
    howToPlay: [
      'Guess a secret 5-letter word in 6 tries.',
      '🟩 GREEN: Letter is in the word and in the correct spot.',
      '🟨 YELLOW: Letter is in the word but wrong spot.',
      '⬛ GRAY: Letter is not in the word at all.'
    ],
    controls: [
      { key: 'Keyboard / Virtual keys', action: 'Type letters' },
      { key: 'Enter', action: 'Submit guess' }
    ],
    tags: ['word', 'wordle', 'vocabulary', 'puzzle']
  },
  {
    id: 'retro-racing',
    name: 'Highway Rush',
    subtitle: 'Traffic Rider Style Highway Racer',
    description: 'High-speed perspective highway traffic racer. Weave through multi-lane traffic, perform thrilling near-misses, and rack up combo multipliers!',
    icon: '🏎️',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '2 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Accelerate with W / Up Arrow / Gas pedal and steer smoothly through 4 highway lanes.',
      'Anticipate AI traffic behavior and weave through open gaps at high speed.',
      'Perform close-call Near Misses (>95 km/h) to earn bonus points and stack up combo multipliers!',
      'Avoid high-speed rear-end and lateral collisions with traffic.'
    ],
    controls: [
      { key: 'W / ↑ / Gas', action: 'Accelerate' },
      { key: 'S / ↓ / Space / Brake', action: 'Brake / Decelerate' },
      { key: 'A / D or ← / →', action: 'Steer Left / Right' },
      { key: 'P / Esc', action: 'Pause / Resume' }
    ],
    tags: ['racing', 'arcade', 'traffic-rider', 'highway', 'speed', 'near-miss']
  },
  {
    id: 'scribble',
    name: 'Scribble',
    subtitle: 'Draw, Guess & Laugh Together',
    description: 'Real-time party drawing and guessing game. Pick a secret word, sketch on the live canvas, and race against friends to guess!',
    icon: '🎨',
    category: 'Party',
    additionalCategories: ['Multiplayer', 'Quick Games'],
    playerCount: '2–8 Players',
    difficulty: 'Casual',
    estimatedTime: '3–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'The current drawer picks one of 3 hidden words and sketches it on the canvas.',
      'Other players type guesses into the chat before time runs out.',
      'Faster correct guesses earn maximum points! Hints reveal letter by letter as time ticks.'
    ],
    controls: [
      { key: 'Mouse / Touch', action: 'Draw, pick colors and brush sizes' },
      { key: 'Chat Input', action: 'Type guesses' }
    ],
    tags: ['scribble', 'drawing', 'party', 'multiplayer', 'words', 'guess']
  },
  {
    id: 'business-tycoon',
    name: 'Business Tycoon',
    subtitle: 'Indian Property Trading Board Game',
    description: 'Classic Indian property-trading board game. Roll the dice, acquire prime city properties across India, develop houses and hotels, collect rent, and bankrupt your rivals!',
    icon: '🏛️',
    category: 'Board',
    additionalCategories: ['Multiplayer', 'Party'],
    playerCount: '2–4 Players',
    difficulty: 'Medium',
    estimatedTime: '10–20 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Roll a pair of dice to move clockwise around the 40-tile perimeter board across Indian metros.',
      'Purchase unowned cities, railway stations, and utilities when you land on them.',
      'Collect rent when opponents land on your properties; complete color monopolies to double base rent.',
      'Construct houses and luxury hotels to multiply your rent and drive rivals into bankruptcy.'
    ],
    controls: [
      { key: 'Roll Dice / Space', action: 'Roll the pair of dice' },
      { key: 'Click / Tap', action: 'Inspect property deed cards, buy, and build' },
      { key: 'End Turn', action: 'Pass turn to next player' }
    ],
    tags: ['board', 'business', 'monopoly', 'property', 'trading', 'dice', 'pass-and-play', 'ai', 'india']
  },
  {
    id: 'typing-speed-rush',
    name: 'Typing Speed Rush',
    subtitle: 'Arcade Typing Racer',
    description: 'High-octane arcade typing racer! Speed through neon streets and retro tracks by typing phrases fast and accurately across 4 adrenaline-pumping modes.',
    icon: '⚡',
    category: 'Arcade',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '1–3 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Type the highlighted letters and phrases on screen as quickly and accurately as possible.',
      'Correct letters accelerate your runner; mistakes trigger a brief slowdown.',
      'Build continuous streaks to ignite nitro boost multipliers and hit maximum velocity.',
      'Conquer 4 game modes: Speed Run, Endless Rush, Time Attack, and Practice!'
    ],
    controls: [
      { key: 'Keyboard', action: 'Type displayed words / letters' },
      { key: 'Esc / P', action: 'Pause / Resume race' },
      { key: 'R', action: 'Restart current mode' }
    ],
    tags: ['typing', 'speed', 'arcade', 'runner', 'wpm', 'words', 'racing', 'retro']
  },
  {
    id: 'flappy-rush',
    name: 'Flappy Rush',
    subtitle: 'Arcade Aerial Dash',
    description: 'Fly Pip the aviator bird through challenging emerald pipe towers. Tap or press Space to flap, dodge obstacles, and beat your high score!',
    icon: '🐤',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '1–2 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Tap the screen or press Space / Arrow Up to flap your wings and gain altitude.',
      'Gravity continuously pulls you downward; time your flaps to thread the needle through pipe gaps.',
      'Collect glowing speed gems in each gap for bonus sparkles.',
      'Avoid colliding with the obstacle towers, ground, or ceiling boundaries!'
    ],
    controls: [
      { key: 'Space / Up / Click', action: 'Flap wings' },
      { key: 'Esc / P', action: 'Pause / Resume' },
      { key: 'R', action: 'Restart flight' }
    ],
    tags: ['flappy', 'arcade', 'retro', 'bird', 'flying', 'runner', 'high-score', 'skill']
  },
  {
    id: 'block-stack',
    name: 'Block Stack',
    subtitle: 'Classic Falling-Block Puzzle',
    description: 'Stack and rotate falling geometric blocks to clear horizontal lines, trigger epic multi-line combos, and climb through high-speed levels.',
    icon: '🧱',
    category: 'Puzzle',
    additionalCategories: ['Arcade', 'Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '3–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Move and rotate falling tetromino blocks to fill complete horizontal rows.',
      'Completed rows vanish instantly, awarding points and collapsing upper blocks downward.',
      'Clear multiple rows simultaneously (up to 4 with a Quad Cleansweep) for massive score bonuses.',
      'Use the Hold slot (C or Shift) to stash tricky pieces for opportune moments.',
      'Watch your drop shadow (ghost piece) and use Hard Drop (Space) to instantly slam blocks into place!'
    ],
    controls: [
      { key: '← / → or A / D', action: 'Move piece Left / Right' },
      { key: '↑ / W / X', action: 'Rotate Clockwise' },
      { key: 'Z', action: 'Rotate Counter-Clockwise' },
      { key: '↓ / S', action: 'Soft Drop' },
      { key: 'Space', action: 'Hard Drop (Slam)' },
      { key: 'C / Shift', action: 'Hold Piece' },
      { key: 'P / Esc', action: 'Pause / Resume' }
    ],
    tags: ['puzzle', 'blocks', 'tetris', 'stack', 'falling', 'arcade', 'retro', 'lines', 'brain']
  },
  {
    id: 'moonshot',
    name: 'Moonshot: Rocket Rescue',
    subtitle: 'Retro Flash Arcade Lander',
    description: 'Nostalgic 2D Flash-era rocket rescue! Maneuver low-gravity lunar terrain, blast floating orbital targets, manage fuel, deploy mechanical landing gear, and touch down safely.',
    icon: '🚀',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Medium',
    estimatedTime: '2–4 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Use Up or W to ignite your rocket thrusters. Gravity constantly pulls you towards the moon.',
      'Steer with Left/Right or A/D. Rocket inertia and momentum continue after releasing thrust.',
      'Fire plasma bolts with Space to destroy bubbles, asteroids, and orbital satellites for score.',
      'Deploy your mechanical landing gear with G before approaching any landing pad. Touching down without gear or at excessive speed or tilt will cause an explosive crash!',
      'Safe landing locks your craft, refills fuel, replenishes ammo, and awards 3 points.'
    ],
    controls: [
      { key: '↑ / W', action: 'Ignite Thrusters' },
      { key: '← / → or A / D', action: 'Rotate Left / Right' },
      { key: 'Space', action: 'Fire Projectile' },
      { key: 'G', action: 'Deploy / Retract Landing Gear' },
      { key: 'R', action: 'Restart Flight' },
      { key: 'Esc / P', action: 'Pause / Resume' }
    ],
    tags: ['moonshot', 'rocket', 'lander', 'flash', 'retro', 'arcade', 'physics', 'space', 'shooting', 'rescue']
  },
  {
    id: 'cake-stack',
    name: 'Cake Stack',
    subtitle: 'Perfect Layers Bakery Arcade',
    description: 'Bake the tallest dessert masterpiece! Time your drops with precision, slice off overhangs, and trigger golden combos across 4 delicious modes.',
    icon: '🎂',
    badgeColor: '#f97316',
    category: 'Arcade',
    additionalCategories: ['Quick Games', 'Multiplayer', 'Party'],
    playerCount: '1–4 Players',
    difficulty: 'Adaptive',
    estimatedTime: '2–3 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'A cake layer moves continuously back and forth above the pastry stack.',
      'Tap anywhere, press Space, or click the DROP button to drop the layer.',
      'Align the layer with the one below it. Any overhanging slice will be cleanly cut off!',
      'Land a PERFECT placement to preserve 100% of the cake width and build a golden combo multiplier!',
      'Avoid running out of width or completely missing the stack.'
    ],
    controls: [
      { key: 'Space / Click / Tap', action: 'Drop Cake Layer' },
      { key: 'P / Esc', action: 'Pause / Resume' },
      { key: 'R', action: 'Restart Game' }
    ],
    tags: ['cake', 'stack', 'tower', 'arcade', 'baking', 'dessert', 'timing', 'combo', 'pass-and-play', 'casual']
  },
  {
    id: 'word-search',
    name: 'Word Search',
    subtitle: 'Classic & Custom Grid Hunt',
    description: 'Hunt hidden words across 8 directions, create your own custom word search puzzles, and share instant challenge links with friends.',
    icon: '🔍',
    badgeColor: '#f97316',
    category: 'Puzzle',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player • Challenge Link',
    difficulty: 'Adaptive',
    estimatedTime: '2–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Choose Easy, Medium, Hard, or Expert difficulty — or tap Create Your Own to build a custom puzzle.',
      'Drag across adjacent letters horizontally, vertically, or diagonally (including backward on Hard/Expert) to highlight hidden words.',
      'Use limited Hints if you get stuck to reveal the starting letter of an unfound word.',
      'Tap Challenge to copy a self-contained link so a friend gets the exact same grid and word list.'
    ],
    controls: [
      { key: 'Click / Touch + Drag', action: 'Select Word Sequence' },
      { key: 'Create Your Own', action: 'Build & Preview Custom Puzzle' },
      { key: 'Hint', action: 'Highlight Starting Cell' }
    ],
    tags: ['word', 'word-search', 'puzzle', 'vocabulary', 'brain', 'custom', 'challenge', 'grid']
  },
  {
    id: 'queens',
    name: 'Queens',
    subtitle: 'Daily & Custom Region Logic',
    description: 'Place exactly N Queens—one in every row, column, and colored region—with no two Queens touching, even diagonally. Includes a custom board creator and friend challenge links!',
    icon: '👑',
    badgeColor: '#f59e0b',
    category: 'Puzzle',
    additionalCategories: ['Brain', 'Quick Games'],
    playerCount: '1 Player • Challenge Link',
    difficulty: 'Adaptive',
    estimatedTime: '2–4 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Place exactly one Queen in every row, every column, and every colored region.',
      'No two Queens may touch each other—not even diagonally adjacent cells.',
      'Non-adjacent Queens may share the same long diagonal.',
      'Tap once to mark X, tap again to place a Queen, and tap a third time to clear.',
      'Use Daily Challenge, Random mode (Easy/Medium/Hard), or build & share your own unique-solution board in Create Board.'
    ],
    controls: [
      { key: 'Tap / Click', action: 'Cycle X → Queen → Clear' },
      { key: 'Create Board', action: 'Paint regions & verify unique solution' },
      { key: 'Challenge', action: 'Share or load puzzle code / URL' }
    ],
    tags: ['queens', 'logic', 'puzzle', 'daily', 'brain', 'regions', 'custom', 'challenge', 'streak']
  },
  {
    id: 'archery-range',
    name: 'Archers Combat',
    subtitle: 'Physics Bow Battle vs AI',
    description: 'Battle waves of dynamically spawned AI enemy archers! Aim with real gravity trajectories, land critical headshots, and survive escalating waves.',
    icon: '🏹',
    badgeColor: '#f97316',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '2–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Aim anywhere on the battlefield and hold mouse button or touch to draw your bow.',
      'Release to fire gravity-driven arrows at dynamically spawned AI enemy archers.',
      'Enemy archers calculate ballistic trajectories and attack independently—take them down fast!',
      'Headshots deal 1.8× critical damage. Clearing each wave heals +20 HP.'
    ],
    controls: [
      { key: 'Mouse / Touch Drag', action: 'Aim Bow Angle' },
      { key: 'Hold & Release', action: 'Draw & Fire Arrow' },
      { key: 'Aim Guide Toggle', action: 'Show/Hide Short Trajectory Preview' }
    ],
    tags: ['archers', 'archery', 'combat', 'bow', 'arrow', 'ai', 'waves', 'physics', 'arcade']
  },
  {
    id: 'formula-apex',
    name: 'Formula Apex',
    subtitle: 'Pseudo-3D Circuit Time Trial',
    description: 'Race an Interlagos-inspired pseudo-3D circuit! Master the 7-speed gearbox, dynamic racing line, 150/100/50m braking boards, and beat your own ghost car.',
    icon: '🏎️',
    badgeColor: '#ef4444',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '2–5 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Choose your Bored Have Fun Formula team and driver, then cross the Start/Finish line to begin timed laps.',
      'Follow the dynamic racing line: Green = full throttle, Yellow = lift, Red = brake zone.',
      'Watch the 150m, 100m, and 50m braking boards; carrying too much speed causes understeer.',
      'Set a personal best lap to race against your translucent Ghost Car and save your time to the local leaderboard.'
    ],
    controls: [
      { key: '↑ / W', action: 'Accelerate' },
      { key: '↓ / S', action: 'Brake' },
      { key: '← / → or A / D', action: 'Steer' },
      { key: 'L / C / M / R', action: 'Line / Tilt / Mute / Restart' }
    ],
    tags: ['formula', 'racing', 'f1', 'interlagos', 'arcade', 'time-trial', 'ghost', 'pseudo-3d']
  },
  {
    id: 'whack-a-mole',
    name: 'Whack-a-Mole',
    subtitle: 'Classic Reflex Arcade',
    description: 'Bonk mischievous moles as they pop from the burrows! Chain combos, snatch Golden & Fast moles, and dodge Bomb moles across Classic, Survival, and Practice modes.',
    icon: '🔨',
    badgeColor: '#f59e0b',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '1–2 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Tap or click moles as soon as they pop up from the 3×3 grid of burrows.',
      'Build consecutive hits for combo multipliers up to ×5. Golden moles award +50 bonus points and Fast moles give +25.',
      'Avoid Bomb moles—hitting them deducts 30 points in Classic or costs a life in Survival.',
      'Choose Classic (60s blitz), Survival (5 lives), or Practice (no timer or penalties).'
    ],
    controls: [
      { key: 'Click / Tap', action: 'Whack Mole' },
      { key: 'P / Esc', action: 'Pause / Resume' },
      { key: 'R', action: 'Restart After Game Over' }
    ],
    tags: ['whack-a-mole', 'whack', 'mole', 'reflex', 'arcade', 'quick', 'combo', 'survival', 'practice']
  },
  {
    id: 'baseball-arcade',
    name: 'Baseball Arcade',
    subtitle: 'Behind-the-Plate Batting',
    description: 'Step up to the plate in a behind-the-batter stadium view! Time fastballs, slowballs, curveballs, and changeups to launch massive home runs across Classic, Home Run Challenge, and Practice modes.',
    icon: '⚾',
    badgeColor: '#ef4444',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '1–3 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Watch the pitcher from behind the batter and judge the incoming pitch speed and break.',
      'Press Space, click, or tap the SWING button right as the baseball crosses home plate.',
      'Perfect timing crushes a home run; early pulls left, late pushes right, and very early/late fouls off.',
      'Choose Classic (3 strikes), Home Run Challenge (60s blitz), or Practice (live timing feedback in ms).'
    ],
    controls: [
      { key: 'Space / Click / Tap', action: 'Swing Bat' },
      { key: 'P / Esc', action: 'Pause / Resume' },
      { key: 'R', action: 'Restart Match' }
    ],
    tags: ['baseball', 'batting', 'homerun', 'sports', 'arcade', 'timing', 'stadium', 'quick']
  },
  {
    id: 'air-hockey',
    name: 'Air Hockey',
    subtitle: 'Neon Arcade Table',
    description: 'Fast-paced top-down arcade air hockey! Substepped puck physics, smart predictive AI across 3 difficulties, Local 2-Player mode on shared desktop or phone, and solo Practice mode.',
    icon: '🏒',
    badgeColor: '#0ea5e9',
    category: 'Arcade',
    additionalCategories: ['Multiplayer', 'Quick Games', 'Party'],
    playerCount: '1–2 Players',
    difficulty: 'Adaptive',
    estimatedTime: '2–4 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Strike the puck into the opponent’s glowing goal while defending your own.',
      'Play solo vs predictive AI (Easy, Normal, Hard), Local 2-Player on one device, or Practice mode to hit the top Target Zone.',
      'Default match is First to 7 goals; customize to 5, 7, or 10 from the menu.',
      'Keep your paddle inside your half and use bank shots off the side rails and rounded corners!'
    ],
    controls: [
      { key: 'Mouse / Drag / WASD', action: 'Player 1 Paddle (Bottom)' },
      { key: 'Arrow Keys / Top Touch', action: 'Player 2 Paddle (Local 2P)' },
      { key: 'P / Esc', action: 'Pause / Resume' },
      { key: 'R', action: 'Rematch After Game Over' }
    ],
    tags: ['air-hockey', 'hockey', 'puck', 'arcade', 'multiplayer', '2-player', 'ai', 'sports', 'quick']
  },
  {
    id: 'mini-golf',
    name: 'Mini Golf Arcade',
    subtitle: '9-Hole Physics Course',
    description: 'Pull back, aim off banked walls, and putt through windmills, moving blockers, bridges, tunnels, and sand traps across 9 handcrafted miniature golf holes!',
    icon: '⛳',
    badgeColor: '#22c55e',
    category: 'Arcade',
    additionalCategories: ['Quick Games'],
    playerCount: '1 Player',
    difficulty: 'Adaptive',
    estimatedTime: '3–6 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Click or touch and drag backwards anywhere on the course to set shot direction and power.',
      'Release to putt the ball! Stronger pulls travel farther; use the dotted reflection guide for bank shots.',
      'Navigate bumpers, ramps, slopes, sand traps, water hazards, bridges, tunnels, rotating windmills, and moving obstacles.',
      'Play Classic Course (9 holes in sequence), Quick Play (single random hole), or Practice Mode (unlimited strokes).'
    ],
    controls: [
      { key: 'Click / Touch + Drag', action: 'Aim & Set Shot Power' },
      { key: 'Release', action: 'Putt Ball' },
      { key: 'R', action: 'Restart Current Hole' },
      { key: 'P / Esc', action: 'Pause / Resume' }
    ],
    tags: ['mini-golf', 'golf', 'putting', 'physics', 'sports', 'arcade', 'windmill', 'courses', 'par', 'quick']
  },
  {
    id: 'carrom',
    name: 'Carrom Board',
    subtitle: 'Classic Strike & Pocket',
    description: 'Top-down Carrom Board with realistic coin-to-coin physics, Queen cover rules, smart AI opponent, Local 2-Player, and Practice mode.',
    icon: '🎯',
    badgeColor: '#f97316',
    category: 'Board',
    additionalCategories: ['Arcade', 'Multiplayer'],
    playerCount: '1–2 Players',
    difficulty: 'Adaptive',
    estimatedTime: '4–8 min',
    featured: true,
    tier: 1,
    howToPlay: [
      'Slide the striker along your baseline using the slider or by dragging it sideways.',
      'Drag backwards from the striker to set angle and shot power, then release to strike.',
      'Player 1 pockets White coins; Player 2 / AI pockets Black coins.',
      'Sinking your own coin continues your turn. Pocketing the Red Queen requires covering it by sinking your own coin on the same or next shot (+3 bonus pts).',
      'Pocketing the striker is a foul: your turn ends and 1 of your pocketed coins returns to the center.'
    ],
    controls: [
      { key: 'Baseline Slider / Drag', action: 'Position striker on baseline' },
      { key: 'Drag Back from Striker', action: 'Aim & set shot power' },
      { key: 'Release', action: 'Strike coin' },
      { key: 'R', action: 'Restart match' }
    ],
    tags: ['carrom', 'board', 'tabletop', 'pool', 'strike', 'physics', 'ai', '2-player']
  }
];

export const CATEGORIES = [
  'All',
  'Arcade',
  'Puzzle',
  'Board',
  'Brain',
  'Multiplayer',
  'Quick Games',
  'Party'
] as const;
