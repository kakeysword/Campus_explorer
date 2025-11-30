import 'leaflet/dist/leaflet.css';
import InfoBar from "./Components/InfoBar.tsx";
import MapView from "./Components/MapView.tsx";
import WalkTimesBar from "./Components/WalkTimesBar.tsx";
import './MainPage.css'
import { useState, useCallback } from "react";
import type { InsightResult } from "../src/controller/IInsightFacade.ts";

export const server = "http://localhost:3001/";
export default function MainPage() {
    const [roomSelected, setRooms] = useState<InsightResult[] | null>(null);
    const [popup, setPopup] = useState<string | null>(null);


    const openPopup = useCallback((message: string): void => {
        setPopup(message);
        setTimeout(() => setPopup(null), 3000);
    }, []);


    const handleParagraphClick = useCallback(async (id: string): Promise<void> => {
        try {
            const res = await fetch(`${server}rooms/${id}`);
            const data: { list: InsightResult[] } = await res.json();
            const newRoom = { ...data.list[0] };

            setRooms(prev => {
                if (!prev) {
                    openPopup("Room " + newRoom.rooms_shortname + " " + newRoom.rooms_number + " selected!");
                    return [newRoom];
                }

                if (prev.length >= 5) {
                    openPopup("MAX OF 5 ROOMS CAN BE SELECTED AT ONCE");
                    console.log("Max 5 rooms can be selected");
                    return prev;
                }

                if (prev.some(room => room.rooms_name === newRoom.rooms_name)) {
                    openPopup("Room " + newRoom.rooms_shortname + " " + newRoom.rooms_number + " is already selected");
                    console.log("Room already selected");
                    return prev;
                }

                const updated = [...prev, newRoom];
                console.log("New rooms list:", updated);
                openPopup("Room " + newRoom.rooms_shortname + " " + newRoom.rooms_number + " selected!");
                return updated;
            });

        } catch (err) {
            console.error("Error fetching rooms:", err);
        }
    }, [openPopup]);

    function removeRoom(roomName: string) {
        const newRooms = [];
        if (roomSelected !== null) {
            for (const room of roomSelected) {
                if (room.rooms_name !== roomName) {
                    newRooms.push(room);
                }
            }
        }
        setRooms(newRooms);
        openPopup("Room " + roomName.split("_")[0] + " " + roomName.split("_")[1] + " removed!");
    }

    const calculateWalkingTimes = useCallback(async () => {
        if (!roomSelected || roomSelected.length < 2) {
            openPopup("Please select at least 2 rooms");
            return;
        }

        try {
            const roomNames = roomSelected.map(room => room.rooms_name as string);

            const res = await fetch(`${server}walking-times`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ roomNames}),
            });

            if (!res.ok) {
                openPopup("Issue with calculating walking times");
                throw new Error("Failed to calculate walking times");
            }

            const data = await res.json();
            
            return data.times;
        } catch (error) {
            console.error("Error when calculating walking times: ", error);
            openPopup("Failed to calculate walking times");
        }
    }, [roomSelected, openPopup]);

    return (
        <>
            {popup && <div className="popUp"><p>{popup}</p></div>}
            <div className='MainPage'>
                <InfoBar rooms={roomSelected} removeRoom={removeRoom} addRoom={handleParagraphClick}></InfoBar>
                <MapView onParagraphClick={handleParagraphClick}></MapView>
                <WalkTimesBar calculateWalkingTimes = {calculateWalkingTimes} rooms = {roomSelected} openPopup={openPopup}/>
            </div>
        </>
    )
}