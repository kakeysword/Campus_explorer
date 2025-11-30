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
	describe("GET /buildings", function () {
		it("should return a list of buildings", function (done) {
			request(app)
				.get("/buildings")
				.expect(200, done)
				.end((err, res) => {
					if (err) return done(err);
					done();
				});
		});
	});

	// Test retrieval of all rooms for a selected building for User Story 2

	// Test search function of search bar for User Story 3

	// Test calculation of walking times for two or more rooms for User Story 4
});
