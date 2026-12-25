import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { fetchBanPickBySet } from "@/apis/service/fetchBanPickBySet";

interface UsePreviousPicksByLaneOptions {
  matchId: string;
  currentSet: number;
  currentStep: number;
  teamName: string;
  oppositeTeam: string;
}

const LANE_COUNT = 5;

/**
 * 지난 세트들에서 각 팀이 라인별로 사용한 챔피언 목록.
 * 반환값의 picksByTeam[팀이름][라인 인덱스] = 세트 순서대로 쌓인 챔피언 id 배열.
 * 현재 세트가 끝났으면(스왑까지 완료) 현재 세트도 포함한다.
 */
export const usePreviousPicksByLane = ({
  matchId,
  currentSet,
  currentStep,
  teamName,
  oppositeTeam,
}: UsePreviousPicksByLaneOptions) => {
  const isCurrentSetFinished = currentStep === 21;

  const queries = useQueries({
    queries: Array.from(
      { length: isCurrentSetFinished ? currentSet : currentSet - 1 },
      (_, i) => {
        const setNum = i + 1;
        return {
          queryKey: ["banPickSet", matchId, setNum],
          queryFn: () =>
            fetchBanPickBySet(matchId, setNum, teamName, oppositeTeam),
          staleTime: Infinity,
        };
      },
    ),
  });

  const isLoading = queries.some((q) => q.isLoading);
  const isError = queries.some((q) => q.isError);
  const hasData = queries.length > 0 && queries.some((q) => q.data);

  const picksByTeam = useMemo(() => {
    const emptyLanes = () =>
      Array.from({ length: LANE_COUNT }, () => [] as string[]);
    const result: Record<string, string[][]> = {
      [teamName]: emptyLanes(),
      [oppositeTeam]: emptyLanes(),
    };

    queries.forEach((q) => {
      const data = q.data;
      if (!data) return;

      [teamName, oppositeTeam].forEach((name) => {
        const picks = data.banPickByTeam?.[name]?.pick ?? [];
        picks.forEach((champ: string, idx: number) => {
          if (idx < LANE_COUNT && champ) result[name][idx].push(champ);
        });
      });
    });

    return result;
  }, [queries, teamName, oppositeTeam]);

  return { picksByTeam, isLoading, isError, hasData };
};
