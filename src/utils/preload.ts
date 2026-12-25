const DDRAGON_CDN = "https://ddragon.leagueoflegends.com/cdn";

// 이미 요청한 이미지 주소. 같은 이미지를 여러 번 내려받지 않도록 막는다.
const requested = new Set<string>();

// 이미지를 미리 받아 브라우저 캐시에 넣어 둔다. 실제로 화면에 쓸 때는 캐시에서 바로 뜬다.
const preloadImage = (src: string) => {
  if (requested.has(src)) return;
  requested.add(src);

  const img = new Image();
  img.decoding = "async";
  img.src = src;
};

/** 가로형 스플래시 일러스트 (팀 링크 픽 카드) */
export const preloadSplash = (champId: string) =>
  preloadImage(`${DDRAGON_CDN}/img/champion/splash/${champId}_0.jpg`);

/** 세로형 로딩 일러스트 (관전자 화면 픽 카드) */
export const preloadLoadingArt = (champId: string) =>
  preloadImage(`${DDRAGON_CDN}/img/champion/loading/${champId}_0.jpg`);

/** 정사각 초상화 (밴 칸, 이전 세트 챔피언) */
export const preloadSquare = (version: string, champId: string) =>
  preloadImage(`${DDRAGON_CDN}/${version}/img/champion/${champId}.png`);
