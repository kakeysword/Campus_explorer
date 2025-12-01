import * as fs from "fs-extra";
import { createApp } from "../../src/rest/Server";
import InsightFacade from "../../src/controller/InsightFacade";
import { InsightDatasetKind } from "../../src/controller/IInsightFacade";

import request from "supertest";
import express from "express";
const DATASET_PATH = "src/dataset/campus.zip";
describe("API tests,", () => {
	let facade: InsightFacade;
	let app: express.Application;

	before(async () => {
		facade = new InsightFacade();
		try {
			const buffer = await fs.readFile(DATASET_PATH);
			const rooms = buffer.toString("base64");
			await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);
		} catch (e) {
			console.log("Dataset loading failed:", e);
		}

		app = await createApp(facade);
	});
	// Test retrieval of all buildings for User Story 1
	describe("GET /v1/buildings", function () {
		it("should return a list of buildings and match expected building values", function (done) {
			request(app)
				.get("/v1/buildings")
				.expect(200)
				.end((err, res) => {
					if (err) return done(err);
					if (!res.body.list || !Array.isArray(res.body.list)) {
						return done(new Error("Response does not contain a list of buildings"));
					}
					const expectedBuildings = [
						{
							rooms_fullname: "Allard Hall (LAW)",
							rooms_shortname: "ALRD",
							rooms_address: "1822 East Mall",
							rooms_lat: 49.2699,
							rooms_lon: -123.25318,
						},
						{
							rooms_fullname: "Anthropology and Sociology",
							rooms_shortname: "ANSO",
							rooms_address: "6303 North West Marine Drive",
							rooms_lat: 49.26958,
							rooms_lon: -123.25741,
						},
						{
							rooms_fullname: "Aquatic Ecosystems Research Laboratory",
							rooms_shortname: "AERL",
							rooms_address: "2202 Main Mall",
							rooms_lat: 49.26372,
							rooms_lon: -123.25099,
						},
						{
							rooms_fullname: "Auditorium Annex",
							rooms_shortname: "AUDX",
							rooms_address: "1924 West Mall",
							rooms_lat: 49.2666,
							rooms_lon: -123.25655,
						},
						{
							rooms_fullname: "Biological Sciences",
							rooms_shortname: "BIOL",
							rooms_address: "6270 University Boulevard",
							rooms_lat: 49.26479,
							rooms_lon: -123.25249,
						},
						{
							rooms_fullname: "Henry Angus",
							rooms_shortname: "ANGU",
							rooms_address: "2053 Main Mall",
							rooms_lat: 49.26486,
							rooms_lon: -123.25364,
						},
					];
					const returnedBuildings: any[] = res.body.list;
					for (const expected of expectedBuildings) {
						const found = returnedBuildings.some(
							(b: any) =>
								b.rooms_fullname === expected.rooms_fullname &&
								b.rooms_shortname === expected.rooms_shortname &&
								b.rooms_address === expected.rooms_address &&
								b.rooms_lat === expected.rooms_lat &&
								b.rooms_lon === expected.rooms_lon
						);
						if (!found) {
							return done(
								new Error(`Expected building not found: ${expected.rooms_fullname} (${expected.rooms_shortname})`)
							);
						}
					}
					done();
				});
		});
	});

	// Test retrieval of all rooms for a selected building for User Story 2
	describe("GET /v1/buildings/rooms/:buildingShortName", function () {
		it("should return a list of rooms for a valid building shortname", function (done) {
			const validBuildingShortName = "ANGU";
			request(app)
				.get(`/v1/buildings/rooms/${validBuildingShortName}`)
				.expect(200)
				.end((err, res) => {
					if (err) return done(err);
					if (!res.body.list || !Array.isArray(res.body.list)) {
						return done(new Error("Response does not contain a list of rooms"));
					}
					const room = res.body.list[0];
					if (!room || !room.rooms_shortname || room.rooms_shortname !== validBuildingShortName) {
						return done(new Error("Room details missing or incorrect"));
					}
					done();
				});
		});
		it("should return a list of rooms for a valid building shortname and match expected room values", function (done) {
			const validBuildingShortName = "ANGU";
			const expectedFirstRoom = {
				rooms_fullname: "Henry Angus",
				rooms_shortname: "ANGU",
				rooms_number: "037",
				rooms_name: "ANGU_037",
				rooms_address: "2053 Main Mall",
				rooms_lat: 49.26486,
				rooms_lon: -123.25364,
				rooms_seats: 54,
				rooms_type: "Case Style",
				rooms_furniture: "Classroom-Fixed Tables/Movable Chairs",
				rooms_href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ANGU-037",
			};
			request(app)
				.get(`/v1/buildings/rooms/${validBuildingShortName}`)
				.expect(200)
				.end((err, res) => {
					if (err) return done(err);
					if (!res.body.list || !Array.isArray(res.body.list)) {
						return done(new Error("Response does not contain a list of rooms"));
					}
					const room = res.body.list[0];
					if (
						room.rooms_fullname !== expectedFirstRoom.rooms_fullname ||
						room.rooms_shortname !== expectedFirstRoom.rooms_shortname ||
						room.rooms_number !== expectedFirstRoom.rooms_number ||
						room.rooms_name !== expectedFirstRoom.rooms_name ||
						room.rooms_address !== expectedFirstRoom.rooms_address ||
						room.rooms_lat !== expectedFirstRoom.rooms_lat ||
						room.rooms_lon !== expectedFirstRoom.rooms_lon ||
						room.rooms_seats !== expectedFirstRoom.rooms_seats ||
						room.rooms_type !== expectedFirstRoom.rooms_type ||
						room.rooms_furniture !== expectedFirstRoom.rooms_furniture ||
						room.rooms_href !== expectedFirstRoom.rooms_href
					) {
						return done(new Error("Room details do not match expected values"));
					}
					done();
				});
		});
	});

	// Test retrieval of a specific room for User Story 3
	describe("GET /v1/rooms/:roomName", function () {
		it("should return room details for a valid room name", function (done) {
			const validRoomName = "ANGU_037";
			request(app)
				.get(`/v1/rooms/${validRoomName}`)
				.expect(200)
				.end((err, res) => {
					if (err) return done(err);
					if (!res.body.list || !Array.isArray(res.body.list)) {
						return done(new Error("Response does not contain a list of rooms"));
					}
					const room = res.body.list[0];
					if (!room || !room.rooms_name || room.rooms_name !== validRoomName) {
						return done(new Error("Room details missing or incorrect"));
					}
					done();
				});
		});
	});

	// Test calculation of walking times for two or more rooms for User Story 4
	describe("POST /v1/walking-times", function () {
		it("should return walking times for valid room names", function (done) {
			// Replace with valid room names from your dataset
			const validRoomNames = ["ANGU_037", "FNH_320"];
			request(app)
				.post("/v1/walking-times")
				.send({ roomNames: validRoomNames })
				.expect(200)
				.end((err, res) => {
					if (err) return done(err);
					// Check that the response contains the expected structure
					if (!res.body.times || !Array.isArray(res.body.times)) {
						return done(new Error("Response does not contain walking times array"));
					}
					// Optionally check for specific fields in the first result
					const walk = res.body.times[0];
					if (!walk || !walk.from || !walk.to || typeof walk.time !== "number" || typeof walk.distance !== "number") {
						return done(new Error("Walking time result missing or incorrect"));
					}
					done();
				});
		});
		it("should return 400 if less than 2 room names are provided", function (done) {
			request(app)
				.post("/v1/walking-times")
				.send({ roomNames: ["ANGU_037"] })
				.expect(400)
				.end((err, res) => {
					if (err) return done(err);
					if (!res.body.error) {
						return done(new Error("Expected error message for insufficient room names"));
					}
					done();
				});
		});
	});
});
