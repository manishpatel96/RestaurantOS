import React, { useMemo, useState } from 'react';
import { Trophy, Sparkles, Gamepad2, Brain, Disc3, CheckCircle2, Copy, Check, Star } from 'lucide-react';
import { Button, Input, Modal } from '../ui/Primitives';

const TRIVIA_BANK = [
  {
    q: 'Which aromatic spice is known as the "Queen of Spices" in Indian cooking?',
    opts: ['Green Cardamom', 'Cumin', 'Turmeric', 'Mustard Seed'],
    ans: 0,
  },
  {
    q: 'What gives Butter Chicken (Murgh Makhani) its signature velvety tangy finish?',
    opts: ['Tamarind & coconut', 'Tomatoes, butter & kasuri methi', 'Mustard oil & fennel', 'Saffron & vinegar'],
    ans: 1,
  },
  {
    q: 'Dum cooking seals a pot with dough so dishes cook gently in what?',
    opts: ['Direct high flame', 'Their own aromatic steam', 'Deep oil immersion', 'Cold smoke'],
    ans: 1,
  },
  {
    q: 'Which rice grain variety is aged 12–24 months for fluffy royal biryani?',
    opts: ['Arborio', 'Long-grain Basmati', 'Sushi Japonica', 'Red Matta'],
    ans: 1,
  },
  {
    q: 'Neapolitan wood-fired pizza bakes in ~90 seconds at roughly what temperature?',
    opts: ['180°C', '250°C', '430°C+', '120°C'],
    ans: 2,
  },
];

const MEMORY_EMOJIS = ['🍕', '🍛', '🌮', '🧁', '🥭', '🍹'];

const WHEEL_SEGMENTS = [
  { label: '+15 pts', pts: 15, won: true, color: '#f97316' },
  { label: '+30 pts', pts: 30, won: true, color: '#10b981' },
  { label: 'Bonus!', pts: 40, won: true, color: '#8b5cf6' },
  { label: 'Try Again', pts: 0, won: false, color: '#64748b' },
  { label: '+25 pts', pts: 25, won: true, color: '#0ea5e9' },
  { label: 'Jackpot!', pts: 50, won: true, color: '#eab308' },
];

export function TableGamesHubModal({
  open,
  onClose,
  restaurantName = 'RestaurantOS',
  tableNumber = 'T1',
  gamesData,
  primaryColor = '#F97316',
  onSubmitScore,
}) {
  const setting = gamesData?.setting || {};
  const enabledGames = Array.isArray(setting.enabledGames) && setting.enabledGames.length
    ? setting.enabledGames
    : ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'];
  const leaderboard = gamesData?.leaderboard || [];

  const [playerName, setPlayerName] = useState('Table Guest');
  const [playerPhone, setPlayerPhone] = useState('');
  const [activeGame, setActiveGame] = useState(enabledGames[0] || 'FOOD_TRIVIA');
  const [rewardBanner, setRewardBanner] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Trivia state
  const [qIdx, setQIdx] = useState(0);
  const [triviaCorrect, setTriviaCorrect] = useState(0);
  const [triviaDone, setTriviaDone] = useState(false);

  // Wheel state
  const [wheelDeg, setWheelDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);

  // Memory Match state
  const shuffledDeck = useMemo(
    () =>
      [...MEMORY_EMOJIS, ...MEMORY_EMOJIS]
        .map((emoji, idx) => ({ id: idx, emoji }))
        .sort(() => Math.random() - 0.5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open]
  );
  const [deck, setDeck] = useState(shuffledDeck);
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);

  const submitResult = async ({ gameType, score, won }) => {
    try {
      const res = await onSubmitScore({
        playerName: playerName.trim() || `Table ${tableNumber} Guest`,
        playerPhone: playerPhone.trim() || undefined,
        gameType,
        score,
        won,
      });
      setRewardBanner(res);
    } catch {
      // handled gracefully
    }
  };

  const handleTriviaAnswer = (optIdx) => {
    if (triviaDone) return;
    const correct = TRIVIA_BANK[qIdx].ans === optIdx;
    const nextCorrect = triviaCorrect + (correct ? 1 : 0);
    setTriviaCorrect(nextCorrect);

    if (qIdx + 1 >= TRIVIA_BANK.length) {
      setTriviaDone(true);
      const pts = nextCorrect * 20;
      submitResult({ gameType: 'FOOD_TRIVIA', score: pts, won: nextCorrect >= 3 });
    } else {
      setQIdx(qIdx + 1);
    }
  };

  const resetTrivia = () => {
    setQIdx(0);
    setTriviaCorrect(0);
    setTriviaDone(false);
    setRewardBanner(null);
  };

  const handleSpinWheel = () => {
    if (spinning) return;
    setSpinning(true);
    setRewardBanner(null);
    const chosenIdx = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segAngle = 360 / WHEEL_SEGMENTS.length;
    const targetDeg = wheelDeg + 1440 + (360 - chosenIdx * segAngle - segAngle / 2);
    setWheelDeg(targetDeg);
    setTimeout(() => {
      setSpinning(false);
      const prize = WHEEL_SEGMENTS[chosenIdx];
      submitResult({ gameType: 'SPIN_WHEEL', score: prize.pts, won: prize.won });
    }, 2600);
  };

  const resetMemory = () => {
    setDeck(
      [...MEMORY_EMOJIS, ...MEMORY_EMOJIS]
        .map((emoji, idx) => ({ id: idx, emoji }))
        .sort(() => Math.random() - 0.5)
    );
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setRewardBanner(null);
  };

  const handleCardFlip = (idx) => {
    if (flipped.includes(idx) || matched.includes(idx) || flipped.length >= 2) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].emoji === deck[b].emoji) {
        const nextMatched = [...matched, a, b];
        setMatched(nextMatched);
        setFlipped([]);
        if (nextMatched.length === deck.length) {
          const score = Math.max(20, 140 - nextMoves * 6);
          submitResult({ gameType: 'MEMORY_MATCH', score, won: true });
        }
      } else {
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const gameTabs = [
    { id: 'FOOD_TRIVIA', label: 'Culinary Trivia', icon: Brain },
    { id: 'SPIN_WHEEL', label: 'Spin & Win', icon: Disc3 },
    { id: 'MEMORY_MATCH', label: 'Memory Match', icon: Gamepad2 },
  ].filter((t) => enabledGames.includes(t.id));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${restaurantName} · Table ${tableNumber} Games & Rewards`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="p-3.5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow"
              style={{ backgroundColor: primaryColor }}
            >
              <Trophy className="w-5 h-5 text-white" />
            </span>
            <div>
              <p className="text-xs font-extrabold">
                {setting.welcomeMessage || 'Play while your chef prepares your order & win loyalty points!'}
              </p>
              <p className="text-[11px] text-slate-300">
                Win up to {setting.pointsPerWin || 25} loyalty pts per win (max {setting.maxPointsPerSession || 100} pts/session)
              </p>
            </div>
          </div>
          {setting.rewardCouponCode && (
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-mono font-bold shrink-0">
              Coupon: {setting.rewardCouponCode}
            </span>
          )}
        </div>

        {/* Player Nickname & Optional Loyalty Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Player Name (Shown on Table Leaderboard)"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Your name"
          />
          <Input
            label="Mobile Number (Optional — credit Loyalty Points)"
            value={playerPhone}
            onChange={(e) => setPlayerPhone(e.target.value)}
            placeholder="e.g. 9876543210"
          />
        </div>

        {/* Game Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {gameTabs.map((gt) => {
            const Icon = gt.icon;
            const active = activeGame === gt.id;
            return (
              <button
                key={gt.id}
                type="button"
                onClick={() => {
                  setActiveGame(gt.id);
                  setRewardBanner(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all ${
                  active ? 'text-white border-transparent shadow-md' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
                style={active ? { backgroundColor: primaryColor } : undefined}
              >
                <Icon className="w-3.5 h-3.5" /> {gt.label}
              </button>
            );
          })}
        </div>

        {rewardBanner && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 animate-scale-pop">
            <div className="flex items-center gap-2 text-emerald-900 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Score recorded!{' '}
                {rewardBanner.pointsAwarded > 0
                  ? `You earned +${rewardBanner.pointsAwarded} loyalty points!`
                  : 'Good try — play again to climb the table leaderboard!'}
              </span>
            </div>
            {rewardBanner.rewardCouponCode && rewardBanner.pointsAwarded > 0 && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(rewardBanner.rewardCouponCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
              >
                {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedCode ? 'Copied' : rewardBanner.rewardCouponCode}
              </button>
            )}
          </div>
        )}

        <div className="grid md:grid-cols-12 gap-4">
          {/* Active Game Play Area */}
          <div className="md:col-span-7 p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
            {activeGame === 'FOOD_TRIVIA' && (
              !triviaDone ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>Question {qIdx + 1} of {TRIVIA_BANK.length}</span>
                    <span>Score: {triviaCorrect * 20} pts</span>
                  </div>
                  <p className="font-display font-extrabold text-sm text-slate-900">
                    {TRIVIA_BANK[qIdx].q}
                  </p>
                  <div className="space-y-2">
                    {TRIVIA_BANK[qIdx].opts.map((opt, oi) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleTriviaAnswer(oi)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:bg-orange-50/40 text-xs font-bold text-slate-800 transition-all"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="font-display text-lg font-extrabold text-slate-900">
                    You scored {triviaCorrect} / {TRIVIA_BANK.length}!
                  </p>
                  <Button size="sm" onClick={resetTrivia}>Play Trivia Again</Button>
                </div>
              )
            )}

            {activeGame === 'SPIN_WHEEL' && (
              <div className="flex flex-col items-center py-2 space-y-4">
                <div className="relative">
                  <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-slate-900 mx-auto mb-1" />
                  <div
                    className="w-44 h-44 rounded-full border-4 border-slate-900 shadow-lg relative overflow-hidden transition-transform duration-[2500ms] ease-out flex items-center justify-center"
                    style={{
                      transform: `rotate(${wheelDeg}deg)`,
                      background: `conic-gradient(${WHEEL_SEGMENTS.map(
                        (s, i) => `${s.color} ${(i * 100) / WHEEL_SEGMENTS.length}% ${((i + 1) * 100) / WHEEL_SEGMENTS.length}%`
                      ).join(', ')})`,
                    }}
                  >
                    <div className="w-10 h-10 rounded-full bg-white border-2 border-slate-900 shadow flex items-center justify-center font-extrabold text-[10px]">
                      SPIN
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 text-[10px]">
                  {WHEEL_SEGMENTS.map((s) => (
                    <span key={s.label} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                  ))}
                </div>
                <Button size="sm" disabled={spinning} onClick={handleSpinWheel}>
                  {spinning ? 'Spinning...' : 'Spin Flavor Wheel'}
                </Button>
              </div>
            )}

            {activeGame === 'MEMORY_MATCH' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Matched: {matched.length / 2} / {MEMORY_EMOJIS.length}</span>
                  <span>Moves: {moves}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {deck.map((card, idx) => {
                    const isOpen = flipped.includes(idx) || matched.includes(idx);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleCardFlip(idx)}
                        className={`h-14 rounded-xl border text-xl font-bold flex items-center justify-center transition-all ${
                          isOpen
                            ? 'bg-white border-brand-400 shadow-sm scale-[1.02]'
                            : 'bg-slate-800 border-slate-900 text-white hover:bg-slate-700'
                        }`}
                      >
                        {isOpen ? card.emoji : '🍽️'}
                      </button>
                    );
                  })}
                </div>
                <Button size="sm" variant="outline" onClick={resetMemory}>Reset Cards</Button>
              </div>
            )}
          </div>

          {/* Live Table Leaderboard */}
          <div className="md:col-span-5 p-4 rounded-2xl border border-slate-200 bg-white space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-500" /> Table {tableNumber} Live Leaderboard
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {leaderboard.map((row, i) => (
                <div
                  key={row.id || i}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{row.playerName}</p>
                      <p className="text-[10px] text-slate-500">{row.gameType.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-slate-900">{row.score} pts</p>
                    {row.pointsAwarded > 0 && (
                      <p className="text-[10px] text-emerald-600 font-bold">+{row.pointsAwarded} loyalty</p>
                    )}
                  </div>
                </div>
              ))}
              {leaderboard.length === 0 && (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No scores at Table {tableNumber} yet — be the first to win!
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
