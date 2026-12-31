import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Users,
} from "lucide-react";
import { ChessGame } from "../games/chess/ChessGame";
import { ChipsGameWrapper } from "../games/chips/ChipsGameWrapper";
import { FindOddGame } from "../games/casual/FindOddGame";
import { MemoryMatchGame } from "../games/casual/MemoryMatchGame";
import { NumberGuessGame } from "../games/casual/NumberGuessGame";
import { Connect4Game } from "../games/connect4/Connect4Game";
import { DartsGameWrapper } from "../games/darts/DartsGameWrapper";
import { DotsAndBoxesGame } from "../games/dots/DotsAndBoxesGame";
import { GravityGameWrapper } from "../games/gravity/GravityGameWrapper";
import { NumberSortGame } from "../games/numbersort/NumberSortGame";
import { PoolGame } from "../games/pool/components/PoolGame";
import type { BotDifficulty } from "../games/pool/game/poolPhysics";
import { SnowballGameWrapper } from "../games/snowball/SnowballGameWrapper";
import { UnoGame } from "../games/uno/UnoGame";
import { WordGuessGame } from "../games/wordguess/WordGuessGame";
import { GameCover } from "./GameCover";
import { GameRewardContext, type SurrenderStage } from "./GameRewardContext";
import type { PoolProfileState } from "./MyItemsModal";
import type { MiniGameConfig } from "./gamesRegistry";
import { BRAND_NAME, LANGUAGE_OPTIONS, type TranslationDict } from "./i18n";
import { OnlineMatchProvider } from "./OnlineMatchContext";
import { OnlineMatchShell } from "./OnlineMatchShell";
import { PlayerAvatar } from "./PlayerAvatar";
import { PoolIllustration } from "./PoolIllustrations";
import { PoolOnlineAdapter } from "./PoolOnlineAdapter";
import type { ChatPrivacy, LangCode, TelegramUserInfo } from "./types";

type GameScreen = "lobby" | "tutorial" | "difficulty" | "playing";

interface GameFlowProps {
  game: MiniGameConfig;
  t: TranslationDict;
  lang: LangCode;
  isRtl: boolean;
  onChangeLang: (lang: LangCode) => void;
  user: TelegramUserInfo | null;
  botUsername: string | null;
  botName: string;
  botPhotoUrl: string | null;
  equippedFrameId: string | null;
  equippedDiscId: string | null;
  customBanner?: string | null;
  chatPrivacy?: ChatPrivacy;
  poolProfile: PoolProfileState;
  ownedCueIds: string[];
  onEquipPoolItems: (next: { cueId: string; themeId: string }) => void;
  onAwardMatchResult: (
    outcome: "win" | "loss" | "draw",
    surrenderStage?: SurrenderStage,
    gameId?: MiniGameConfig["id"]
  ) => number;
  autoStartRoomId?: string | null;
  matchOpponentName?: string | null;
  onClearAutoStart?: () => void;
  onExitToHome: () => void;
  onToast: (msg: string) => void;
}

function getTabPlayerId(tgId?: number | null): string {
  if (tgId) return String(tgId);
  try {
    const key = "loki_anon_player_id_v1";
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const generated = `anon_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `anon_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function toEnDifficulty(d: BotDifficulty): "easy" | "medium" | "hard" {
  if (d === "سهل") return "easy";
  if (d === "صعب") return "hard";
  return "medium";
}

export function GameFlow({
  game,
  t,
  lang,
  isRtl,
  onChangeLang,
  user,
  botUsername,
  botName,
  botPhotoUrl,
  equippedFrameId,
  equippedDiscId,
  customBanner = null,
  chatPrivacy = "everyone",
  poolProfile: profile,
  ownedCueIds,
  onEquipPoolItems,
  onAwardMatchResult,
  autoStartRoomId = null,
  matchOpponentName = null,
  onClearAutoStart,
  onExitToHome,
  onToast,
}: GameFlowProps) {
  const [screen, setScreen] = useState<GameScreen>(() =>
    autoStartRoomId ? "playing" : "lobby"
  );
  const [difficulty, setDifficulty] = useState<BotDifficulty>("متوسط");
  const [muted, setMuted] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [stablePlayerId] = useState(() => getTabPlayerId(user?.id));
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoStartRoomId) {
      setScreen("playing");
    }
  }, [autoStartRoomId]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [langMenuOpen]);

  const gameTitle = game.title[lang];
  const BackChevron = isRtl ? ChevronRight : ChevronLeft;
  const RowChevron = isRtl ? ChevronLeft : ChevronRight;
  const resolvedBotName = botName?.trim() || BRAND_NAME;
  const opponentName =
    autoStartRoomId && matchOpponentName?.trim()
      ? matchOpponentName.trim()
      : resolvedBotName;
  const playerName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    (user?.username ? `@${user.username}` : t.guestName);

  const handleBack = () => {
    if (screen === "lobby") {
      onExitToHome();
    } else if (screen === "playing") {
      if (autoStartRoomId) {
        onClearAutoStart?.();
        setScreen("lobby");
      } else {
        setScreen("difficulty");
      }
    } else {
      setScreen("lobby");
    }
  };

  const handleChallengeFriend = async () => {
    const tg = window.Telegram?.WebApp;
    if (tg?.switchInlineQuery && tg.isVersionAtLeast?.("6.7")) {
      try {
        tg.switchInlineQuery(game.inlineQuery, ["users", "groups", "channels"]);
        return;
      } catch {}
    }
    const targetBot = botUsername || "Lokigamessbot";
    const shareUrl = `https://t.me/${targetBot}?startapp=${game.id}_challenge`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {}
    onToast(t.friendChallengeSent);
  };

  const handleChangeItems = (next: { cueId: string; themeId: string }) => {
    onEquipPoolItems(next);
  };

  // Full-viewport live game dispatch with Player & Bot Telegram avatars/names
  if (screen === "playing") {
    const exitToLobby = () => {
      if (autoStartRoomId) {
        onClearAutoStart?.();
      }
      setScreen("lobby");
    };
    const enDiff = toEnDifficulty(difficulty);
    const commonProps = {
      playerName,
      playerAvatar: user?.photo_url || null,
      playerFrameId: equippedFrameId,
      botName: opponentName,
      botAvatar: botPhotoUrl,
      onExit: exitToLobby,
    };

    const renderContent = (liveOpp?: {
      opponentName: string;
      opponentAvatar: string | null;
      opponentFrameId: string | null;
      opponentDiscId: string | null;
      opponentCueId: string;
    }) => {
      const resolvedCommonProps = liveOpp
        ? {
            ...commonProps,
            botName: liveOpp.opponentName || opponentName,
            botAvatar: liveOpp.opponentAvatar || botPhotoUrl,
          }
        : commonProps;

      return (
        <div className="loki-wood-bg fixed inset-0 z-50 overflow-y-auto">
          {game.id === "pool" &&
            (autoStartRoomId ? (
              <PoolOnlineAdapter
                difficulty={difficulty}
                playerName={playerName}
                playerAvatar={user?.photo_url || null}
                playerFrameId={equippedFrameId}
                botAvatar={botPhotoUrl}
                clientId={stablePlayerId}
                muted={muted}
                onToggleMute={() => setMuted((prev) => !prev)}
                myCueId={profile.cueId}
                myThemeId={profile.themeId}
                ownedCueIds={ownedCueIds}
                onChangeItems={handleChangeItems}
                onExit={exitToLobby}
              />
            ) : (
              <div className="relative h-dvh w-full">
                <PoolGame
                  playMode="bot"
                  difficulty={difficulty}
                  playerName={playerName}
                  playerAvatar={user?.photo_url || null}
                  playerFrameId={equippedFrameId}
                  botAvatar={botPhotoUrl}
                  localP2Name={opponentName}
                  clientId={stablePlayerId}
                  onlineRoom={null}
                  amISpectator={false}
                  muted={muted}
                  onToggleMute={() => setMuted((prev) => !prev)}
                  myCueId={profile.cueId}
                  myThemeId={profile.themeId}
                  ownedCueIds={ownedCueIds}
                  onChangeItems={handleChangeItems}
                  onSendWs={() => {}}
                  onExitToSetup={exitToLobby}
                  onLeaveOnlineRoom={exitToLobby}
                />
                {/* Compact wooden versus badge with Telegram avatars */}
                <div className="pointer-events-none fixed left-1/2 top-1.5 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/88 px-2 py-0.5 text-[#f6ead7] shadow-md backdrop-blur-md">
                  <div className="flex items-center gap-1">
                    <PlayerAvatar
                      name={playerName}
                      photoUrl={user?.photo_url}
                      frameId={equippedFrameId}
                      size="xs"
                      className="!h-5 !w-5"
                    />
                    <span className="max-w-[54px] truncate text-[10px] font-extrabold">
                      {playerName}
                    </span>
                  </div>
                  <span className="text-[9px] font-black text-[#d7ab71]">VS</span>
                  <div className="flex items-center gap-1">
                    <span className="max-w-[48px] truncate text-[10px] font-extrabold text-[#f2cfa0]">
                      {opponentName}
                    </span>
                    <PlayerAvatar
                      name={opponentName}
                      photoUrl={botPhotoUrl}
                      isBot
                      size="xs"
                      className="!h-5 !w-5"
                    />
                  </div>
                </div>
              </div>
            ))}
          {game.id === "chess" && (
            <ChessGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "darts" && (
            <DartsGameWrapper difficulty={enDiff} {...resolvedCommonProps} />
          )}
          {game.id === "chips" && (
            <ChipsGameWrapper difficulty={enDiff} {...resolvedCommonProps} />
          )}
          {game.id === "snowball" && (
            <SnowballGameWrapper difficulty={enDiff} {...resolvedCommonProps} />
          )}
          {game.id === "gravity" && (
            <GravityGameWrapper difficulty={enDiff} {...resolvedCommonProps} />
          )}
          {game.id === "connect4" && (
            <Connect4Game
              difficulty={difficulty}
              equippedDiscId={equippedDiscId}
              {...resolvedCommonProps}
            />
          )}
          {game.id === "dots" && (
            <DotsAndBoxesGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "wordguess" && (
            <WordGuessGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "numbersort" && (
            <NumberSortGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "memory" && (
            <MemoryMatchGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "find" && (
            <FindOddGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "numberguess" && (
            <NumberGuessGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
          {game.id === "uno" && (
            <UnoGame difficulty={difficulty} {...resolvedCommonProps} />
          )}
        </div>
      );
    };

    const awardForCurrentGame = (
      outcome: "win" | "loss" | "draw",
      surrenderStage?: SurrenderStage
    ) => onAwardMatchResult(outcome, surrenderStage, game.id);

    if (autoStartRoomId) {
      return (
        <GameRewardContext.Provider value={{ awardMatchResult: awardForCurrentGame, customBanner }}>
          <OnlineMatchProvider
            roomId={autoStartRoomId}
            gameId={game.id}
            playerId={stablePlayerId}
            playerName={playerName}
            playerAvatar={user?.photo_url || null}
            playerFrameId={equippedFrameId}
            playerDiscId={equippedDiscId}
            playerCueId={profile.cueId}
            playerThemeId={profile.themeId}
            chatPrivacy={chatPrivacy === "none" ? "none" : "everyone"}
          >
            <OnlineMatchShell
              gameTitle={gameTitle}
              playerName={playerName}
              playerAvatar={user?.photo_url || null}
              playerFrameId={equippedFrameId}
              fallbackOpponentName={opponentName}
              onExit={exitToLobby}
            >
              {(liveOpp) => renderContent(liveOpp)}
            </OnlineMatchShell>
          </OnlineMatchProvider>
        </GameRewardContext.Provider>
      );
    }

    return (
      <GameRewardContext.Provider value={{ awardMatchResult: awardForCurrentGame, customBanner }}>
        {renderContent()}
      </GameRewardContext.Provider>
    );
  }

  return (
    <div className="min-h-screen space-y-4 pb-10 pt-3">
      {/* Shared Top Bar */}
      <header className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t.close}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-violet-200 bg-white text-violet-800 transition hover:bg-violet-50 active:scale-95 dark:border-[#342764] dark:bg-[#191233] dark:text-white dark:hover:bg-[#241a4a]"
          >
            <BackChevron className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {gameTitle}
          </h1>
        </div>

        <div ref={menuRef}>
          <button
            type="button"
            onClick={() => setLangMenuOpen((prev) => !prev)}
            aria-label={t.language}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-violet-200 bg-white text-violet-700 transition hover:bg-violet-50 active:scale-95 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-200 dark:hover:bg-[#241a4a]"
          >
            <Globe className="h-5 w-5" />
          </button>

          {langMenuOpen && (
            <div
              role="menu"
              className={`absolute top-14 z-50 w-52 overflow-hidden rounded-2xl border border-violet-200 bg-white p-1.5 shadow-xl dark:border-[#3a2c6f] dark:bg-[#1d153b] ${
                isRtl ? "left-0" : "right-0"
              }`}
            >
              {LANGUAGE_OPTIONS.map((option) => {
                const selected = option.code === lang;
                return (
                  <button
                    key={option.code}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onChangeLang(option.code);
                      setLangMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition ${
                      selected
                        ? "bg-violet-500/15 font-extrabold text-violet-700 dark:bg-violet-500/25 dark:text-violet-200"
                        : "font-medium text-slate-700 hover:bg-violet-50 dark:text-violet-100/85 dark:hover:bg-[#2a1f52]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                      <span>{option.label}</span>
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      {option.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* LOBBY SCREEN */}
      {screen === "lobby" && (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 p-3 shadow-sm dark:border-[#30245c] dark:bg-[#191233]/95">
            <GameCover gameId={game.id} />
            <p className="mt-3 px-1 text-center text-sm font-medium leading-relaxed text-slate-600 dark:text-violet-100/80">
              {game.tagline[lang]}
            </p>
          </section>

          <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 divide-y divide-violet-200/60 dark:border-[#30245c] dark:bg-[#191233]/95 dark:divide-[#291f4f]">
            {/* 1. Game tutorial (Mini App lobby only) */}
            <button
              type="button"
              onClick={() => setScreen("tutorial")}
              className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t.gameRules}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                    {t.gameRulesDesc}
                  </p>
                </div>
              </div>
              <RowChevron className="h-4 w-4 shrink-0 text-violet-400" />
            </button>

            {/* 2. Play vs bot */}
            <button
              type="button"
              onClick={() => setScreen("difficulty")}
              className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <PlayerAvatar
                  name={resolvedBotName}
                  photoUrl={botPhotoUrl}
                  isBot
                  size="md"
                  className="!h-11 !w-11"
                />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t.playVsBot}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                    {t.playVsBotDesc}
                  </p>
                </div>
              </div>
              <RowChevron className="h-4 w-4 shrink-0 text-violet-400" />
            </button>

            {/* 3. Play vs friend */}
            <button
              type="button"
              onClick={handleChallengeFriend}
              className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-fuchsia-500/15 text-fuchsia-600 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">
                  <Users className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t.playVsFriend}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                    {t.playVsFriendDesc}
                  </p>
                </div>
              </div>
              <RowChevron className="h-4 w-4 shrink-0 text-violet-400" />
            </button>
          </section>
        </div>
      )}

      {/* TUTORIAL SCREEN (Mini App lobby only) */}
      {screen === "tutorial" && (
        <div className="space-y-5">
          <section className="space-y-3">
            <h2 className="px-1 text-base font-extrabold text-slate-900 dark:text-white">
              {t.howToPlay}
            </h2>
            <div className="space-y-3">
              {game.tutorialSteps.map((step, index) => (
                <article
                  key={step.id}
                  className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 p-4 shadow-sm dark:border-[#30245c] dark:bg-[#191233]/95"
                >
                  {step.illustrationKey && (
                    <div className="mb-3 overflow-hidden rounded-2xl">
                      <PoolIllustration variant={step.illustrationKey} />
                    </div>
                  )}
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-black text-white">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {step.title[lang]}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-violet-100/80">
                        {step.description[lang]}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {game.whatIfRules.length > 0 && (
            <section className="space-y-3">
              <h2 className="px-1 text-base font-extrabold text-slate-900 dark:text-white">
                {t.whatIfTitle}
              </h2>
              <div className="divide-y divide-violet-200/60 overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 dark:divide-[#291f4f] dark:border-[#30245c] dark:bg-[#191233]/95">
                {game.whatIfRules.map((rule, idx) => (
                  <div key={idx} className="px-5 py-3.5">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {rule.title[lang]}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-violet-100/75">
                      {rule.description[lang]}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <button
            type="button"
            onClick={() => setScreen("difficulty")}
            className="flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-2xl bg-violet-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-violet-900/25 transition hover:bg-violet-500 active:scale-[0.99]"
          >
            {t.playVsBot}
          </button>
        </div>
      )}

      {/* DIFFICULTY PICKER */}
      {screen === "difficulty" && (
        <div className="space-y-6 pt-6">
          <div className="flex flex-col items-center text-center">
            <PlayerAvatar
              name={resolvedBotName}
              photoUrl={botPhotoUrl}
              isBot
              size="lg"
              className="shadow-lg shadow-violet-900/35"
            />
            <h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white text-balance">
              {t.diffTitleTemplate.replace("{game}", gameTitle)}
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-violet-200/70">
              {t.diffSubtitle}
            </p>
          </div>

          <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 divide-y divide-violet-200/60 dark:border-[#30245c] dark:bg-[#191233]/95 dark:divide-[#291f4f]">
            {(
              [
                { key: "سهل" as BotDifficulty, label: t.diffEasy, desc: t.diffEasyDesc, emoji: "😄" },
                { key: "متوسط" as BotDifficulty, label: t.diffMedium, desc: t.diffMediumDesc, emoji: "😣" },
                { key: "صعب" as BotDifficulty, label: t.diffHard, desc: t.diffHardDesc, emoji: "😡" },
              ]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setDifficulty(opt.key);
                  setScreen("playing");
                }}
                className="flex min-h-[72px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
              >
                <div className="flex items-center gap-3.5">
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                      {opt.desc}
                    </p>
                  </div>
                </div>
                <RowChevron className="h-4 w-4 shrink-0 text-violet-400" />
              </button>
            ))}
          </section>

          <p className="text-center text-xs text-slate-500 dark:text-violet-200/65">
            {t.botMatchNote}
          </p>
        </div>
      )}
    </div>
  );
}
