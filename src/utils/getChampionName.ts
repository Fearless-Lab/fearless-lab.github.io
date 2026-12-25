import type { Champion } from "@/utils/fetchChampions";

/**
 * 챔피언 id(예: "MonkeyKing")를 한글 이름(예: "오공")으로 바꾼다.
 * 챔피언 목록이 아직 로드되지 않았거나 찾지 못하면 id를 그대로 돌려준다.
 */
export const getChampionName = (
  champions: Champion[],
  id: string | undefined,
): string => {
  if (!id) return "";
  return champions.find((c) => c.id === id)?.name ?? id;
};
