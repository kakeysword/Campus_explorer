import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
import Dataset from "./Dataset";
import fs from "fs-extra";
import { readdir } from "node:fs";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private listOfDatasetIDs: Set<string> = new Set(); // keep track of ALL datasets that get added

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		let dataset: Array<JSON> = [];
		let datasetObject: Dataset;
		// import fs library
		const fs = require("fs-extra");

		// import jszip library
		const JSZip = require("jszip");
		const zip = new JSZip();

		// get ids of all current datasets in the data directory
		const path = "./data";
		try {
			const files = await fs.readdir(path);
			for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
		} catch {
			throw new InsightError("Error with retrieving dataset files");
		}

		// check for id containing underscore, all spaces, duplicates, and empty strings
		if (id.includes("_") || id.trim().length === 0 || this.listOfDatasetIDs.has(id) || id === "") {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
		if (kind !== InsightDatasetKind.Sections && kind !== InsightDatasetKind.Rooms) {
			throw new InsightError("kind is not one of type InsightDatasetKind!");
		}

		let data;
		try {
			data = await zip.loadAsync(content, { base64: true });
		} catch (err) {
			throw new InsightError("Unzip was unsuccessful!");
		}

		// Iterate over files
		for (const fileName in data.files) {
			const file = data.files[fileName];

			if (file.dir) continue;

			const rootFolder = file.name.split("/", 1)[0];
			if (rootFolder !== "courses") {
				throw new InsightError("Root folder is not courses!");
			}

			try {
				const text = await file.async("text");
				const json = JSON.parse(text);
				if (this.isValidSection(json)) {
					dataset.push(json.result);
				}
			} catch (err) {
				throw new InsightError("Issue with parsing");
			}
		}

		if (dataset.length === 0) {
			throw new InsightError("No valid sections!");
		}

		this.listOfDatasetIDs.add(id); // only add on success
		datasetObject = new Dataset(id, dataset, kind);

		// write information about dataset to JSON
		async function writeToDisk() {
			try {
				zip.folder("data"); // create a data folder in the main project directory if it does not exist yet
				await fs.writeJson("./testDir/" + id + ".json", datasetObject.dsGetter());
			} catch {
				throw new InsightError("Issue with writing to disk");
			}
		}

		await writeToDisk();
		return [...this.listOfDatasetIDs];
	}

	// helper to check whether a course section contains the necessary keys
	// and filters out superfluous keys
	private isValidSection(course: any): boolean {
		let valid = false;
		const keys = ["Title", "id", "Professor", "Audit", "Withdrew", "Year", "Course", "Pass", "Fail", "Avg", "Subject"];

		const resultValue: any = course.result;
		for (let i of resultValue) {
			let courseSectionKeys: string[] = Object.keys(i);
			for (let k of courseSectionKeys) {
				if (!keys.includes(k)) {
					delete i[k]; // delete key:value in section data if not relevant
				}
			}
			valid = keys.every((k) => courseSectionKeys.includes(k));
		}
		return valid;
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!

		if (!(typeof query === "object")) {
			throw new InsightError("Query not object");
		}

		if (query === null) {
			throw new InsightError("Missing query");
		}

		//Validate query
		await this.validateQuery(query);

		//Read dataset from file
		const dataset = JSON.parse("{}");

		//Do the query
		let results = this.doQuery(query, dataset);

		//Sort results
		results = this.sortResult("put order here", results);
		return results;
	}

	// Helper that throws Insight Error if query is invalid
	private async validateQuery(query: object): Promise<void> {
		// TODO: Validate query (keys (name_key), input type, where and options (and columns))
		let id;

		// OPTIONS validation
		if (!("OPTIONS" in query)) {
			throw new InsightError("Query missing OPTIONS");
		}
		if (typeof query.OPTIONS === "object") {
			if (query.OPTIONS === null) {
				throw new InsightError("Missing OPTIONS input");
			}
			if (!("COLUMNS" in query.OPTIONS)) {
				throw new InsightError("Missing COLUMNS key");
			}
			if (!(Array.isArray(query.OPTIONS.COLUMNS) && query.OPTIONS.COLUMNS.every((item) => typeof item === "string"))) {
				throw new InsightError("OPTIONS missing COLUMNS");
			}

			if (query.OPTIONS.COLUMNS.length <= 0) {
				throw new InsightError("COLUMNS empty array");
			}

			//get supposed id from options columns
			id = query.OPTIONS.COLUMNS[0].split("_", 1)[0];

			//check if supposed id is correct
			const path = "./data";
			try {
				const files = await fs.readdir(path);
				for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
			} catch {
				throw new InsightError("Error with retrieving dataset files");
			}
			if (this.listOfDatasetIDs.has(id)) {
				throw new InsightError("id not in dataset list");
			}

			for (let i = 0; i < query.OPTIONS.COLUMNS.length; i++) {
				if (!this.checkKey(query.OPTIONS.COLUMNS[i], id)) {
					throw new InsightError("COLUMNS must include valid keys");
				}
			}

			if ("ORDER" in query.OPTIONS) {
				if (typeof query.OPTIONS.ORDER === "string") {
					if (!query.OPTIONS.COLUMNS.includes(query.OPTIONS.ORDER)) {
						throw new InsightError("ORDER key must be in COLUMNS");
					}
				}
				throw new InsightError("Missing ORDER key");
			}
		} else {
			throw new InsightError("OPTIONS not object");
		}

		// WHERE INITIAL validation
		if (!("WHERE" in query)) {
			throw new InsightError("Query missing WHERE");
		}
		if (query.WHERE === null) {
			throw new InsightError("Missing WHERE input");
		}
		if (this.checkWHEREInputs(query, id)) {
			throw new InsightError("Invalid query");
		}
	}

	//private recursive helper to check all WHERE keys and inputs
	private checkWHEREInputs(query: object, id: string): Boolean {
		const logic = ["IS", "NOT", "AND", "OR", "LT", "GT", "EQ"];
		//AND and OR must have an array of at least one object
		//GT, LT, EQ can only get used on number fields
		//IS takes in one object with one string field
		//NOT has one filter in it
		//Always have one big wrapper and goes in
		// AND, OR, NOT are wrappers
		// GT, lT, EQ end the path
		return false;
	}

	//private helper to check key validity, returns false if invalid and true if valid
	private checkKey(key: string, id: string): Boolean {
		const keys = ["uuid", "id", "title", "instructor", "dept", "year", "avg", "pass", "fail", "audit"];
		if (id.length > key.length) {
			return false;
		}
		const arr = key.split("_");
		if (arr.length != 2) {
			return false;
		}
		return id === arr[0] && key === arr[1];
	}

	//private helper to check for correct input type
	private checkInput(key: string, input: any): Boolean {
		const keys = ["uuid", "id", "title", "instructor", "dept", "year", "avg", "pass", "fail", "audit"];
		for (let i = 0; i < keys.length; i++) {
			if (key.includes(keys[i])) {
				if (i < 5) {
					return typeof input === "string";
				} else {
					return typeof input === "number";
				}
			}
		}
		return false;
	}

	// @param input must include "*"
	private checkWildcard(input: string): Boolean {
		return input[0] === "*" || input[input.length - 1] === "*";
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(query: object, dataset: object): InsightResult[] {
		//TODO: Do query (IS, NOT, AND, OR, GT, lT, EQ, Wildcard) (maybe make recursive?)
		if (query === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		if (dataset === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		return [{ default: "default" }];
	}

	// Helper that returns InsightResult[] in the order specified by order
	private sortResult(order: string, results: InsightResult[]): InsightResult[] {
		//TODO: result sorted according to order
		if (order === "etc") {
			//Skeleton to get rid of linting errors
		}
		return results;
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
