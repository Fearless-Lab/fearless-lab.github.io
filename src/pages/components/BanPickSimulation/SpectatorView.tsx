import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PHASE } from "@constants/banPick";
import type { Champion } from "@/utils/fetchChampions";
import { getChampionName } from "@/utils/getChampionName";
import { usePreviousPicksByLane } from "@/hooks/banPick/usePreviousPicksByLane";
import { SeriesScore } from "./SeriesScore";
import BanPickFlowModal from "./BanPickFlowModal";
import MuteToggleButton from "./MuteToggleButton";
import { useBanPickTimerStore } from "@/store/banPickTimerStore";
import { preloadLoadingArt, preloadSquare } from "@/utils/preload";
import { ChevronDoubleRightIcon } from "@heroicons/react/24/outline";

import MasterBot from "@/assets/Position_Master-Bot.png";
import MasterJungle from "@/assets/Position_Master-Jungle.png";
import MasterMid from "@/assets/Position_Master-Mid.png";
import MasterSupport from "@/assets/Position_Master-Support.png";
import MasterTop from "@/assets/Position_Master-Top.png";

import DiamondBot from "@/assets/Position_Diamond-Bot.png";
import DiamondJungle from "@/assets/Position_Diamond-Jungle.png";
import DiamondMid from "@/assets/Position_Diamond-Mid.png";
import DiamondSupport from "@/assets/Position_Diamond-Support.png";
import DiamondTop from "@/assets/Position_Diamond-Top.png";

import GrandmasterBot from "@/assets/Position_Grandmaster-Bot.png";
import GrandmasterJungle from "@/assets/Position_Grandmaster-Jungle.png";
import GrandmasterMid from "@/assets/Position_Grandmaster-Mid.png";
import GrandmasterSupport from "@/assets/Position_Grandmaster-Support.png";
import GrandmasterTop from "@/assets/Position_Grandmaster-Top.png";

type Side = "blue" | "red";

// 방송 송출(OBS 브라우저 소스) 기준 캔버스 크기
const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
const SLOT_COUNT = 5;
const SWAP_STEP = PHASE.findIndex((p) => p.type === "swap");

// 팀 구분 없는 라인 아이콘 (하드 피어리스 SERIES BAN. 팀 링크 ChampionsByLane과 같은 아이콘)
const NEUTRAL_LANE_ICONS = [
  MasterTop,
  MasterJungle,
  MasterMid,
  MasterBot,
  MasterSupport,
];

// 라인 순서: 탑 · 정글 · 미드 · 원딜 · 서폿 (팀 링크 화면 PickColumn과 같은 아이콘)
const LANE_ICONS: Record<Side, string[]> = {
  blue: [DiamondTop, DiamondJungle, DiamondMid, DiamondBot, DiamondSupport],
  red: [
    GrandmasterTop,
    GrandmasterJungle,
    GrandmasterMid,
    GrandmasterBot,
    GrandmasterSupport,
  ],
};

// rippleColor: 현재 선택 중인 칸의 깜빡임(animate-border-ripple) 색. 팀 링크 화면과 같은 값
const SIDE_STYLE: Record<
  Side,
  { bar: string; pickRipple: string; banRipple: string }
> = {
  blue: {
    bar: "bg-sky-400",
    pickRipple: "rgba(96, 165, 250, 0.7)",
    banRipple: "rgba(96, 165, 250, 0.9)",
  },
  red: {
    bar: "bg-rose-400",
    pickRipple: "rgba(244, 63, 94, 0.7)",
    banRipple: "rgba(244, 63, 94, 0.9)",
  },
};

interface SpectatorViewProps {
  matchId: string;
  teamName: string;
  oppositeTeam: string;
  mode: string;
  bestOf: number;
  teams: { blue: string; red: string };
  picks: Record<Side, (string | undefined)[]>;
  bans: Record<Side, (string | undefined)[]>;
  scores: Record<Side, number>;
  currentSet: number;
  currentStep: number;
  startedAt: Date | null;
  finished: boolean;
  champions: Champion[];
  version: string;
  timer: ReactNode;
}

/** 1920×1080 캔버스가 컨테이너 안에 잘리지 않고 다 들어가도록 비율 유지하며 축소/확대 */
const useFitScale = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () =>
      setScale(
        Math.min(
          el.clientWidth / CANVAS_WIDTH,
          el.clientHeight / CANVAS_HEIGHT,
        ),
      );

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { containerRef, scale };
};

/**
 * 팀 카드 위 색 선. 남은 시간 비율(ratio)만큼 가운데(타이머) 쪽으로 줄어든다.
 * 줄어들 때만 트랜지션을 걸어, 다음 단계로 넘어가며 다시 꽉 찰 때는 바로 채운다.
 */
const TimerBar = ({
  side,
  ratio,
  dimmed,
}: {
  side: Side;
  ratio: number;
  dimmed: boolean;
}) => {
  const [prevRatio, setPrevRatio] = useState(ratio);
  const [isShrinking, setIsShrinking] = useState(false);

  if (ratio !== prevRatio) {
    setIsShrinking(ratio < prevRatio);
    setPrevRatio(ratio);
  }

  return (
    <div className="h-1 w-full bg-white/10 overflow-hidden">
      <div
        className={`h-full w-full ${SIDE_STYLE[side].bar} ${
          dimmed ? "opacity-40" : ""
        }`}
        style={{
          transform: `scaleX(${ratio})`,
          transformOrigin: side === "blue" ? "right" : "left",
          transition: isShrinking ? "transform 1s linear" : "none",
        }}
      />
    </div>
  );
};

const toSlots = (list: (string | undefined)[] | undefined) =>
  Array.from({ length: SLOT_COUNT }, (_, i) => list?.[i] || undefined);

const SpectatorView = ({
  matchId,
  teamName,
  oppositeTeam,
  mode,
  bestOf,
  teams,
  picks,
  bans,
  scores,
  currentSet,
  currentStep,
  startedAt,
  finished,
  champions,
  version,
  timer,
}: SpectatorViewProps) => {
  const { containerRef, scale } = useFitScale();
  const [isFlowOpen, setIsFlowOpen] = useState(false);

  // 관전자 링크 진입 1회 기록 (GA)
  useEffect(() => {
    if (typeof window.gtag !== "undefined") {
      window.gtag("event", "spectator_view_open", {
        mode,
        best_of: bestOf,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 진입 시 모든 챔피언 이미지를 미리 받아 둠. 픽/밴이 들어오는 순간 비어 보이지 않도록.
  // 용량이 작은 정사각 초상화를 먼저, 카드용 세로 일러스트를 그다음에 요청
  useEffect(() => {
    if (!version || champions.length === 0) return;
    champions.forEach((c) => preloadSquare(version, c.id));
    champions.forEach((c) => preloadLoadingArt(c.id));
  }, [champions, version]);

  const { picksByTeam, hasData: hasPreviousPicks } = usePreviousPicksByLane({
    matchId,
    currentSet,
    currentStep,
    teamName,
    oppositeTeam,
  });

  const phase = startedAt && !finished ? PHASE[currentStep] : undefined;
  const isActiveSlot = (side: Side, type: "ban" | "pick", index: number) =>
    phase?.type === type && phase.team === side && phase.index === index;
  // 스왑 단계부터 다음 세트가 시작되기 전까지(currentStep이 0으로 돌아가기 전) 라인 아이콘 표시
  const showLaneIcons = currentStep >= SWAP_STEP;

  // 타이머 선: 차례인 팀(스왑 땐 양 팀)만 남은 시간만큼 줄어듦. 단판(시간 무제한)·시작 전·종료 후엔 꽉 참
  const remainingTime = useBanPickTimerStore((s) => s.remainingTime);
  const getTimeRatio = (side: Side) => {
    if (!phase || bestOf === 1) return 1;
    if (phase.type !== "swap" && phase.team !== side) return 1;
    return Math.min(Math.max(remainingTime / phase.duration, 0), 1);
  };

  const showPreviousPicks = mode !== "normal" && hasPreviousPicks;

  // 밴픽 흐름 모달이 보여줄 '끝난 세트'가 하나라도 있을 때만 버튼 표시 (모달과 같은 기준)
  const finishedSetCount =
    currentStep === PHASE.length ? currentSet : currentSet - 1;
  const hasFlowRecord = finishedSetCount > 0;

  const renderTeamHeader = (side: Side) => {
    const isBlue = side === "blue";

    return (
      <div
        // 팀명은 바깥쪽 끝, 스코어는 가운데(타이머) 쪽. 레드는 좌우 반전
        className={`flex items-center justify-between gap-10 ${
          isBlue ? "" : "flex-row-reverse"
        }`}
      >
        <span
          className="text-[56px] font-black tracking-tight truncate max-w-[560px] text-white"
        >
          {teams[side]}
        </span>
        {/* 팀 링크 화면과 같은 스코어 박스를 가로로. 양 팀 모두 바깥쪽(팀명 쪽)부터 채움 */}
        <div className="h-[60px] shrink-0">
          <SeriesScore
            wins={scores[side]}
            bestOf={bestOf}
            orientation="horizontal"
            fillFromEnd={!isBlue}
          />
        </div>
      </div>
    );
  };

  const renderPickCard = (side: Side, champ: string | undefined, i: number) => {
    const isActive = isActiveSlot(side, "pick", i);

    // 일러스트를 background-image로 넣어야 깜빡임의 안쪽 빛(inset shadow)이 일러스트 위에 보임
    return (
      <div
        key={`${side}-pick-${i}`}
        role={champ ? "img" : undefined}
        aria-label={champ ? getChampionName(champions, champ) : undefined}
        // 일러스트가 바뀔 때만 부드럽게 전환. transition-all로 하면 깜빡임이 끝날 때
        // 테두리가 기본색(흰색)으로 넘어가며 잠깐 흰 테두리가 보이므로 background-image에만 적용
        className={`relative w-[168px] h-[560px] overflow-hidden bg-cover bg-center transition-[background-image] duration-200 ${
          isActive ? "animate-border-ripple" : ""
        }`}
        style={
          {
            backgroundImage: champ
              ? `url(https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champ}_0.jpg)`
              : "linear-gradient(to bottom, #1c2342, #0b0e1c)",
            "--ripple-color": SIDE_STYLE[side].pickRipple,
          } as React.CSSProperties
        }
      >
        {!champ && (
          <img
            src={LANE_ICONS[side][i]}
            alt=""
            className="absolute left-1/2 top-1/2 w-16 -translate-x-1/2 -translate-y-1/2 opacity-60"
          />
        )}

        {/* 스왑 이후: 챔피언이 들어간 카드에도 라인 아이콘을 띄워 어느 라인에 배치됐는지 보여줌 */}
        {champ && showLaneIcons && (
          <img
            src={LANE_ICONS[side][i]}
            alt=""
            className="absolute left-1/2 bottom-6 w-16 -translate-x-1/2 rounded-md bg-black/60 p-1"
          />
        )}
      </div>
    );
  };

  const renderBanSlot = (side: Side, champ: string | undefined, i: number) => {
    const isActive = isActiveSlot(side, "ban", i);

    return (
      <div
        key={`${side}-ban-${i}`}
        className={`relative w-[72px] h-[72px] overflow-hidden bg-[#141830] border border-white/15 ${
          isActive ? "animate-border-ripple" : ""
        }`}
        style={
          { "--ripple-color": SIDE_STYLE[side].banRipple } as React.CSSProperties
        }
      >
        {champ && version && (
          <img
            src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`}
            alt={getChampionName(champions, champ)}
            title={getChampionName(champions, champ)}
            className="w-full h-full object-cover"
          />
        )}
        {/* 팀 링크 화면(BanArea)과 같은 사선 */}
        <div
          className={`absolute top-1/2 left-1/2 w-[70%] h-[2px] -translate-x-1/2 -translate-y-1/2 rotate-45 pointer-events-none ${
            champ ? "bg-white" : "bg-white/30"
          }`}
        />
      </div>
    );
  };

  const getLanePicks = (side: Side, laneIndex: number) =>
    picksByTeam[teams[side]]?.[laneIndex] ?? [];

  const renderPortrait = (champ: string, key: string) =>
    version ? (
      <img
        key={key}
        src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`}
        alt={getChampionName(champions, champ)}
        title={getChampionName(champions, champ)}
        className="w-12 h-12"
      />
    ) : null;

  // 소프트 피어리스: 팀마다 못 쓰는 챔피언이 다르므로 팀별로 나눠 표시.
  // 라인 칸 너비는 쌓인 초상화 수만큼만(세트가 지날수록 가운데 기준으로 넓어짐).
  // 라인 순서는 위 카드와 같게(블루는 좌우 반전)
  const renderPreviousPicksByTeam = (side: Side) => (
    <div className={`flex gap-5 ${side === "blue" ? "flex-row-reverse" : ""}`}>
      {LANE_ICONS[side].map((icon, laneIndex) => (
        <div
          key={`${side}-prev-${laneIndex}`}
          className="min-w-12 flex flex-col items-center gap-2"
        >
          <img src={icon} alt="" className="w-6 opacity-70" />
          {/* 간격 없이 붙여서 한 줄에 최대 2개(48px×2), 넘치면 다음 줄로. 5세트면 2개 + 2개 + 1개 */}
          <div className="flex flex-wrap justify-center max-w-[96px]">
            {getLanePicks(side, laneIndex).map((champ, idx) =>
              renderPortrait(champ, `${champ}-${idx}`),
            )}
          </div>
        </div>
      ))}
    </div>
  );

  // 하드 피어리스: 이전 세트 챔피언은 양 팀 모두 못 쓰므로 라인별로 한데 모아 표시.
  // 팀 링크(ChampionsByLane)처럼 라인 아이콘 아래 두 줄. 진영이 바뀌어도 줄이 뒤바뀌지 않도록
  // 진영이 아닌 팀 기준으로 고정: 위 줄은 링크 기준 팀(1세트 블루), 아래 줄은 상대 팀
  const renderPreviousPicksMerged = () => (
    <div className="flex justify-center gap-10">
      {NEUTRAL_LANE_ICONS.map((icon, laneIndex) => (
        <div
          key={`merged-prev-${laneIndex}`}
          className="min-w-12 flex flex-col items-center gap-2"
        >
          <img src={icon} alt="" className="w-6 opacity-70" />
          {/* 두 줄과 초상화 모두 간격 없이 붙임 */}
          <div className="flex flex-col">
            {[teamName, oppositeTeam].map((name) => (
              <div key={name} className="flex min-h-12">
                {(picksByTeam[name]?.[laneIndex] ?? []).map((champ, idx) =>
                  renderPortrait(champ, `${name}-${champ}-${idx}`),
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <title>관전 - 모의 밴픽</title>
      {/* z-50: 네비게이션(z-50)보다 DOM상 뒤라 위를 덮고, body 끝에 붙는 모달(z-50/z-100)보다는 아래 */}
      <div
        ref={containerRef}
        className="fixed inset-0 z-50 app-bg overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 text-white flex flex-col px-12"
          style={{
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transform: `translate(-50%, -50%) scale(${scale})`,
          }}
        >
          {/* 상단: 팀명 · 스코어 · 타이머 */}
          <div className="h-[170px] grid grid-cols-[1fr_380px_1fr] items-center">
            {renderTeamHeader("blue")}

            <div className="flex flex-col items-center gap-2">
              <div className="[&>div]:text-[52px]">{timer}</div>
              <div className="flex items-center gap-5">
                {hasFlowRecord && (
                  <button
                    type="button"
                    aria-label="밴픽 흐름 보기"
                    title="밴픽 흐름 보기"
                    onClick={() => setIsFlowOpen(true)}
                    className="cursor-pointer text-white/60 hover:text-white transition-colors"
                  >
                    <ChevronDoubleRightIcon className="w-8 h-8" />
                  </button>
                )}
                {/* 팀 링크와 같은 음소거 버튼. 캔버스 크기에 맞게 아이콘만 키움 */}
                <div className="flex [&_svg]:w-8 [&_svg]:h-8">
                  <MuteToggleButton />
                </div>
              </div>
            </div>

            {renderTeamHeader("red")}
          </div>

          {/* 픽 카드 */}
          <div className="mt-4 flex justify-between">
            {(["blue", "red"] as Side[]).map((side) => (
              <div key={side} className="flex flex-col gap-3">
                <TimerBar
                  side={side}
                  ratio={getTimeRatio(side)}
                  dimmed={!!phase && phase.type !== "swap" && phase.team !== side}
                />
                {/* 양 팀 모두 가운데(타이머) 쪽부터 탑·정글·미드·원딜·서폿. 블루는 좌우 반전 */}
                <div
                  className={`flex gap-2 ${side === "blue" ? "flex-row-reverse" : ""}`}
                >
                  {toSlots(picks[side]).map((champ, i) =>
                    renderPickCard(side, champ, i),
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 밴 */}
          <div className="mt-8 flex justify-between">
            <div className="flex gap-3">
              {toSlots(bans.blue).map((champ, i) =>
                renderBanSlot("blue", champ, i),
              )}
            </div>
            {/* 레드 밴은 오른쪽 끝부터 채워지도록 좌우 반전 */}
            <div className="flex flex-row-reverse gap-3">
              {toSlots(bans.red).map((champ, i) =>
                renderBanSlot("red", champ, i),
              )}
            </div>
          </div>

          {/* 피어리스: 이전 세트에 라인별로 사용한 챔피언 */}
          {showPreviousPicks && (
            // 2행: 위에 SERIES BAN 문구, 아래에 블루·레드 라인별 챔피언
            <div className="mt-auto mb-6 flex flex-col items-center gap-3">
              <span className="font-[Oswald] text-[34px] font-bold leading-none tracking-[0.12em] whitespace-nowrap">
                SERIES BAN
              </span>
              {mode === "hardFearless" ? (
                renderPreviousPicksMerged()
              ) : (
                <div className="flex justify-center gap-16">
                  {renderPreviousPicksByTeam("blue")}
                  {renderPreviousPicksByTeam("red")}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 캔버스 밖(포털)에 뜨므로 축소 배율의 영향을 받지 않음 */}
      <BanPickFlowModal
        matchId={matchId}
        currentSet={currentSet}
        currentStep={currentStep}
        open={isFlowOpen}
        onClose={() => setIsFlowOpen(false)}
        version={version}
        hideDescription
      />
    </>
  );
};

export default SpectatorView;
