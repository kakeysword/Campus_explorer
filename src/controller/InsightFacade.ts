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
	private listOfDatasetIDs = new Set<string>(); // keep track of ALL datasets that get added
	private mFields = ["year", "avg", "pass", "fail", "audit"];
	private sFields = ["uuid", "id", "title", "instructor", "dept"];

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const dataset: Array<JSON> = [];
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
		for (const i of resultValue) {
			const courseSectionKeys: string[] = Object.keys(i);
			for (const k of courseSectionKeys) {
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
		const id = await this.validateQuery(query);

		//check if supposed id is correct
		// const path = "./data";
		// try {
		// 	const files = await fs.readdir(path);
		// 	for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
		// } catch {
		// 	throw new InsightError("Error with retrieving dataset files");
		// }
		// if (this.listOfDatasetIDs.has(id)) {
		// 	throw new InsightError("id not in dataset list");
		// }

		//Read dataset from file
		const dataset = JSON.parse("{}");

		//Do the query
		let results = this.doQuery(query, dataset, id);

		//Sort results
		results = this.sortResult("put order here", results);
		return results;
	}

	// Helper that throws Insight Error if query is invalid
	private async validateQuery(query: object): Promise<string> {
		let id;

		if (Object.keys(query).length !== 2) {
			throw new InsightError("Incorrect number of keys");
		}

		if (!(Object.keys(query)[0] === "WHERE")) {
			throw new InsightError("WHERE key missing or not first");
		}

		if (!(Object.keys(query)[1] === "OPTIONS")) {
			throw new InsightError("OPTIONS key missing or not second");
		}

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
				throw new InsightError("COLUMNS missing string array");
			}

			if (query.OPTIONS.COLUMNS.length <= 0) {
				throw new InsightError("COLUMNS empty array");
			}

			//get supposed id from options columns
			id = query.OPTIONS.COLUMNS[0].split("_", 1)[0];

			for (const columnsKey of query.OPTIONS.COLUMNS) {
				this.checkKey(columnsKey, id);
			}

			if ("ORDER" in query.OPTIONS) {
				if (typeof query.OPTIONS.ORDER === "string") {
					if (!query.OPTIONS.COLUMNS.includes(query.OPTIONS.ORDER)) {
						throw new InsightError("ORDER key must be in COLUMNS");
					}
				} else {
					throw new InsightError("Missing ORDER key");
				}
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
		if (!(typeof query.WHERE === "object")) {
			throw new InsightError("WHERE not object");
		}
		this.checkWHEREInputs(query.WHERE, id);

		return id;
	}

	// Private recursive helper to check all WHERE keys and inputs
	// and throws InsightError at the first invalid aspect
	private checkWHEREInputs(query: object, id: string): void {
		this.isSingleKey(query);
		if ("IS" in query) {
			if (!(typeof query.IS === "object") || query.IS === null) {
				throw new InsightError("IS input not object");
			}
			this.isSingleKey(query.IS);
			const key = Object.keys(query.IS)[0];
			this.checkKey(key, id);
			this.checkInput(key, (query.IS as any)[key]);
			if (typeof (query.IS as any)[key] === "string" && (query.IS as any)[key].includes("*")) {
				this.checkWildcard((query.IS as any)[key]);
			}
			if (!this.keyInList(key, this.sFields)) {
				throw new InsightError("IS must take a string field");
			}
			//return
		} else if ("EQ" in query) {
			if (!(typeof query.EQ === "object") || query.EQ === null) {
				throw new InsightError("EQ input not object");
			}
			this.isSingleKey(query.EQ);
			const key = Object.keys(query.EQ)[0];
			this.checkKey(key, id);
			this.checkInput(key, (query.EQ as any)[key]);
			if (!this.keyInList(key, this.mFields)) {
				throw new InsightError("EQ must take a number field");
			}
			//return
		} else if ("GT" in query) {
			if (!(typeof query.GT === "object") || query.GT === null) {
				throw new InsightError("GT input not object");
			}
			this.isSingleKey(query.GT);
			const key = Object.keys(query.GT)[0];
			this.checkKey(key, id);
			this.checkInput(key, (query.GT as any)[key]);
			if (!this.keyInList(key, this.mFields)) {
				throw new InsightError("GT must take a number field");
			}
			//return
		} else if ("LT" in query) {
			if (!(typeof query.LT === "object") || query.LT === null) {
				throw new InsightError("LT input not object");
			}
			this.isSingleKey(query.LT);
			const key = Object.keys(query.LT)[0];
			this.checkKey(key, id);
			this.checkInput(key, (query.LT as any)[key]);
			if (!this.keyInList(key, this.mFields)) {
				throw new InsightError("LT must take a number field");
			}
			//return
		} else if ("NOT" in query) {
			if (!(typeof query.NOT === "object") || query.NOT === null) {
				throw new InsightError("NOT input not object");
			}
			this.isSingleKey(query.NOT);
			// Calls on rest of the fields
			this.checkWHEREInputs(query.NOT, id);
		} else if ("AND" in query) {
			if (!(Array.isArray(query.AND) && query.AND.every((item) => typeof item === "object"))) {
				throw new InsightError("AND missing object array");
			}
			if (query.AND.length <= 0) {
				throw new InsightError("AND array must have at least one Object");
			}
			for (const andKey of query.AND) {
				// Calls on rest of the fields
				this.checkWHEREInputs(andKey, id);
			}
		} else if ("OR" in query) {
			if (!(Array.isArray(query.OR) && query.OR.every((item) => typeof item === "object"))) {
				throw new InsightError("OR missing object array");
			}
			if (query.OR.length <= 0) {
				throw new InsightError("OR array must have at least one Object");
			}
			for (const orKey of query.OR) {
				// Calls on rest of the fields
				this.checkWHEREInputs(orKey, id);
			}
		} else {
			throw new InsightError("Invalid Key");
		}
	}

	// Private helper that returns true if the non id part of the key is in a list and false if not
	// @param key is in the format id_key
	// Assumes checkKey is always ran before
	private keyInList(key: string, list: string[]): Boolean {
		const keyEnd = key.split("_", 2)[1];
		return list.includes(keyEnd);
	}

	// Private helper to check if an object has only one key and throws an InsightError if not
	private isSingleKey(query: object): void {
		const key = Object.keys(query);
		if (key.length !== 1) {
			throw new InsightError("Too many keys at once");
		}
	}
	// Private helper to check key validity and throws an InsightError if invalid
	private checkKey(key: string, id: string): void {
		const keys = ["uuid", "id", "title", "instructor", "dept", "year", "avg", "pass", "fail", "audit"];
		const arr = key.split("_");
		const invalid = id.length > key.length || arr.length !== 2 || !(id === arr[0] && keys.includes(arr[1]));
		if (invalid) {
			throw new InsightError("Invalid key");
		}
	}

	// Private helper to check for valid input type and throws an InsightError if invalid
	// Assumes is always ran after checkKey
	private checkInput(key: string, input: any): void {
		if (this.keyInList(key, this.mFields)) {
			if (!(typeof input === "number")) {
				throw new InsightError("Invalid key type (expects number)");
			}
		}
		if (this.keyInList(key, this.sFields)) {
			if (!(typeof input === "string")) {
				throw new InsightError("Invalid key type (expects string)");
			}
		}
	}

	// Private Helper that checks if the wildcard in input is a valid format
	// and throws an InsightError if invalid
	// @param input must include "*"
	private checkWildcard(input: string): void {
		if (!(input[0] === "*" || input[input.length - 1] === "*")) {
			throw new InsightError("Invalid wildcard");
		}
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(query: object, dataset: object, id: string): InsightResult[] {
		//TODO: Do query (IS, NOT, AND, OR, GT, lT, EQ, Wildcard) (maybe make recursive?)

		if (query === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		if (dataset === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		return [{ default: "default" }];
	}

	private fitFilter(query: object, entry: object, id: string): Boolean {
		// IS, EQ, GT, LT are base case, return if filter fits
		// AND returns && of all filters directly inside
		// OR returns || of all filters directly inside
		// NOT returns negation of whatevers inside
		if ("IS" in query && typeof query.IS === "object" && query.IS !== null) {
			const key = Object.keys(query.IS)[0];
		}

		if ("EQ" in query) {
			return false;
		}

		if ("GT" in query) {
			return false;
		}

		if ("LT" in query) {
			return false;
		}

		if ("NOT" in query) {
			return false;
		}

		if ("AND" in query) {
			return false;
		}

		if ("OR" in query) {
			return false;
		}

		//should never reach this case
		return false;
	}

	private fitMField(query: object, entry: object): Boolean {
		return false;
	}

	private fitSField(query: object, entry: object): Boolean {
		return false;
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
