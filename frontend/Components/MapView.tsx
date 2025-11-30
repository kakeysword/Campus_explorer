import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import {DivIcon, Icon, point} from "leaflet";
import './MapView.css'
import 'leaflet/dist/leaflet.css';
import MarkerClusterGroup from "react-leaflet-cluster";
import { useEffect, useState, memo, useMemo } from "react";
import type { InsightResult } from "../../src/controller/IInsightFacade.ts";
import {server} from "../MainPage.tsx";
import markerIcon from '../assets/marker256x256.png'

const MapView = memo(function MapView({ onParagraphClick }: { onParagraphClick: (id: string) => void }) {
    const [buildings, setBuildings] = useState<InsightResult[]>([]);
    const [roomsByBuilding, setRoomsByBuilding] = useState<Record<string, InsightResult[]>>({});

    useEffect(() => {
        async function fetchBuildings() {
            try {
                const res = await fetch(`${server}buildings`);
                const data: { list: InsightResult[] } = await res.json();
                setBuildings(data.list);
            } catch (err) {
                console.error("Error fetching buildings: ", err);
            }
        }

        (async () => { await fetchBuildings(); })();
    }, []);

    useEffect(() => {
        if (buildings.length === 0) return;

        async function fetchAllBuildingRooms() {
            try {
                const entries = await Promise.all(
                    buildings.map(async (b) => {
                        const shortname = String(b.rooms_shortname);
                        const res = await fetch(
                            `${server}buildings/rooms/${shortname}`
                        );
                        const data: { list: InsightResult[] } = await res.json();
                        return [shortname, data.list] as const;
                    })
                );

                setRoomsByBuilding(Object.fromEntries(entries));
            } catch (err) {
                console.error("Error fetching rooms for building room info: ", err);
            }
        }

        (async () => { await fetchAllBuildingRooms(); })();
    }, [buildings]);

    const finalBuildings = useMemo(() => {
        return buildings.map((building) => {
            const newBuilding: any = {};
            const keys = Object.keys(building);
            for (const key of keys) {
                newBuilding[key] = building[key];
            }
            newBuilding["rooms"] = roomsByBuilding[building.rooms_shortname] ?? [];
            return newBuilding;
        });
    }, [buildings, roomsByBuilding]);

    const customIcon = new Icon({iconUrl: markerIcon, iconSize:[32, 32]});
    const markers = useMemo(() => {
        return finalBuildings.map(marker => (
            <Marker position={[marker.rooms_lat as number, marker.rooms_lon as number]} key={marker.rooms_shortname} icon={customIcon}>
                <Popup>
                    <div className="popUpContainerTitle">
                        <p>{"" + marker.rooms_fullname + " (" + marker.rooms_shortname + ")"}</p>
                        <p className="addressText">{marker.rooms_address}</p>
                    </div>
                    <div className="popUpContainerRooms">
                        {marker.rooms.map((info: { rooms_number: string, rooms_name: string }) =>
                            (<p className="roomLink" key={info.rooms_name}
                                onClick={() => onParagraphClick(info.rooms_name)}>Room {info.rooms_number}</p>))}
                    </div>
                </Popup>
            </Marker>
        ));
    }, [finalBuildings, onParagraphClick]);

    const createCustomClustorIcon = (cluster:any)=>{
        return new DivIcon({
            html: `<div>${cluster.getChildCount()}</div>`,
            className: "custom-marker-cluster",
            iconSize: point(33, 33, true)
        });
    }

    return (
        <>
            <div className='Map'>
                <MapContainer center={[49.2645, -123.25]} zoom={16}>
                    <TileLayer
                        attribution='<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MarkerClusterGroup chunkedLoading iconCreateFunction={createCustomClustorIcon}>
                        {markers}
                    </MarkerClusterGroup>
                </MapContainer>
            </div>
        </>
    )
});

export default MapView;