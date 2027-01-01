import chessCover from "../assets/images/covers/chess.png";
import chipsCover from "../assets/images/covers/chips.png";
import connect4Cover from "../assets/images/covers/connect4.png";
import dartsCover from "../assets/images/covers/darts.png";
import dotsCover from "../assets/images/covers/dots.png";
import findCover from "../assets/images/covers/find.png";
import memoryCover from "../assets/images/covers/memory.png";
import numberguessCover from "../assets/images/covers/numberguess.png";
import numbersortCover from "../assets/images/covers/numbersort.png";
import poolCover from "../assets/images/covers/pool.png";
import snowballCover from "../assets/images/covers/snowball.png";
import wordguessCover from "../assets/images/covers/wordguess.png";
import ultimatexoCover from "../assets/images/covers/ultimatexo.png";
import battleshipCover from "../assets/images/covers/battleship.png";
import stacktowerCover from "../assets/images/covers/stacktower.png";
import unoCover from "../assets/images/uno_cover.jpg";
import type { MiniGameId } from "./gamesRegistry";

interface GameCoverProps {
  gameId: MiniGameId;
}

const COVER_MAP: Record<MiniGameId, { src: string; alt: string }> = {
  uno: { src: unoCover, alt: "أونو" },
  pool: { src: poolCover, alt: "بلياردو" },
  chess: { src: chessCover, alt: "شطرنج" },
  darts: { src: dartsCover, alt: "السهام" },
  chips: { src: chipsCover, alt: "شيبس" },
  snowball: { src: snowballCover, alt: "كرة ثلج" },
  connect4: { src: connect4Cover, alt: "كونكت فور" },
  dots: { src: dotsCover, alt: "نقاط ومربعات" },
  wordguess: { src: wordguessCover, alt: "خمن الكلمة" },
  numbersort: { src: numbersortCover, alt: "ترتيب الأرقام" },
  memory: { src: memoryCover, alt: "تطابق البطاقات" },
  find: { src: findCover, alt: "المتشابه" },
  numberguess: { src: numberguessCover, alt: "خمن الرقم" },
  ultimatexo: { src: ultimatexoCover, alt: "إكس أو المطورة" },
  battleship: { src: battleshipCover, alt: "معركة السفن" },
  stacktower: { src: stacktowerCover, alt: "برج التوازن" },
};

export function GameCover({ gameId }: GameCoverProps) {
  const cover = COVER_MAP[gameId] || COVER_MAP.pool;
  return (
    <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl bg-[#6f2ad8]">
      <img
        src={cover.src}
        alt={cover.alt}
        className="h-full w-full object-cover object-center"
      />
    </div>
  );
}
