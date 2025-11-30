import RoomInfo from "./RoomInfo.tsx";
import './InfoBar.css'
import {useEffect, useState} from "react";
import type {InsightResult} from "../../../project_team199/src/controller/IInsightFacade.ts";
import SearchSelect from "./SearchSelect.tsx";

export default function InfoBar({rooms, removeRoom, addRoom}:{rooms:InsightResult[]|null; removeRoom:(id:string) => void; addRoom:(id:string) => void}) {
    const [localRooms, setLocalRooms] = useState<InsightResult[]>([]);
    const [preText, setPreText] = useState<string|null>(null);
    const [removing, setRemoving] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (!rooms||rooms?.length === 0) {
            setPreText("Select a room from the map or search bar to display its room information!");
            setLocalRooms([])
            return;
        }
        setPreText(null);
        setLocalRooms([...rooms]);
        console.log("Added room in info bar:", rooms);
    }, [rooms]);

    function handleRemove(name: string) {
        setRemoving(prev => new Set(prev).add(name));
        setTimeout(() => {
            removeRoom(name);
            setRemoving(prev => {
                const next = new Set(prev);
                next.delete(name);
                return next;
            });
        }, 300);
    }

    return (<>
        <div className="InfoBar">
            <SearchSelect addRoom={addRoom}></SearchSelect>
            {preText && <div className="preText"><p>{preText}</p></div>}
            {[...localRooms].reverse().map(room=>(
                <RoomInfo
                    name={room.rooms_fullname}
                    address={room.rooms_address}
                    seats={room.rooms_seats}
                    type={room.rooms_type}
                    furniture={room.rooms_furniture}
                    roomName={room.rooms_name}
                    key={room.rooms_name}
                    onRemove={() => handleRemove(room.rooms_name as string)}
                    removing={removing.has(room.rooms_name as string)}
                >
                </RoomInfo>
            ))}
        </div>
    </>)
}