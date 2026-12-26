import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ExclamationCircleIcon,
  CheckCircleIcon,
} from "@heroicons/react/16/solid";
import { useEffect, useState } from "react";
import CopyLinkButton from "./CopyLinkButton";
import {
  koreanModeToEnglish,
  modalDescription,
  modeDescription,
} from "@constants/category";
import { initializeDoc } from "@/apis/firebase/initializeDoc";

// 관전자 화면 업데이트 안내(NEW 배지 + 설명 한 줄). 안내 기간이 끝나면 false로
const SPECTATOR_UPDATE_NOTICE = true;

interface BanpickNoticeModalProps {
  open: boolean;
  onClose: () => void;
  blueTeamName: string;
  redTeamName: string;
  matchId: string;
  mode: string;
  bestOf: number;
}

const BanPickNoticeModal = ({
  open,
  onClose,
  blueTeamName,
  redTeamName,
  matchId,
  mode,
  bestOf,
}: BanpickNoticeModalProps) => {
  const parsedMode = koreanModeToEnglish[mode];

  useEffect(() => {
    if (open) {
      initializeDoc({
        matchId,
        mode: parsedMode,
        blueTeamName,
        redTeamName,
      });
    }
  }, [open, matchId, mode, blueTeamName, redTeamName, bestOf]);

  const [copied, setCopied] = useState<"blue" | "red" | "guest" | null>(null);

  const handleCopy = (team: "blue" | "red" | "guest") => {
    const teamNames = {
      blue: blueTeamName,
      red: redTeamName,
    };

    const isGuest = team === "guest";
    const teamName = isGuest ? blueTeamName : teamNames[team];
    const oppositeTeamName = isGuest
      ? redTeamName
      : team === "blue"
      ? teamNames.red
      : teamNames.blue;

    const basePath = `${window.location.origin}`;
    const params = new URLSearchParams({
      matchId,
      teamName: teamName,
      mode: koreanModeToEnglish[mode],
      initialTeam: team === "guest" ? "blue" : team,
      oppositeTeam: oppositeTeamName,
      bestOf: bestOf.toString(),
    });

    if (isGuest) params.append("guest", "true");

    const url = `${basePath}/banPickSimulation?${params.toString()}`;

    navigator.clipboard.writeText(url);
    setCopied(team);

    if (typeof window.gtag !== "undefined") {
      window.gtag("event", "banpick_link_copy", {
        link_type: team,
        mode: parsedMode,
        best_of: bestOf,
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setCopied(null);
          onClose();
        }
      }}
    >
      <DialogContent
        className="bg-neutral-900 border border-neutral-700 text-white w-full max-w-[calc(100%-2rem)] mx-auto z-100"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg md:text-xl">
            밴픽 시뮬레이터 참여 전 주의사항
          </DialogTitle>
          <DialogDescription className="text-gray-400 mt-2 text-sm">
            아래 내용을 반드시 확인하고 진행해주세요.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 text-sm text-white space-y-3">
          <div className="flex items-center gap-2 whitespace-pre-line">
            <CheckCircleIcon className="w-5 h-5 text-green-400 shrink-0" />
            {modeDescription[mode]}
          </div>

          {modalDescription.error.map((d, i) => (
            <div
              key={i}
              className="flex items-center gap-2 whitespace-pre-line"
            >
              <ExclamationCircleIcon className="w-5 h-5 text-rose-400 shrink-0" />
              {d}
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
          <CopyLinkButton
            team="blue"
            copied={copied}
            teamName={blueTeamName}
            onCopy={handleCopy}
          />
          <CopyLinkButton
            team="red"
            copied={copied}
            teamName={redTeamName}
            onCopy={handleCopy}
          />
        </div>
        <div className="text-xs md:text-sm">
          <CopyLinkButton
            team="guest"
            copied={copied}
            teamName="관전자 전용 링크"
            onCopy={handleCopy}
            className="w-full"
            badge={SPECTATOR_UPDATE_NOTICE ? "NEW" : undefined}
          />
          {SPECTATOR_UPDATE_NOTICE && (
            <p className="mt-1.5 text-center text-xs text-amber-300/90">
              관전 화면이 중계 스타일로 바뀌었어요.
            </p>
          )}
        </div>

        <DialogDescription className="text-gray-400 mt-2 text-sm">
          밴픽을 진행할 팀별 전용 URL입니다.
          <br />
          상대팀에게 <span className="underline">
            위의 주의사항과 함께
          </span>{" "}
          URL을 공유해주세요.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
};

export default BanPickNoticeModal;
