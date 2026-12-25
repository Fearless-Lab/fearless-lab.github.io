import { usePreviousPicksByLane } from "@/hooks/banPick/usePreviousPicksByLane";

import MasterBot from "@/assets/Position_Master-Bot.png";
import MasterJungle from "@/assets/Position_Master-Jungle.png";
import MasterMid from "@/assets/Position_Master-Mid.png";
import MasterSupport from "@/assets/Position_Master-Support.png";
import MasterTop from "@/assets/Position_Master-Top.png";

interface ChampionsByLaneProps {
  matchId: string;
  currentSet: number;
  currentStep: number;
  teamName: string;
  oppositeTeam: string;
  version: string;
}

const ChampionsByLane = ({
  matchId,
  currentSet,
  currentStep,
  teamName,
  oppositeTeam,
  version,
}: ChampionsByLaneProps) => {
  const { picksByTeam, isLoading, isError, hasData } = usePreviousPicksByLane({
    matchId,
    currentSet,
    currentStep,
    teamName,
    oppositeTeam,
  });

  const laneData = Array.from({ length: 5 }, (_, i) => ({
    myTeam: picksByTeam[teamName][i],
    enemyTeam: picksByTeam[oppositeTeam][i],
  }));

  const laneIcons = [
    MasterTop,
    MasterJungle,
    MasterMid,
    MasterBot,
    MasterSupport,
  ];

  if (isLoading || isError || !hasData) return null;

  return (
    <div className="mt-4 hidden lg:flex justify-center">
      <div className="inline-grid grid-cols-5 gap-x-8 w-fit text-center">
        {laneIcons.map((icon, laneIndex) => (
          <div key={laneIndex} className="flex flex-col items-center">
            <img
              src={icon}
              alt={`lane-${laneIndex}`}
              className="w-5 mb-2 bg-black/70 rounded"
            />

            <div className="flex">
              {laneData[laneIndex].myTeam.map((champ, idx) => (
                <img
                  key={idx}
                  src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`}
                  alt={champ}
                  className="w-8"
                />
              ))}
            </div>

            <div className="flex">
              {laneData[laneIndex].enemyTeam.map((champ, idx) => (
                <img
                  key={idx}
                  src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`}
                  alt={champ}
                  className="w-8"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChampionsByLane;
