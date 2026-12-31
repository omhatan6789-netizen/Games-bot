import type { LangCode } from "./types";

export type MiniGameId =
  | "pool"
  | "chess"
  | "darts"
  | "chips"
  | "snowball"
  | "gravity"
  | "connect4"
  | "dots"
  | "wordguess"
  | "numbersort"
  | "memory"
  | "find"
  | "numberguess"
  | "uno";

export interface GameTutorialStep {
  id: string;
  title: Record<LangCode, string>;
  description: Record<LangCode, string>;
  illustrationKey?: "aim" | "power" | "type" | "black" | "cues";
}

export interface GameRuleItem {
  title: Record<LangCode, string>;
  description: Record<LangCode, string>;
}

export interface MiniGameConfig {
  id: MiniGameId;
  inlineQuery: string;
  title: Record<LangCode, string>;
  tagline: Record<LangCode, string>;
  tutorialSteps: GameTutorialStep[];
  whatIfRules: GameRuleItem[];
}

const loc = (
  ar: string,
  en: string,
  ru: string,
  zhHans: string,
  zhHant: string,
  fa: string
): Record<LangCode, string> => ({
  ar,
  en,
  ru,
  "zh-hans": zhHans,
  "zh-hant": zhHant,
  fa,
});

const timeoutRule = (
  arTitle = "اذا انتهى وقتك",
  arDesc = "ينتقل الدور تلقائيا الى خصمك"
): GameRuleItem => ({
  title: loc(
    arTitle,
    "If your timer runs out",
    "Если время хода истекло",
    "如果回合超时",
    "如果回合超時",
    "اگر زمان شما تمام شود"
  ),
  description: loc(
    arDesc,
    "The turn passes automatically to your opponent.",
    "Ход автоматически переходит к сопернику.",
    "回合将自动交给对手。",
    "回合將自動交給對手。",
    "نوبت به‌طور خودکار به حریف می‌رسد."
  ),
});

export const MINI_GAMES: MiniGameConfig[] = [
  {
    id: "pool",
    inlineQuery: "بلياردو",
    title: loc("بلياردو", "Pool", "Бильярд", "台球", "撞球", "بیلیارد"),
    tagline: loc(
      "ادخل كراتك السادة او المخططة ثم اختر جيبا وادخل السوداء لتفوز",
      "Pocket your solids or stripes, call a pocket, then sink the 8-ball to win",
      "Забейте свои сплошные или полосатые шары, затем выберите лузу и забейте чёрный",
      "先打进全部实心或条纹球，再指定袋口打进黑8获胜",
      "先打進全部實心或條紋球，再指定袋口打進黑8獲勝",
      "توپ‌های ساده یا راه‌راه خود را بیندازید، سپس جیب را انتخاب کرده و توپ سیاه را بزنید"
    ),
    tutorialSteps: [
      {
        id: "aim",
        illustrationKey: "aim",
        title: loc("وجه العصا", "Aim the cue", "Наведите кий", "瞄准球杆", "瞄準球桿", "چوب را نشانه بگیرید"),
        description: loc(
          "حرك اصبعك على الطاولة او استخدم البكرة البيضاء للتدقيق، وعلى الكمبيوتر المفتاحان A وD والاسهم",
          "Drag on the table or use the cue dial for fine aiming. On desktop use A, D, or arrow keys.",
          "Двигайте пальцем по столу для точного прицела. На ПК используйте A, D или стрелки.",
          "在球台上拖动瞄准，电脑端可使用 A、D 或方向键微调。",
          "在球台上拖曳瞄準，電腦端可使用 A、D 或方向鍵微調。",
          "انگشت خود را روی میز حرکت دهید یا از چرخک تنظیم دقیق استفاده کنید."
        ),
      },
      {
        id: "power",
        illustrationKey: "power",
        title: loc("اسحب القوة ثم اتركها", "Pull power and release", "Оттяните силу и отпустите", "拉动蓄力并松开", "拉動蓄力並放開", "قدرت را بکشید و رها کنید"),
        description: loc(
          "اسحب الشريط المجاور للطاولة الى الاسفل ثم اتركه لتضرب العصا",
          "Pull the side power bar downward and release to strike the cue ball.",
          "Потяните шкалу силы вниз и отпустите, чтобы сделать удар.",
          "向下拖动侧边力度条并松开即可击球。",
          "向下拖曳側邊力度條並放開即可擊球。",
          "نوار کنار میز را به پایین بکشید و رها کنید تا ضربه زده شود."
        ),
      },
      {
        id: "type",
        illustrationKey: "type",
        title: loc("اول كرة تدخلها تحدد نوعك", "First ball sets your group", "Первый шар определяет группу", "首颗进球决定花色", "首顆進球決定花色", "اولین توپ نوع شما را مشخص می‌کند"),
        description: loc(
          "سادة او مخططة، وما دمت تدخل كراتك تستمر في اللعب",
          "Solids or stripes — as long as you keep pocketing your balls, your turn continues.",
          "Сплошные или полосатые — пока забиваете свои шары, ход остаётся за вами.",
          "实心或条纹，只要连续打进自己的球就能继续击球。",
          "實心或條紋，只要連續打進自己的球就能繼續擊球。",
          "ساده یا راه‌راه؛ تا زمانی که توپ‌های خود را می‌اندازید نوبت با شماست."
        ),
      },
      {
        id: "black",
        illustrationKey: "black",
        title: loc("انه كراتك ثم السوداء", "Clear your group, then the 8-ball", "Забейте свои шары, затем чёрный", "清光己方球后打进黑8", "清光己方球後打進黑8", "توپ‌های خود را تمام کنید سپس سیاه را بزنید"),
        description: loc(
          "اختر الجيب اولا ثم ادخل السوداء فيه لتفوز",
          "Select your target pocket first, then sink the black 8-ball inside it to win.",
          "Сначала выберите лузу, затем забейте в неё чёрную восьмёрку.",
          "先选择目标袋口，再将黑8打入该袋口即可获胜。",
          "先選擇目標袋口，再將黑8打入該袋口即可獲勝。",
          "ابتدا جیب را انتخاب کنید و سپس توپ سیاه را وارد آن کنید تا ببرید."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("اذا سقطت البيضاء او لمست كرة خصمك اولا", "If the cue ball scratches or hits an opponent's ball first", "Если биток упал в лузу или коснулся чужого шара", "如果母球落袋或先碰到对方球", "如果母球落袋或先碰到對方球", "اگر توپ سفید بیفتد یا اول به توپ حریف بخورد"),
        description: loc("خطا، وياخذ خصمك الكرة البيضاء ويضعها حيث يشاء", "Foul — your opponent gets ball-in-hand.", "Фол — соперник ставит биток куда угодно.", "犯规，对手获得自由球权。", "犯規，對手獲得自由球權。", "خطا، و حریف توپ سفید را هر کجا بخواهد می‌گذارد."),
      },
      {
        title: loc("اذا سقطت السوداء مبكرا او في جيب اخر", "If the 8-ball drops early or in the wrong pocket", "Если чёрный шар упал рано или не в ту лузу", "如果黑8提前落袋或进错袋口", "如果黑8提前落袋或進錯袋口", "اگر توپ سیاه زودتر یا در جیب اشتباه بیفتد"),
        description: loc("تخسر المباراة", "You lose the match immediately.", "Вы проигрываете партию.", "直接判负。", "直接判負。", "بازی را می‌بازید."),
      },
      timeoutRule("اذا انتهى وقتك", "ينتقل الدور الى خصمك والكرة البيضاء في يده، وبعد 3 مرات متتالية تخسر"),
    ],
  },
  {
    id: "uno",
    inlineQuery: "اونو",
    title: loc("أونو", "UNO", "УНО", "UNO纸牌", "UNO紙牌", "اونو"),
    tagline: loc(
      "تخلص من جميع أوراقك قبل الجميع (2، 3، أو 4 لاعبين فريقين 2vs2)",
      "Play all your cards first in 2, 3, or 4-player (2vs2) matches",
      "Сбросьте все карты первым (2, 3 или 4 игрока 2vs2)",
      "率先出完所有手牌，支持2、3或4人(2vs2)对战",
      "率先出完所有手牌，支援2、3或4人(2vs2)對戰",
      "تمام کارت‌های خود را زودتر تمام کنید (۲، ۳ یا ۴ نفره ۲v۲)"
    ),
    tutorialSteps: [
      {
        id: "match",
        title: loc("طابق اللون أو الرقم", "Match color or value", "Совпадайте по цвету или числу", "匹配颜色或数字", "匹配顏色或數字", "رنگ یا عدد را تطبیق دهید"),
        description: loc(
          "اضغط على البطاقة مرتين أو اسحبها للمنتصف للعبها، وطابق اللون أو الرمز أو استخدم تغيير اللون",
          "Double-tap or drag a card to the center to play it, matching color or symbol, or use a Wild card.",
          "Дважды нажмите или перетащите карту в центр, чтобы сыграть её.",
          "双击或拖动牌到中央打出，匹配颜色/符号或使用万能牌。",
          "雙擊或拖曳牌到中央打出，匹配顏色/符號或使用萬能牌。",
          "دو بار بزنید یا کارت را به وسط بکشید تا بازی شود."
        ),
      },
      {
        id: "teams",
        title: loc("نظام 2 ضد 2 في 4 لاعبين", "2v2 teams with 4 players", "Команды 2 на 2 при 4 игроках", "4人对局自动2vs2组队", "4人對局自動2vs2組隊", "حالت ۲v۲ با ۴ بازیکن"),
        description: loc(
          "عند دخول 4 لاعبين يكون المقابل لك شريكك، وفوز أي منكما يعني فوز الفريق كامل",
          "With 4 players, the seat across from you is your teammate — either emptying their hand wins for the team.",
          "При 4 игроках игрок напротив — ваш напарник; победа одного даёт победу команде.",
          "4人对战时对面玩家是你的队友，任意一人出完牌即全队获胜。",
          "4人對戰時對面玩家是你的隊友，任意一人出完牌即全隊獲勝。",
          "در بازی ۴ نفره بازیکن روبه‌رو هم‌تیمی شماست و برد هرکدام برد تیم است."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("أوراق +2 و +4", "+2 & +4 cards", "Карты +2 и +4", "+2 与 +4 牌", "+2 與 +4 牌", "کارت‌های +۲ و +۴"),
        description: loc(
          "يمكنك تجميع +2 فوق +2 أو +4 فوق +4، أو سحب المجموع عند الضغط على الكومة",
          "You can stack +2/+4 or tap the draw deck to collect the accumulated penalty.",
          "Можно складывать +2/+4 или взять накопленные карты из колоды.",
          "可叠加 +2/+4，或点击牌堆摸取累计罚牌。",
          "可疊加 +2/+4，或點擊牌堆摸取累計罰牌。",
          "می‌توانید +۲/+۴ را روی هم بگذارید یا از دسته کارت بردارید."
        ),
      },
    ],
  },
  {
    id: "chess",
    inlineQuery: "شطرنج",
    title: loc("شطرنج", "Chess", "Шахматы", "国际象棋", "西洋棋", "شطرنج"),
    tagline: loc(
      "واجه خصمك على لوح خشبي كلاسيكي وحاصر ملكه بكش مات",
      "Outsmart your rival on a classic wooden board and deliver checkmate",
      "Обыграйте соперника на деревянной доске и поставьте мат",
      "在经典木质棋盘上智胜对手，将死对方国王",
      "在經典木質棋盤上智勝對手，將死對方國王",
      "روی تخته چوبی کلاسیک حریف را شکست دهید و کیش‌ومات کنید"
    ),
    tutorialSteps: [
      {
        id: "move",
        title: loc("حرك قطعك بذكاء", "Move your pieces", "Ходите фигурами", "移动棋子", "移動棋子", "مهره‌ها را حرکت دهید"),
        description: loc(
          "اضغط على أي قطعة بيضاء لتظهر لك الخانات المتاحة بنقاط واضحة",
          "Tap any white piece to reveal its legal move dots and capture rings.",
          "Нажмите на белую фигуру, чтобы увидеть доступные ходы.",
          "点击任意白棋即可查看可走圆点与吃子提示。",
          "點擊任意白棋即可查看可走圓點與吃子提示。",
          "روی هر مهره سفید بزنید تا خانه‌های مجاز نمایش داده شود."
        ),
      },
      {
        id: "castle",
        title: loc("التبييت والترقية", "Castling & promotion", "Рокировка и превращение", "王车易位与升变", "王車易位與升變", "قلعه رفتن و ترفیع"),
        description: loc(
          "يمكنك حماية الملك بالتبييت وترقية البيدق فور وصوله لآخر صف",
          "Castle to protect your king and promote pawns reaching the last rank.",
          "Используйте рокировку и превращайте пешку на последней линии.",
          "可使用王车易位保护国王，兵到底线可升变。",
          "可使用王車易位保護國王，兵到底線可升變。",
          "برای محافظت از شاه قلعه بروید و سرباز را در ردیف آخر ارتقا دهید."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("اذا انتهى وقتك", "If your clock hits zero", "Если время закончилось", "如果计时归零", "如果計時歸零", "اگر زمان شما تمام شود"),
        description: loc(
          "يفوز خصمك بالمباراة تلقائيا",
          "Your opponent wins the match automatically.",
          "Соперник автоматически побеждает.",
          "对手将自动获胜。",
          "對手將自動獲勝。",
          "حریف به‌طور خودکار برنده می‌شود."
        ),
      },
    ],
  },
  {
    id: "darts",
    inlineQuery: "رماية",
    title: loc("السهام", "Darts", "Дартс", "飞镖", "飛鏢", "دارت"),
    tagline: loc(
      "صوب على التربل والدبل لتصل الى الصفر قبل خصمك",
      "Hit triples and doubles to check out at zero before your opponent",
      "Попадайте в тройные и двойные сектора, чтобы первым дойти до нуля",
      "瞄准三倍与双倍区，率先减至 0 分获胜",
      "瞄準三倍與雙倍區，率先減至 0 分獲勝",
      "روی سه‌برابر و دوبرابر بزنید تا زودتر به صفر برسید"
    ),
    tutorialSteps: [
      {
        id: "aim_x",
        title: loc("ثبت الاتجاه الافقي", "Lock horizontal aim", "Зафиксируйте горизонталь", "锁定水平位置", "鎖定水平位置", "قفل محور افقی"),
        description: loc(
          "اضغط في اي مكان عندما يمر المؤشر فوق القطاع المطلوب",
          "Tap anywhere on the screen as the crosshair sweeps over your target sector.",
          "Нажмите, когда линия пройдёт через нужный сектор.",
          "当准星经过目标扇区时点击锁定水平位置。",
          "當準星經過目標扇區時點擊鎖定水平位置。",
          "وقتی نشانگر روی بخش مورد نظر رسید ضربه بزنید."
        ),
      },
      {
        id: "aim_y",
        title: loc("ثبت الارتفاع وارم السهم", "Lock height and throw", "Зафиксируйте высоту и бросьте", "锁定高度并投掷", "鎖定高度並投擲", "ارتفاع را قفل و پرتاب کنید"),
        description: loc(
          "اضغط مرة ثانية لتثبيت الارتفاع واطلاق السهم نحو اللوحة",
          "Tap a second time to lock vertical aim and release the dart.",
          "Нажмите второй раз, чтобы бросить дротик.",
          "再次点击锁定垂直高度并投出飞镖。",
          "再次點擊鎖定垂直高度並投出飛鏢。",
          "بار دوم ضربه بزنید تا دارت پرتاب شود."
        ),
      },
      {
        id: "checkout",
        title: loc("الوصول الى الصفر", "Reach exactly zero", "Ровно до нуля", "恰好减到零分", "恰好減到零分", "رسیدن دقیق به صفر"),
        description: loc(
          "كل اصابة تخصم من رصيدك، ومن يصل للصفر تماما يفوز",
          "Every hit subtracts from your score. Hit zero exactly to win.",
          "Каждое попадание вычитается из счёта; побеждает дошедший ровно до 0.",
          "每次命中扣减对应分数，恰好减到 0 即获胜。",
          "每次命中扣減對應分數，恰好減到 0 即獲勝。",
          "هر ضربه از امتیاز کم می‌شود و رسیدن دقیق به صفر برنده است."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("اذا تجاوزت النقاط المتبقية", "If you bust below zero", "Если перебор ниже нуля", "如果扣分超过剩余分", "如果扣分超過剩餘分", "اگر از صفر رد شوید"),
        description: loc(
          "لا تحتسب الرمية ويبقى رصيدك كما هو",
          "The throw busts and your score stays unchanged.",
          "Бросок сгорает, счёт остаётся прежним.",
          "本轮爆分无效，分数保持不变。",
          "本輪爆分無效，分數保持不變。",
          "پرتاب حساب نمی‌شود و امتیاز شما ثابت می‌ماند."
        ),
      },
    ],
  },
  {
    id: "chips",
    inlineQuery: "شيبس",
    title: loc("شيبس", "Chips", "Чипсы", "炸薯片", "炸洋芋片", "چیپس"),
    tagline: loc(
      "اخبئ 3 قنابل في صينيتك وتفاد قنابل خصمك لتفوز",
      "Hide 3 bombs in your tray and dodge your opponent's traps",
      "Спрячьте 3 бомбы на подносе и избегайте ловушек соперника",
      "在餐盘藏好 3 颗炸弹，避开对手陷阱获胜",
      "在餐盤藏好 3 顆炸彈，避開對手陷阱獲勝",
      "۳ بمب در سینی خود پنهان کنید و از تله‌های حریف فرار کنید"
    ),
    tutorialSteps: [
      {
        id: "hide",
        title: loc("اخبئ 3 قنابل", "Hide 3 bombs", "Спрячьте 3 бомбы", "隐藏 3 颗炸弹", "隱藏 3 顆炸彈", "۳ بمب پنهان کنید"),
        description: loc(
          "اضغط على 3 قطع شيبس في صينيتك او اختر عشوائي قبل بدء الجولة",
          "Tap 3 chips on your tray or shuffle randomly before the match begins.",
          "Выберите 3 чипсины на своём подносе или нажмите случайно.",
          "开局前在自己的餐盘里藏好 3 颗炸弹。",
          "開局前在自己的餐盤裡藏好 3 顆炸彈。",
          "پیش از شروع بازی ۳ بمب در سینی خود بگذارید."
        ),
      },
      {
        id: "pick",
        title: loc("اختر قطعة من صينية خصمك", "Pick from opponent's tray", "Берите с подноса соперника", "从对手餐盘挑选", "從對手餐盤挑選", "از سینی حریف انتخاب کنید"),
        description: loc(
          "كل قنبلة تنفجر تخصم قلبا واحدا من الذي ضغط عليها",
          "Hitting a bomb costs one heart; last player standing wins.",
          "Попадание на бомбу отнимает одно сердце.",
          "踩到炸弹会扣除一颗红心，率先清空对方红心获胜。",
          "踩到炸彈會扣除一顆紅心，率先清空對方紅心獲勝。",
          "هر بمب یک قلب از انتخاب‌کننده کم می‌کند."
        ),
      },
    ],
    whatIfRules: [timeoutRule()],
  },
  {
    id: "snowball",
    inlineQuery: "كرة ثلج",
    title: loc("كرة ثلج", "Snowball", "Снежки", "雪球大战", "雪球大戰", "گلوله برفی"),
    tagline: loc(
      "حدد زاوية وقوة الرمية واصب خصمك بكرات الثلج",
      "Aim your angle and power to knock out your rival with snowballs",
      "Рассчитайте угол и силу броска, чтобы сбить соперника снежком",
      "调整角度与力度，用雪球击倒对手",
      "調整角度與力度，用雪球擊倒對手",
      "زاویه و قدرت پرتاب را تنظیم کنید و حریف را بزنید"
    ),
    tutorialSteps: [
      {
        id: "drag",
        title: loc("اسحب للتصويب", "Drag to aim", "Потяните для прицела", "拖动瞄准", "拖曳瞄準", "برای نشانه بکشید"),
        description: loc(
          "اسحب اصبعك لتحديد الزاوية والقوة ثم اترك لرمي الكرة",
          "Pull back to adjust angle and power, then release to throw.",
          "Оттяните, чтобы выбрать угол и силу, затем отпустите.",
          "向后拖动调整抛物线与力度，松开投出雪球。",
          "向後拖曳調整拋物線與力度，放開投出雪球。",
          "بکشید و پس از تنظیم زاویه و قدرت رها کنید."
        ),
      },
      {
        id: "head",
        title: loc("اضابة الراس مضاعفة", "Headshots deal extra damage", "В голову — больше урона", "爆头造成更高伤害", "爆頭造成更高傷害", "ضربه به سر آسیب بیشتری دارد"),
        description: loc(
          "اصابة الراس تنقص صحة خصمك بسرعة كبيرة",
          "Direct headshots drain your opponent's health much faster.",
          "Прямое попадание в голову наносит повышенный урон.",
          "命中头部能更快清空对手血量。",
          "命中頭部能更快清空對手血量。",
          "ضربه مستقیم به سر حریف را سریع‌تر از پا درمی‌آورد."
        ),
      },
    ],
    whatIfRules: [timeoutRule()],
  },
  {
    id: "gravity",
    inlineQuery: "جاذبية",
    title: loc("تسلق الجاذبية", "Gravity Run", "Гравитация", "重力跑酷", "重力跑酷", "فرار گرانش"),
    tagline: loc(
      "اقلب الجاذبية في اللحظة المناسبة لتتفادى الفخاخ وتسبق خصمك",
      "Flip gravity at the right moment to dodge traps and outrun your rival",
      "Переключайте гравитацию вовремя, чтобы обойти ловушки и победить",
      "把握时机反转重力，躲避陷阱率先冲线",
      "把握時機反轉重力，躲避陷阱率先衝線",
      "در لحظه مناسب گرانش را برعکس کنید و از تله‌ها بگذرید"
    ),
    tutorialSteps: [
      {
        id: "flip",
        title: loc("اضغط لقلب الجاذبية", "Tap to flip gravity", "Нажмите для смены гравитации", "点击反转重力", "點擊反轉重力", "برای تغییر گرانش ضربه بزنید"),
        description: loc(
          "ضغطة واحدة تجعل لاعبك يقفز بين الارض والسقف",
          "A single tap switches your runner between the floor and ceiling.",
          "Одно нажатие переключает бег между полом и потолком.",
          "点击屏幕在地面和天花板之间切换奔跑。",
          "點擊螢幕在地面和天花板之間切換奔跑。",
          "یک ضربه بازیکن را بین زمین و سقف جابه‌جا می‌کند."
        ),
      },
      {
        id: "survive",
        title: loc("تفاد الاشواك والجدران", "Dodge spikes and walls", "Избегайте шипов и стен", "躲避尖刺与墙壁", "躲避尖刺與牆壁", "از تیغ‌ها و دیوارها دوری کنید"),
        description: loc(
          "من يصمد اكثر او يصل للنهاية اولا يفوز بالسباق",
          "Outlast your opponent or cross the finish line first to win.",
          "Продержитесь дольше соперника или финишируйте первым.",
          "坚持更久或先到达终点即可获胜。",
          "堅持更久或先到達終點即可獲勝。",
          "هرکس بیشتر دوام بیاورد یا اول به خط پایان برسد برنده است."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("اذا لمست شوكة او جدارا", "If you hit spikes or a wall", "Если задеть шипы или стену", "如果撞到尖刺或墙壁", "如果撞到尖刺或牆壁", "اگر به تیغ یا دیوار برخورد کنید"),
        description: loc(
          "تنتهي جولتك فورا وتخسر السباق",
          "Your run ends immediately.",
          "Забег завершается мгновенно.",
          "本次挑战立即结束。",
          "本次挑戰立即結束。",
          "دور شما بلافاصله تمام می‌شود."
        ),
      },
    ],
  },
  {
    id: "connect4",
    inlineQuery: "كونكت فور",
    title: loc("كونكت فور", "Connect 4", "4 в ряд", "四子棋", "四子棋", "چهار در یک ردیف"),
    tagline: loc(
      "كوّن اربعة اقراص متتالية افقيا او راسيا او قطريا قبل خصمك",
      "Line up four discs horizontally, vertically, or diagonally first",
      "Соберите четыре фишки в ряд раньше соперника",
      "率先在横、竖或斜方向连成四子获胜",
      "率先在橫、豎或斜方向連成四子獲勝",
      "زودتر از حریف چهار مهره در یک ردیف بسازید"
    ),
    tutorialSteps: [
      {
        id: "drop",
        title: loc("اسقط قرصك في عمود", "Drop your disc", "Бросьте фишку в колонку", "点击列投放棋子", "點擊列投放棋子", "مهره را در ستون بیندازید"),
        description: loc(
          "اضغط على اي عمود متاح ليسقط القرص الى اسفل خانة فارغة",
          "Tap any open column to drop your disc to the lowest empty slot.",
          "Нажмите на колонку — фишка упадёт вниз.",
          "点击任意未满列，棋子会自动落到最底部。",
          "點擊任意未滿列，棋子會自動落到最底部。",
          "روی هر ستون خالی بزنید تا مهره پایین بیفتد."
        ),
      },
      {
        id: "line",
        title: loc("اربع اقراص متتالية", "Connect four in a row", "Четыре подряд", "四子连线", "四子連線", "چهار مهره پشت سر هم"),
        description: loc(
          "افقي او عمودي او مائل — امنع خصمك وابن صفك",
          "Horizontal, vertical, or diagonal — block your opponent while building your line.",
          "Блокируйте соперника и стройте свою линию из четырёх.",
          "兼顾进攻与防守，先连成四子获胜。",
          "兼顧進攻與防守，先連成四子獲勝。",
          "جلوی حریف را بگیرید و ردیف خود را بسازید."
        ),
      },
    ],
    whatIfRules: [timeoutRule()],
  },
  {
    id: "dots",
    inlineQuery: "نقاط",
    title: loc("نقاط ومربعات", "Dots & Boxes", "Точки и квадраты", "点格棋", "點格棋", "نقطه و مربع"),
    tagline: loc(
      "ارسم الخطوط واغلق اكبر عدد من المربعات لتفوز",
      "Draw lines and capture more boxes than your opponent to win",
      "Проводите линии и закрывайте больше квадратов, чем соперник",
      "连线围成方块，占领最多方块者获胜",
      "連線圍成方塊，佔領最多方塊者獲勝",
      "خط بکشید و مربع‌های بیشتری از حریف ببندید"
    ),
    tutorialSteps: [
      {
        id: "line",
        title: loc("ارسم خطا بين نقطتين", "Draw a line", "Проведите линию", "连接两点画线", "連接兩點畫線", "بین دو نقطه خط بکشید"),
        description: loc(
          "اضغط بين اي نقطتين متجاورتين لرسم خطك",
          "Tap between any two adjacent dots to claim the edge.",
          "Нажмите между соседними точками.",
          "点击相邻两点之间的空白处连线。",
          "點擊相鄰兩點之間的空白處連線。",
          "بین دو نقطه مجاور بزنید تا خط رسم شود."
        ),
      },
      {
        id: "bonus",
        title: loc("دور اضافي عند الاغلاق", "Extra turn per box", "Доп. ход за квадрат", "围成方块再走一步", "圍成方塊再走一步", "نوبت اضافه با بستن مربع"),
        description: loc(
          "كل مربع تغلقه يمنحك نقطة ودورا اضافيا مباشرا",
          "Closing a box scores a point and gives you another turn immediately.",
          "Каждый закрытый квадрат даёт очко и ещё один ход.",
          "每完成一个方块得分并获得额外回合。",
          "每完成一個方塊得分並獲得額外回合。",
          "هر مربع بسته امتیاز و نوبت اضافه می‌دهد."
        ),
      },
    ],
    whatIfRules: [],
  },
  {
    id: "wordguess",
    inlineQuery: "خمن الكلمة",
    title: loc("خمن الكلمة", "Word Guess", "Угадай слово", "猜词挑战", "猜詞挑戰", "حدس کلمه"),
    tagline: loc(
      "اكتشف الكلمة العربية المخفية بالوان التلميح قبل نفاد محاولاتك",
      "Guess the hidden Arabic word using color clues before attempts run out",
      "Отгадайте скрытое арабское слово по цветовым подсказкам",
      "根据颜色提示在限定次数内猜出隐藏单词",
      "根據顏色提示在限定次數內猜出隱藏單詞",
      "کلمه پنهان را با کمک رنگ‌ها پیش از پایان فرصت حدس بزنید"
    ),
    tutorialSteps: [
      {
        id: "colors",
        title: loc("افهم الوان التلميح", "Read the color clues", "Читайте подсказки", "看懂颜色提示", "看懂顏色提示", "معنی رنگ‌ها"),
        description: loc(
          "الاخضر مكان صحيح، البرتقالي حرف موجود بمكان اخر، والبنفسجي اختلاف همزة او تاء",
          "Green = right spot, orange = wrong spot, purple = same letter with a different Arabic form.",
          "Зелёный — точное место, оранжевый — буква есть в другом месте.",
          "绿色位置正确，橙色字母存在但位置不对。",
          "綠色位置正確，橙色字母存在但位置不對。",
          "سبز جای درست، نارنجی در جای دیگر و بنفش شکل متفاوت حرف."
        ),
      },
    ],
    whatIfRules: [],
  },
  {
    id: "numbersort",
    inlineQuery: "ترتيب الارقام",
    title: loc("ترتيب الأرقام", "Number Sort", "Пятнашки", "数字华容道", "數字華容道", "مرتب‌سازی اعداد"),
    tagline: loc(
      "رتب الارقام تصاعديا باقل عدد من الحركات قبل انتهاء الوقت",
      "Slide tiles into ascending order before time runs out",
      "Расставьте числа по порядку быстрее соперника",
      "在倒计时结束前将数字按顺序排好",
      "在倒數計時結束前將數字按順序排好",
      "اعداد را پیش از پایان زمان به ترتیب بچینید"
    ),
    tutorialSteps: [
      {
        id: "slide",
        title: loc("حرك المربع المجاور", "Slide adjacent tiles", "Двигайте плитки", "滑动相邻方块", "滑動相鄰方塊", "مربع مجاور را حرکت دهید"),
        description: loc(
          "اضغط على اي رقم مجاور للفراغ لتحريكه نحو مكانه الصحيح",
          "Tap any tile next to the empty space to slide it into place.",
          "Нажмите на число рядом с пустой клеткой.",
          "点击空格旁的任意数字即可滑动位置。",
          "點擊空格旁的任意數字即可滑動位置。",
          "روی هر عدد کنار خانه خالی بزنید تا جابه‌جا شود."
        ),
      },
    ],
    whatIfRules: [
      {
        title: loc("اذا انتهى الوقت", "If time runs out", "Если время вышло", "如果时间耗尽", "如果時間耗盡", "اگر زمان تمام شود"),
        description: loc(
          "يفوز صاحب اكبر عدد من الارقام في مكانها الصحيح",
          "Whoever has more tiles in their correct slot wins.",
          "Побеждает тот, у кого больше чисел на своих местах.",
          "正确归位数字更多的一方获胜。",
          "正確歸位數字更多的一方獲勝。",
          "بازیکنی که اعداد درست بیشتری دارد برنده است."
        ),
      },
    ],
  },
  {
    id: "memory",
    inlineQuery: "تطابق",
    title: loc("تطابق البطاقات", "Memory Match", "Найди пару", "记忆翻牌", "記憶翻牌", "حافظه"),
    tagline: loc(
      "تذكر مواقع البطاقات وطابق اكبر عدد من الازواج",
      "Remember card positions and match more pairs than your rival",
      "Запоминайте расположение карт и собирайте пары",
      "记住卡牌位置，配对更多相同图案",
      "記住卡牌位置，配對更多相同圖案",
      "جای کارت‌ها را به خاطر بسپارید و جفت‌ها را پیدا کنید"
    ),
    tutorialSteps: [
      {
        id: "flip",
        title: loc("اقلب بطاقتين", "Flip two cards", "Откройте две карты", "翻开两张卡牌", "翻開兩張卡牌", "دو کارت برگردانید"),
        description: loc(
          "اذا تطابقت البطاقتان تكسب نقطة وتستمر باللعب فورا",
          "Matching pairs earn a point and grant an immediate extra turn.",
          "При совпадении вы получаете очко и продолжаете ход.",
          "翻出相同图案即可得分并继续翻牌。",
          "翻出相同圖案即可得分並繼續翻牌。",
          "اگر دو کارت یکی باشند امتیاز و نوبت اضافه می‌گیرید."
        ),
      },
    ],
    whatIfRules: [],
  },
  {
    id: "find",
    inlineQuery: "المتشابه",
    title: loc("المتشابه", "Spot Match", "Найди общее", "找相同", "找相同", "شکل مشابه"),
    tagline: loc(
      "ابحث عن الشكل المتكرر بين الدائرتين واضغط عليه قبل خصمك",
      "Find the single matching symbol between both circles first",
      "Найдите единственный общий символ между двумя кругами",
      "抢先找出两个圆盘中唯一相同的图案",
      "搶先找出兩個圓盤中唯一相同的圖案",
      "شکل مشترک بین دو دایره را زودتر از حریف پیدا کنید"
    ),
    tutorialSteps: [
      {
        id: "spot",
        title: loc("شكل واحد فقط متكرر", "Exactly one match", "Одно совпадение", "只有一个相同", "只有一個相同", "فقط یک شکل مشترک"),
        description: loc(
          "اضغط على الشكل المشترك في اي من الدائرتين لتخطف النقطة",
          "Tap the shared symbol in either circle to score immediately.",
          "Нажмите на общий символ в любом круге.",
          "在任意圆盘点击相同的图案即可得分。",
          "在任意圓盤點擊相同的圖案即可得分。",
          "روی شکل مشترک در هرکدام از دایره‌ها بزنید."
        ),
      },
    ],
    whatIfRules: [],
  },
  {
    id: "numberguess",
    inlineQuery: "خمن الرقم",
    title: loc("خمن الرقم", "Number Guess", "Угадай число", "猜数字", "猜數字", "حدس عدد"),
    tagline: loc(
      "اكتشف الرقم السري بتلميحات اكبر واصغر قبل خصمك",
      "Find the secret number using higher/lower clues first",
      "Угадайте загаданное число по подсказкам больше/меньше",
      "根据大小提示抢先猜出神秘数字",
      "根據大小提示搶先猜出神秘數字",
      "عدد پنهان را با راهنمایی بزرگ‌تر و کوچک‌تر زودتر پیدا کنید"
    ),
    tutorialSteps: [
      {
        id: "guess",
        title: loc("استفد من النطاق", "Narrow the range", "Сужайте диапазон", "缩小范围", "縮小範圍", "محدوده را کوچک کنید"),
        description: loc(
          "بعد كل تخمين سيظهر لك ان كان الرقم السري اكبر او اصغر",
          "After each guess you'll know if the secret number is higher or lower.",
          "После каждой попытки появится подсказка больше или меньше.",
          "每次猜测后都会提示目标数字更大还是更小。",
          "每次猜測後都會提示目標數字更大還是更小。",
          "پس از هر حدس مشخص می‌شود عدد بزرگ‌تر است یا کوچک‌تر."
        ),
      },
    ],
    whatIfRules: [],
  },
];
