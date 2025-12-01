import express from "express";
import cors from "cors";
import fs from "fs-extra";

import InsightFacade from "../controller/InsightFacade";
import { InsightDatasetKind, type InsightResult, type IInsightFacade } from "../controller/IInsightFacade";

async function createApp(facade: IInsightFacade) {
	const app = express();

	app.use(cors());
	app.use(express.json());

	app.get("/v1/buildings", async (_req: express.Request, res: express.Response) => {
		try {
			const buildings = await facade.performQuery({
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["rooms_fullname", "rooms_shortname", "rooms_address", "rooms_lat", "rooms_lon"],
					ORDER: "rooms_shortname",
				},
				TRANSFORMATIONS: {
					GROUP: ["rooms_fullname", "rooms_shortname", "rooms_address", "rooms_lat", "rooms_lon"],
					APPLY: [],
				},
			});
			return res.json({ list: buildings });
		} catch (err) {
			console.error("couldnt get buildings: ", err);
			return res.status(500).json({ error: "Could not get buildings", details: String(err) });
		}
	});

	app.get("/v1/buildings/rooms/:buildingShortName", async (req: express.Request, res: express.Response) => {
		const buildingId = req.params.buildingShortName;
		try {
			const building = await facade.performQuery({
				WHERE: {
					IS: {
						rooms_shortname: "" + buildingId,
					},
				},
				OPTIONS: {
					COLUMNS: [
						"rooms_fullname",
						"rooms_shortname",
						"rooms_number",
						"rooms_name",
						"rooms_address",
						"rooms_lat",
						"rooms_lon",
						"rooms_seats",
						"rooms_type",
						"rooms_furniture",
						"rooms_href",
					],
					ORDER: "rooms_number",
				},
			});
			return res.json({ list: building });
		} catch (err) {
			console.error("couldnt get the info of " + buildingId + ": ", err);
			return res.status(500).json({ error: `Could not get rooms for ${buildingId}`, details: String(err) });
		}
	});

	app.get("/v1/rooms/:roomName", async (req: express.Request, res: express.Response) => {
		const roomId = req.params.roomName;
		try {
			const building = await facade.performQuery({
				WHERE: {
					IS: {
						rooms_name: "" + roomId,
					},
				},
				OPTIONS: {
					COLUMNS: [
						"rooms_fullname",
						"rooms_shortname",
						"rooms_number",
						"rooms_name",
						"rooms_address",
						"rooms_lat",
						"rooms_lon",
						"rooms_seats",
						"rooms_type",
						"rooms_furniture",
						"rooms_href",
					],
					ORDER: "rooms_shortname",
				},
			});
			return res.json({ list: building });
		} catch (err) {
			console.error("couldnt get the info of " + roomId + ": ", err);
			return res.status(500).json({ error: `Could not get room ${roomId}`, details: String(err) });
		}
	});

	app.get("/v1/all/rooms", async (_req: express.Request, res: express.Response) => {
		try {
			const building = await facade.performQuery({
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["rooms_shortname", "rooms_number"],
					ORDER: {
						dir: "UP",
						keys: ["rooms_shortname", "rooms_number"],
					},
				},
			});
			return res.json({ list: building });
		} catch (err) {
			console.error("couldnt get all rooms info:  ", err);
			return res.status(500).json({ error: "Could not get all rooms", details: String(err) });
		}
	});

	// Endpoint to get estimated walking times for rooms
	app.post("/v1/walking-times", async (req: express.Request, res: express.Response) => {
		try {
			const { roomNames } = req.body;
			if (!roomNames || !Array.isArray(roomNames) || roomNames.length < 2) {
				return res.status(400).json({ error: "At least 2 roomNames required" });
			}
			const roomDataPromises = roomNames.map(async (roomName: string) => {
				const result = await facade.performQuery({
					WHERE: {
						IS: {
							rooms_name: roomName,
						},
					},
					OPTIONS: {
						COLUMNS: ["rooms_name", "rooms_lat", "rooms_lon"],
					},
				});
				return result[0];
			});
			const rooms = await Promise.all(roomDataPromises);

			const times = calcWalkTime(rooms);

			return res.json({ times });
		} catch (error) {
			console.error("could not retrieve estimated walking times ", error);
			return res.status(500).json({ error: "Could not calculate walking times", details: String(error) });
		}
	});

	// Calculates and returns the estimated walking time between rooms in meters
	function calcWalkTime(rooms: InsightResult[]): Array<{ from: string; to: string; time: number; distance: number }> {
		const walkingTimes: Array<{
			from: string;
			to: string;
			time: number;
			distance: number;
		}> = [];
		for (let i = 0; i < rooms.length; i++) {
			for (let j = i + 1; j < rooms.length; j++) {
				const room1 = rooms[i];
				const room2 = rooms[j];

				if (room1 && room2 && room1.rooms_lat && room1.rooms_lon && room2.rooms_lat && room2.rooms_lon) {
					const distance = calculateDistance(
						room1.rooms_lat as number,
						room1.rooms_lon as number,
						room2.rooms_lat as number,
						room2.rooms_lon as number
					);
					let time_min;
					if (distance === 0) {
						time_min = 1; // assume it takes one minute to walk between rooms in the same building
					} else {
						time_min = distance / 1.4 / 60; // Average walking speed ~1.4 m/s
					}
					walkingTimes.push({
						from: room1.rooms_name as string,
						to: room2.rooms_name as string,
						time: Math.round(time_min),
						distance: Math.round(distance),
					});
				}
			}
		}
		return walkingTimes;
	}

	// Calculates and returns the distance between two rooms in meters
	function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
		const radius = 6371000;
		const rad_lat1 = (lat1 * Math.PI) / 180;
		const rad_lat2 = (lat2 * Math.PI) / 180;
		const lat_diff = ((lat2 - lat1) * Math.PI) / 180;
		const lon_diff = ((lon2 - lon1) * Math.PI) / 180;

		const a =
			Math.sin(lat_diff / 2) * Math.sin(lat_diff / 2) +
			Math.cos(rad_lat1) * Math.cos(rad_lat2) * Math.sin(lon_diff / 2) * Math.sin(lon_diff / 2);
		const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

		return radius * dist;
	}

	return app;
}

async function main() {
	const buffer = await fs.readFile("src/dataset/campus.zip");
	const rooms = buffer.toString("base64");
	const facade: IInsightFacade = new InsightFacade();
	const kind: InsightDatasetKind = InsightDatasetKind.Rooms;
	try {
		await facade.addDataset("rooms", rooms, kind);
	} catch (e) {
		// console.error(e);
	}
	const app = await createApp(facade);
	const PORT = 3001;
	app.listen(PORT, () => {
		console.log(`Server running on http://localhost:${PORT}`);
	});
}

main().catch((err) => {
	console.error("Failed to start server:", err);
});
export { createApp };
