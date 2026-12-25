interface SeriesScoreProps {
  wins: number;
  bestOf: number;
  /** 기본은 세로(팀 링크 화면). 관전자 화면은 가로 */
  orientation?: "vertical" | "horizontal";
  /** 가로일 때 오른쪽부터 채움 (레드팀처럼 좌우 반전된 쪽) */
  fillFromEnd?: boolean;
}

const FILLED_BOX =
  "border-white bg-gradient-to-b from-white via-zinc-100 to-zinc-200 shadow-[0_0_6px_rgba(255,255,255,0.55)]";
const EMPTY_BOX = "border-white/40 bg-zinc-400/30";

export const SeriesScore = ({
  wins,
  bestOf,
  orientation = "vertical",
  fillFromEnd = false,
}: SeriesScoreProps) => {
  const visibleBoxes = Math.ceil(bestOf / 2);
  const boxes = Array.from({ length: visibleBoxes });

  if (orientation === "horizontal") {
    return (
      <div
        className={`flex items-center h-full gap-[3px] ${
          fillFromEnd ? "flex-row-reverse" : ""
        }`}
      >
        {boxes.map((_, index) => (
          <div
            key={index}
            className={`h-full aspect-[3/7] border transition-all duration-300 ${
              index < wins ? FILLED_BOX : EMPTY_BOX
            }`}
          />
        ))}
      </div>
    );
  }

  const reversed = [...boxes].reverse();

  return (
    <div className="flex flex-col justify-center items-center h-full py-1 w-8 gap-[3px]">
      {reversed.map((_, revIndex) => {
        const indexFromBottom = visibleBoxes - revIndex - 1;
        const isFilled = indexFromBottom < wins;

        return (
          <div
            key={revIndex}
            className={`w-full h-[25%] border transition-all duration-300 ${
              isFilled ? FILLED_BOX : EMPTY_BOX
            }`}
          />
        );
      })}
    </div>
  );
};
