import { create } from "zustand";

interface BanPickTimerState {
  remainingTime: number;
  setRemainingTime: (time: number) => void;

  isMuted: boolean;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
}

export const useBanPickTimerStore = create<BanPickTimerState>((set) => ({
  remainingTime: 0,
  setRemainingTime: (time) => set({ remainingTime: time }),

  // 효과음은 기본으로 꺼 둠 (팀 링크·관전자 링크 공통). 음소거 버튼으로 켬
  isMuted: true,
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  setMuted: (muted) => set({ isMuted: muted }),
}));
