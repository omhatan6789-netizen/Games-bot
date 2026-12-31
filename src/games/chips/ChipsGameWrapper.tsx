import { useCallback, useEffect, useRef, useState } from "react";
import { Bomb, Flag, Play, Shuffle, Timer } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { TopHud } from "./components/TopHud";
import { TrayGrid } from "./components/TrayGrid";
import {
  BOMB_COUNT,
  GRID_SIZE,
  MAX_HEARTS,
  PREP_DURATION_SEC,
  TURN_DURATION_SEC,
  type Difficulty,
  type GamePhase,
  type TrayCell,
  type TurnOwner,
} from "./types/game";
import { soundEngine } from "./utils/sound";

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function createEmptyTray(): TrayCell[] {
  return Array.from({ length: GRID_SIZE }, (_, index) => ({
    index,
    hasBomb: false,
    status: "CHIP",
  }));
}

function generateRandomBombIndices(count: number, existing: number[] = []): number[] {
  const chosen = new Set<number>(existing);
  const available = Array.from({ length: GRID_SIZE }, (_, i) => i).filter((i) => !chosen.has(i));
  while (chosen.size < count && available.length > 0) {
    const pick = Math.floor(Math.random() * available.length);
    chosen.add(available[pick]);
    available.splice(pick, 1);
  }
  return Array.from(chosen);
}

function isThreeInALine(indices: number[]): boolean {
  const set = new Set(indices);
  return WIN_LINES.some((line) => line.every((idx) => set.has(idx)));
}

function generateBotBombIndices(difficulty: Difficulty): number[] {
  if (difficulty === "easy") return generateRandomBombIndices(BOMB_COUNT);
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = generateRandomBombIndices(BOMB_COUNT);
    if (isThreeInALine(candidate)) continue;
    if (difficulty === "hard") {
      const hasCorner = candidate.some((i) => [0, 2, 6, 8].includes(i));
      const hasEdgeOrCenter = candidate.some((i) => [1, 3, 4, 5, 7].includes(i));
      if (!hasCorner || !hasEdgeOrCenter) continue;
    }
    return candidate;
  }
  return generateRandomBombIndices(BOMB_COUNT);
}

function pickBotTargetIndex(playerCells: TrayCell[], difficulty: Difficulty): number | null {
  const available = playerCells.filter((c) => c.status === "CHIP");
  if (available.length === 0) return null;
  const safeCells = available.filter((c) => !c.hasBomb);
  const bombCells = available.filter((c) => c.hasBomb);
  if (difficulty === "easy") {
    if (bombCells.length > 0 && Math.random() < 0.55) {
      return bombCells[Math.floor(Math.random() * bombCells.length)].index;
    }
    return available[Math.floor(Math.random() * available.length)].index;
  }
  if (difficulty === "hard") {
    if (safeCells.length > 0 && Math.random() < 0.72) {
      return safeCells[Math.floor(Math.random() * safeCells.length)].index;
    }
    return available[Math.floor(Math.random() * available.length)].index;
  }
  return available[Math.floor(Math.random() * available.length)].index;
}

function createTrayWithBombs(bombIndices: number[]): TrayCell[] {
  const set = new Set(bombIndices);
  return Array.from({ length: GRID_SIZE }, (_, index) => ({
    index,
    hasBomb: set.has(index),
    status: "CHIP",
  }));
}

interface ChipsGameWrapperProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function ChipsGameWrapper({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: ChipsGameWrapperProps) {
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const opponentName = isOnline ? online.opponent?.name || botName : botName;
  const opponentAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const opponentFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [phase, setPhase] = useState<GamePhase>("PREP");
  const [isMuted, setIsMuted] = useState(false);
  const [myBombs, setMyBombs] = useState<number[]>([]);
  const [myBombsLocked, setMyBombsLocked] = useState(false);
  const [opponentBombsReady, setOpponentBombsReady] = useState(false);
  const [playerTray, setPlayerTray] = useState<TrayCell[]>(createEmptyTray);
  const [botTray, setBotTray] = useState<TrayCell[]>(() =>
    isOnline ? createEmptyTray() : createTrayWithBombs(generateBotBombIndices(difficulty))
  );
  const [playerHearts, setPlayerHearts] = useState(MAX_HEARTS);
  const [botHearts, setBotHearts] = useState(MAX_HEARTS);
  const [turn, setTurn] = useState<TurnOwner>(() =>
    isOnline ? (online.turn === online.mySlot ? "PLAYER" : "BOT") : "PLAYER"
  );
  const [prepTimer, setPrepTimer] = useState(PREP_DURATION_SEC);
  const [turnTimer, setTurnTimer] = useState(TURN_DURATION_SEC);
  const [countdown, setCountdown] = useState(3);
  const [shakingTray, setShakingTray] = useState<"player" | "bot" | null>(null);
  const [playerWon, setPlayerWon] = useState<boolean | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string>("اخبئ 3 قنابل في صينيتك!");

  const busyRef = useRef(false);
  const myLockedBombsRef = useRef<number[] | null>(null);
  const oppBombsRef = useRef<number[] | null>(null);
  const startedCountdownRef = useRef(false);
  const playerHeartsRef = useRef(MAX_HEARTS);
  const botHeartsRef = useRef(MAX_HEARTS);
  const playerTrayRef = useRef<TrayCell[]>(playerTray);
  const botTrayRef = useRef<TrayCell[]>(botTray);

  playerHeartsRef.current = playerHearts;
  botHeartsRef.current = botHearts;
  playerTrayRef.current = playerTray;
  botTrayRef.current = botTray;

  const resetMatch = useCallback(
    (startingTurnSlot?: 0 | 1) => {
      soundEngine.setMuted(isMuted);
      setPhase("PREP");
      setMyBombs([]);
      setMyBombsLocked(false);
      setOpponentBombsReady(false);
      myLockedBombsRef.current = null;
      oppBombsRef.current = null;
      startedCountdownRef.current = false;
      setPlayerTray(createEmptyTray());
      setBotTray(
        isOnline ? createEmptyTray() : createTrayWithBombs(generateBotBombIndices(difficulty))
      );
      setPlayerHearts(MAX_HEARTS);
      setBotHearts(MAX_HEARTS);
      playerHeartsRef.current = MAX_HEARTS;
      botHeartsRef.current = MAX_HEARTS;
      setTurn(
        isOnline
          ? (startingTurnSlot ?? online.turn) === online.mySlot
            ? "PLAYER"
            : "BOT"
          : "PLAYER"
      );
      setPrepTimer(PREP_DURATION_SEC);
      setTurnTimer(TURN_DURATION_SEC);
      setCountdown(3);
      setShakingTray(null);
      setPlayerWon(null);
      setSurrendered(false);
      setConfirmSurrender(false);
      setStatusBanner("اخبئ 3 قنابل في صينيتك!");
      busyRef.current = false;
    },
    [difficulty, isMuted, isOnline, online.turn, online.mySlot]
  );

  const revealAllBombsAndEnd = useCallback(
    (didWin: boolean, notifyServer = true) => {
      setPhase("REVEALING_BOMBS");
      setStatusBanner(didWin ? "💥 فزت! تم كشف القنابل" : "💥 خسرت! تم كشف القنابل");
      setBotTray((prev) =>
        prev.map((c) => (c.hasBomb && c.status === "CHIP" ? { ...c, status: "BOMB_REVEALED" } : c))
      );
      setPlayerTray((prev) =>
        prev.map((c) => (c.hasBomb && c.status === "CHIP" ? { ...c, status: "BOMB_REVEALED" } : c))
      );
      if (isOnline && notifyServer) {
        online.sendFinish(didWin ? online.mySlot : online.mySlot === 0 ? 1 : 0, "bombs");
      }
      window.setTimeout(() => {
        setPlayerWon(didWin);
        setPhase("GAME_OVER");
        busyRef.current = false;
      }, 1800);
    },
    [isOnline, online]
  );

  const tryBeginOnlineCountdown = useCallback(() => {
    if (!isOnline || startedCountdownRef.current) return;
    if (myLockedBombsRef.current && oppBombsRef.current) {
      startedCountdownRef.current = true;
      setPlayerTray(createTrayWithBombs(myLockedBombsRef.current));
      setBotTray(createTrayWithBombs(oppBombsRef.current));
      setCountdown(3);
      setPhase("COUNTDOWN");
      setStatusBanner("استعد للمواجهة!");
    }
  }, [isOnline]);

  const lockBombs = useCallback(
    (bombs: number[]) => {
      if (myBombsLocked) return;
      const clean = bombs.slice(0, BOMB_COUNT);
      setMyBombs(clean);
      setMyBombsLocked(true);
      setPlayerTray(createTrayWithBombs(clean));
      if (!isOnline) {
        setBotTray(createTrayWithBombs(generateBotBombIndices(difficulty)));
        setCountdown(3);
        setPhase("COUNTDOWN");
        setStatusBanner("استعد للمواجهة!");
        return;
      }
      myLockedBombsRef.current = clean;
      online.sendMove("bombs_ready", { bombs: clean });
      if (oppBombsRef.current) {
        tryBeginOnlineCountdown();
      } else {
        setStatusBanner(`بانتظار ${opponentName} لإخفاء قنابله...`);
      }
    },
    [myBombsLocked, isOnline, difficulty, online, opponentName, tryBeginOnlineCountdown]
  );

  const applyOpponentPick = useCallback(
    (targetIdx: number) => {
      const cell = playerTrayRef.current[targetIdx];
      if (!cell || cell.status !== "CHIP") return;
      if (cell.hasBomb) {
        soundEngine.playExplosion?.();
        setShakingTray("player");
        setPlayerTray((prev) =>
          prev.map((c) => (c.index === targetIdx ? { ...c, status: "EXPLODING_BOMB" } : c))
        );
        const nextBotHearts = Math.max(0, botHeartsRef.current - 1);
        botHeartsRef.current = nextBotHearts;
        setBotHearts(nextBotHearts);
        setStatusBanner(`🎉 ${opponentName} أكل قنبلة وخسر قلبًا!`);

        window.setTimeout(() => {
          setShakingTray(null);
          setPlayerTray((prev) =>
            prev.map((c) => (c.index === targetIdx ? { ...c, status: "BOMB_CHARRED" } : c))
          );
          if (nextBotHearts <= 0) {
            revealAllBombsAndEnd(true, false);
          } else {
            setTurn("PLAYER");
            setTurnTimer(TURN_DURATION_SEC);
            setStatusBanner(`دورك! اختر قطعة من صينية ${opponentName}`);
          }
        }, 700);
      } else {
        soundEngine.playCrunch();
        setPlayerTray((prev) =>
          prev.map((c) => (c.index === targetIdx ? { ...c, status: "SAFE_EATEN" } : c))
        );
        setStatusBanner(`${opponentName} نجا! دورك الآن`);
        setTurn("PLAYER");
        setTurnTimer(TURN_DURATION_SEC);
      }
    },
    [opponentName, revealAllBombsAndEnd]
  );

  // Listen to online events
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((packet) => {
      if (packet.type === "rematch_start") {
        resetMatch(packet.turn === 1 ? 1 : 0);
        return;
      }
      if (packet.type === "event") {
        const { event, isReplay } = packet;
        const isMine = event.fromSlot === online.mySlot;
        if (!isReplay && isMine) return;

        if (event.kind === "bombs_ready") {
          const data = event.payload as { bombs?: number[] } | null;
          if (Array.isArray(data?.bombs) && data.bombs.length === BOMB_COUNT) {
            if (isMine) {
              const tray = createTrayWithBombs(data.bombs);
              myLockedBombsRef.current = data.bombs;
              playerTrayRef.current = tray;
              setMyBombs(data.bombs);
              setMyBombsLocked(true);
              setPlayerTray(tray);
            } else {
              const tray = createTrayWithBombs(data.bombs);
              oppBombsRef.current = data.bombs;
              botTrayRef.current = tray;
              setOpponentBombsReady(true);
              setBotTray(tray);
            }
            tryBeginOnlineCountdown();
          }
          return;
        }
        if (event.kind === "pick") {
          const data = event.payload as { index?: number } | null;
          if (typeof data?.index !== "number") return;
          if (!isReplay) {
            applyOpponentPick(data.index);
            return;
          }
          // Replay: fast-forward silently for either player's pick
          startedCountdownRef.current = true;
          const idx = data.index;
          if (isMine) {
            const cell = botTrayRef.current[idx];
            if (cell && cell.status === "CHIP") {
              const nextTray = botTrayRef.current.map((c) =>
                c.index === idx
                  ? { ...c, status: (c.hasBomb ? "BOMB_CHARRED" : "SAFE_EATEN") as TrayCell["status"] }
                  : c
              );
              botTrayRef.current = nextTray;
              setBotTray(nextTray);
              if (cell.hasBomb) {
                const nextHp = Math.max(0, playerHeartsRef.current - 1);
                playerHeartsRef.current = nextHp;
                setPlayerHearts(nextHp);
              }
            }
            setTurn("BOT");
          } else {
            const cell = playerTrayRef.current[idx];
            if (cell && cell.status === "CHIP") {
              const nextTray = playerTrayRef.current.map((c) =>
                c.index === idx
                  ? { ...c, status: (c.hasBomb ? "BOMB_CHARRED" : "SAFE_EATEN") as TrayCell["status"] }
                  : c
              );
              playerTrayRef.current = nextTray;
              setPlayerTray(nextTray);
              if (cell.hasBomb) {
                const nextHp = Math.max(0, botHeartsRef.current - 1);
                botHeartsRef.current = nextHp;
                setBotHearts(nextHp);
              }
            }
            setTurn("PLAYER");
          }
          setPhase("PLAYING");
          setTurnTimer(TURN_DURATION_SEC);
          setStatusBanner(
            isMine ? `بانتظار ${opponentName}...` : `دورك! اختر قطعة من صينية ${opponentName}`
          );
        }
      }
    });
  }, [isOnline, online, resetMatch, tryBeginOnlineCountdown, applyOpponentPick]);

  // Handle remote forfeit / finish
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || online.winnerSlot === null) return;
    if (phase === "GAME_OVER" || phase === "REVEALING_BOMBS") return;
    const didWin = online.winnerSlot === online.mySlot;
    revealAllBombsAndEnd(didWin, false);
  }, [isOnline, online.status, online.winnerSlot, online.mySlot, phase, revealAllBombsAndEnd]);

  const togglePrepBomb = (index: number) => {
    if (phase !== "PREP" || myBombsLocked) return;
    setMyBombs((prev) => {
      if (prev.includes(index)) {
        soundEngine.playPlaceBomb(true);
        const next = prev.filter((i) => i !== index);
        setPlayerTray(createTrayWithBombs(next));
        return next;
      }
      if (prev.length >= BOMB_COUNT) return prev;
      soundEngine.playPlaceBomb(false);
      const next = [...prev, index];
      setPlayerTray(createTrayWithBombs(next));
      return next;
    });
  };

  // Prep countdown
  useEffect(() => {
    if (phase !== "PREP" || myBombsLocked) return;
    if (prepTimer <= 0) {
      const filled =
        myBombs.length >= BOMB_COUNT
          ? myBombs
          : generateRandomBombIndices(BOMB_COUNT, myBombs);
      lockBombs(filled);
      return;
    }
    const id = window.setTimeout(() => setPrepTimer((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, myBombsLocked, prepTimer, myBombs, lockBombs]);

  // 3-2-1 start countdown
  useEffect(() => {
    if (phase !== "COUNTDOWN") return;
    if (countdown <= 0) {
      const myStart = isOnline ? online.turn === online.mySlot : true;
      setPhase("PLAYING");
      setTurn(myStart ? "PLAYER" : "BOT");
      setTurnTimer(TURN_DURATION_SEC);
      setStatusBanner(
        myStart ? `دورك! اختر قطعة من صينية ${opponentName}` : `دور ${opponentName}...`
      );
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 750);
    return () => window.clearTimeout(id);
  }, [phase, countdown, isOnline, online.turn, online.mySlot, opponentName]);

  const handlePlayerPick = useCallback(
    (index: number) => {
      if (phase !== "PLAYING" || turn !== "PLAYER" || busyRef.current) return;
      const cell = botTrayRef.current[index];
      if (!cell || cell.status !== "CHIP") return;
      busyRef.current = true;

      if (isOnline) {
        online.sendMove(
          "pick",
          { index },
          { nextTurn: online.mySlot === 0 ? 1 : 0 }
        );
      }

      if (cell.hasBomb) {
        soundEngine.playExplosion?.();
        setShakingTray("bot");
        setBotTray((prev) =>
          prev.map((c) => (c.index === index ? { ...c, status: "EXPLODING_BOMB" } : c))
        );
        const nextHearts = Math.max(0, playerHeartsRef.current - 1);
        playerHeartsRef.current = nextHearts;
        setPlayerHearts(nextHearts);
        setStatusBanner("💥 قنبلة! خسرت قلبًا");

        window.setTimeout(() => {
          setShakingTray(null);
          setBotTray((prev) =>
            prev.map((c) => (c.index === index ? { ...c, status: "BOMB_CHARRED" } : c))
          );
          if (nextHearts <= 0) {
            revealAllBombsAndEnd(false, true);
          } else {
            setTurn("BOT");
            setTurnTimer(TURN_DURATION_SEC);
            setStatusBanner(`دور ${opponentName} يفكر...`);
            busyRef.current = false;
          }
        }, 700);
      } else {
        soundEngine.playCrunch();
        setBotTray((prev) =>
          prev.map((c) => (c.index === index ? { ...c, status: "SAFE_EATEN" } : c))
        );
        setStatusBanner(`✅ شيبس آمن! دور ${opponentName}`);
        window.setTimeout(() => {
          setTurn("BOT");
          setTurnTimer(TURN_DURATION_SEC);
          busyRef.current = false;
        }, 420);
      }
    },
    [phase, turn, isOnline, online, opponentName, revealAllBombsAndEnd]
  );

  // Bot turn (offline only)
  useEffect(() => {
    if (isOnline || phase !== "PLAYING" || turn !== "BOT") return;
    const id = window.setTimeout(() => {
      const targetIdx = pickBotTargetIndex(playerTrayRef.current, difficulty);
      if (targetIdx === null) {
        setTurn("PLAYER");
        return;
      }
      applyOpponentPick(targetIdx);
    }, 950);
    return () => window.clearTimeout(id);
  }, [isOnline, phase, turn, difficulty, applyOpponentPick]);

  // Turn timer
  useEffect(() => {
    if (phase !== "PLAYING" || turn !== "PLAYER") return;
    if (turnTimer <= 0) {
      const avail = botTrayRef.current.filter((c) => c.status === "CHIP");
      if (avail.length > 0) {
        handlePlayerPick(avail[Math.floor(Math.random() * avail.length)].index);
      }
      return;
    }
    const id = window.setTimeout(() => setTurnTimer((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, turn, turnTimer, handlePlayerPick]);

  const isOver = phase === "GAME_OVER" && playerWon !== null;

  return (
    <div
      className="bg-crimson-tablecloth relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden px-3 pb-3 pt-2.5 text-white"
      dir="rtl"
    >
      <div
        className={`relative z-20 w-full max-w-[440px] shrink-0 space-y-1.5 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            className="loki-wood-btn-dark flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 text-[#d7ab71]" />
            <span>استسلام</span>
          </button>

          <div className="flex items-center gap-1 rounded-full border border-[#c99c62]/45 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f6ead7] tabular-nums backdrop-blur">
            <Timer className="h-3.5 w-3.5 text-[#e5be79]" />
            <span>
              {phase === "PREP"
                ? myBombsLocked
                  ? "⏳"
                  : `${prepTimer}ث`
                : phase === "PLAYING"
                  ? `${turnTimer}ث`
                  : "--"}
            </span>
          </div>
        </div>

        <TopHud
          mode={isOnline ? "online" : "bot"}
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          opponentName={opponentName}
          opponentAvatar={opponentAvatar}
          opponentFrameId={opponentFrameId}
          playerHearts={playerHearts}
          opponentHearts={botHearts}
          difficulty={difficulty}
          isMuted={isMuted}
          onToggleMute={() => {
            const next = !isMuted;
            setIsMuted(next);
            soundEngine.setMuted(next);
          }}
        />
      </div>

      <div
        className={`relative flex min-h-0 w-full max-w-[440px] flex-1 flex-col items-center justify-center gap-2 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOver ? "z-40 pointer-events-none" : "z-10"
        }`}
        style={{
          transform: isOver ? "translateY(-24vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        <div
          className={`max-w-full rounded-xl border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3.5 py-1.5 text-center text-xs font-extrabold text-[#f6ead7] shadow-lg backdrop-blur transition-opacity duration-300 ${
            isOver ? "opacity-0" : "opacity-100"
          }`}
        >
          {statusBanner}
        </div>

        {phase === "PREP" ? (
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f2d4a3]">
              <Bomb className="h-3.5 w-3.5 text-[#eb7f70]" />
              <span>
                {myBombsLocked
                  ? opponentBombsReady
                    ? "تم التجهيز!"
                    : `تم قفل قنابلك — بانتظار ${opponentName}`
                  : `اختر ${BOMB_COUNT} قنابل (${myBombs.length}/${BOMB_COUNT})`}
              </span>
            </div>

            <TrayGrid
              cells={playerTray}
              variant="blue"
              size="prep"
              showHiddenBombMarkers
              interactive={!myBombsLocked}
              label="صينيتك (اخبئ القنابل)"
              onCellClick={togglePrepBomb}
            />

            <div className="flex w-full max-w-[260px] gap-2">
              <button
                type="button"
                disabled={myBombsLocked}
                onClick={() => {
                  const rand = generateRandomBombIndices(BOMB_COUNT);
                  setMyBombs(rand);
                  setPlayerTray(createTrayWithBombs(rand));
                }}
                className="loki-wood-btn-dark flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-45 active:scale-95"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#d7ab71]" />
                <span>عشوائي</span>
              </button>

              <button
                type="button"
                disabled={myBombsLocked || myBombs.length < BOMB_COUNT}
                onClick={() => lockBombs(myBombs)}
                className="loki-wood-btn-gold flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition disabled:opacity-45 active:scale-95"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{myBombsLocked ? "جاهز ✓" : "جاهز"}</span>
              </button>
            </div>
          </div>
        ) : phase === "COUNTDOWN" ? (
          <div className="flex items-center justify-center py-12">
            <div
              key={countdown}
              className="animate-countdown-pop flex h-28 w-28 items-center justify-center rounded-full bg-black/55 text-5xl font-black text-amber-300 shadow-2xl ring-4 ring-white/30"
            >
              {countdown > 0 ? countdown : "ابدأ!"}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3">
            <TrayGrid
              cells={botTray}
              variant="red"
              size="play"
              interactive={phase === "PLAYING" && turn === "PLAYER"}
              shaking={shakingTray === "bot"}
              label={`صينية ${opponentName} (اختر قطعة)`}
              onCellClick={handlePlayerPick}
            />

            <TrayGrid
              cells={playerTray}
              variant="blue"
              size="compact"
              showHiddenBombMarkers
              interactive={false}
              shaking={shakingTray === "player"}
              label="صينيتك"
            />
          </div>
        )}
      </div>

      {isOver && (
        <div className="loki-wood-bg fixed inset-0 z-30 opacity-95" aria-hidden="true" />
      )}

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setSurrendered(true);
          if (isOnline) online.forfeit();
          setBotTray((prev) =>
            prev.map((c) => (c.hasBomb && c.status === "CHIP" ? { ...c, status: "BOMB_REVEALED" } : c))
          );
          setPlayerTray((prev) =>
            prev.map((c) => (c.hasBomb && c.status === "CHIP" ? { ...c, status: "BOMB_REVEALED" } : c))
          );
          setPlayerWon(false);
          setPhase("GAME_OVER");
          busyRef.current = false;
        }}
      />

      {isOver && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={playerWon ? "win" : "loss"}
          reason={
            surrendered
              ? "اخترت الاستسلام"
              : online.winReason === "forfeit" && playerWon
                ? `انسحب ${opponentName}!`
                : playerWon
                  ? "فجرت قنابل خصمك وفزت!"
                  : `نفدت قلوبك أمام ${opponentName}`
          }
          scoreText={`${playerHearts} - ${botHearts}`}
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={opponentName}
          botAvatar={opponentAvatar}
          botFrameId={opponentFrameId}
          onRematch={() => resetMatch()}
          onExit={onExit}
        />
      )}
    </div>
  );
}
