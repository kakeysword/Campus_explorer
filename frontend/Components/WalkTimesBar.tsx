import {useState} from "react";
import './WalkTimesBar.css';
import type {InsightResult} from "../../../project_team199/src/controller/IInsightFacade.ts";

type WalkingTime = {
    from: string;
    to: string;
    time: number;
    distance: number;
};

export default function WalkTimesBar({
    calculateWalkingTimes,
    rooms,
    openPopup
}: {
    calculateWalkingTimes: () => Promise<WalkingTime[] | undefined>;
    rooms: InsightResult[] | null;
    openPopup: (message: string) => void;
}) {
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [walkingTimes, setWalkingTimes] = useState<WalkingTime[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const handleButtonClick = async () => {
        if (isPanelOpen) {
            if (!rooms) openPopup("Select at least 2 rooms");
            setIsPanelOpen(false);
        } else {
            if (rooms && rooms.length >= 2) {
                setIsPanelOpen(true);
                setIsLoading(true);
                try {
                    const times = await calculateWalkingTimes();
                    if (times) {
                        setWalkingTimes(times);
                    }
                } catch (error) {
                    console.error("Error fetching walking times:", error);
                } finally {
                    setIsLoading(false);
                }
            } else {
                openPopup("Select at least 2 rooms");
            }
        }
    };

    return (<>
            <div className="WalkTimesBar">
                {isPanelOpen && (
                    <div className="walkTimesPanel">
                        <div className="walkTimesPanelHeader">
                            <h3>Walking Times</h3>
                            {!rooms || rooms && rooms.length < 2 && (
                                <p className="warningText">Select at least 2 rooms</p>
                            )}
                        </div>
                        {isLoading ? (
                            <div className="loadingText">Calculating...</div>
                        ) : walkingTimes.length > 0 ? (
                            <div className="walkTimesList">
                                {walkingTimes.map((item, index) => (
                                    <div key={index} className="walkTimeItem">
                                        <div className="walkTimeRoute">
                                            <span className="roomName">{item.from}</span>
                                            <span className="arrow">→</span>
                                            <span className="roomName">{item.to}</span>
                                        </div>
                                        <div className="walkTimeDetails">
                                            <span>{item.time} min</span>
                                            <span className="distance">({item.distance} meters)</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : rooms && rooms.length >= 2 ? (
                            <div className="noDataText">No walking times available</div>
                        ) : null}
                    </div>
                )}
                <button className="travelTimeButton" onClick={handleButtonClick}>
                    Get Walking Times
                </button>
            </div>
        </>
    );
}