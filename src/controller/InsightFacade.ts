import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	ResultTooLargeError,
} from "./IInsightFacade";
import Dataset from "./Dataset";
import fs from "fs-extra";
import JSZip from "jszip";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private listOfDatasetIDs = new Set<string>(); // keep track of ALL datasets that get added
	private static MFIELDS = ["year", "avg", "pass", "fail", "audit"];
	private static SFIELDS = ["uuid", "id", "title", "instructor", "dept"];
	private static BASE_FIELDS = ["IS", "EQ", "GT", "LT"];
	private static MAX_QUERY_RESULT_SIZE = 5000;

	private static path: string = "./data";
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const dataset: Array<JSON> = [];
		const zip = new JSZip();

		// get ids of all current datasets in the data directory

		if (fs.existsSync(InsightFacade.path)) {
			try {
				const files = await fs.readdir(InsightFacade.path);
				for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
			} catch {
				throw new InsightError("Error with retrieving dataset files");
			}
		} else {
			fs.mkdirSync(InsightFacade.path);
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
			throw new InsightError("Unzip was unsuccessful and threw " + err);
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
				if (this.isValidSection(id, json) && json.result.length > 0) {
					dataset.push(...json.result);
				}
			} catch (err) {
				throw new InsightError("Issue with parsing and threw" + err);
			}
		}

		if (dataset.length === 0) {
			throw new InsightError("No valid sections!");
		}

		this.listOfDatasetIDs.add(id); // only add on success
		const datasetObject = new Dataset(id, dataset, kind);

		// write information about dataset to JSON
		async function writeToDisk(): Promise<void> {
			try {
				zip.folder("testDirectory"); // create a data folder in the main project directory if it does not exist yet
				await fs.writeJson(InsightFacade.path + "/" + id + ".json", datasetObject.dsGetter());
			} catch {
				throw new InsightError("Issue with writing to disk");
			}
		}

		await writeToDisk();
		return [...this.listOfDatasetIDs];
	}

	// helper to check whether a course section contains the necessary keys
	// and filters out superfluous keys, while changing the key names
	// @param course: course to validate
	// @param id: name of the dataset course belongs to
	private isValidSection(id: string, course: any): boolean {
		const labels = new Map([
			["Title", "title"],
			["id", "uuid"],
			["Professor", "instructor"],
			["Audit", "audit"],
			["Year", "year"],
			["Course", "id"],
			["Pass", "pass"],
			["Fail", "fail"],
			["Avg", "avg"],
			["Subject", "dept"],
		]);

		const resultValue: any = course.result;

		const isValid = resultValue.every((section: any) => [...labels.keys()].every((k) => k in section));
		// necessary keys are missing
		if (!isValid) return false;

		// Create course sections with updated keys
		const newSections = resultValue.map((section: any) => {
			const newSection: any = {};

			for (const [oldKey, newKeySuffix] of labels) {
				newSection[newKeySuffix] = section[oldKey];
			}

			return newSection;
		});

		// Replace the original result with transformed data
		course.result = newSections;

		return true;
	}

	// async helper to read JSON files from data directory
	// returns an Array<Dataset> wrapped in a Promise
	private async readDatasets(): Promise<Array<Dataset>> {
		const allDatasets: Array<Dataset> = new Array<Dataset>();
		try {
			const files = await fs.readdir(InsightFacade.path);
			for (const file of files) {
				// read all datasets in data directory
				fs.readFile(InsightFacade.path + "/" + file, function (err, data) {
					const json = JSON.parse(data.toString());
					const dataset = new Dataset(json.id, json.content, json.kind);
					allDatasets.push(dataset);
				});
			}
		} catch {
			throw new InsightError("Error with retrieving dataset files");
		}
		return allDatasets;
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

		//Read datasets from file

		//Check if id is in list if not throw error
		// if (!this.listOfDatasetIDs.has(id)) {
		// 	throw new InsightError(id + " has not been added");
		// }

		//Get dataset
		//TODO: fix temporary dataset
		const dataset = new Dataset(
			id,
			{
				results: [
					{
						year: 2020,
						avg: 70,
						pass: 100,
						fail: 50,
						audit: 2,
						uuid: "uuid1",
						id: "id1",
						title: "title1",
						instructor: "adam",
						dept: "abc",
					},
					{
						year: 2025,
						avg: 55,
						pass: 55,
						fail: 90,
						audit: 30,
						uuid: "uuid2",
						id: "id2",
						title: "title2",
						instructor: "molly",
						dept: "abb",
					},
					{
						year: 2011,
						avg: 10,
						pass: 55,
						fail: 90,
						audit: 30,
						uuid: "uuid2",
						id: "id2",
						title: "title2",
						instructor: "will",
						dept: "cda",
					},
					{
						year: 2012,
						avg: 80,
						pass: 55,
						fail: 90,
						audit: 30,
						uuid: "uuid2",
						id: "id2",
						title: "title2",
						instructor: "zach",
						dept: "atfc",
					},
					{
						year: 1999,
						avg: 75,
						pass: 55,
						fail: 90,
						audit: 30,
						uuid: "uuid2",
						id: "id2",
						title: "title2",
						instructor: "david",
						dept: "abggf",
					},
				],
			},
			InsightDatasetKind.Sections
		);

		//Do the query
		let results = this.doQuery(query, dataset.dsGetter().content);

		//Sort results
		if ("ORDER" in (query as any).OPTIONS) {
			results = this.sortResult((query as any).OPTIONS.ORDER, results);
		}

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
			if (!this.keyInList(key, InsightFacade.SFIELDS)) {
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
			if (!this.keyInList(key, InsightFacade.MFIELDS)) {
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
			if (!this.keyInList(key, InsightFacade.MFIELDS)) {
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
			if (!this.keyInList(key, InsightFacade.MFIELDS)) {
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
		const arr = key.split("_");
		const invalid =
			id.length > key.length ||
			arr.length !== 2 ||
			!(id === arr[0] && (InsightFacade.MFIELDS.includes(arr[1]) || InsightFacade.SFIELDS.includes(arr[1])));
		if (invalid) {
			throw new InsightError("Invalid key");
		}
	}

	// Private helper to check for valid input type and throws an InsightError if invalid
	// Assumes is always ran after checkKey
	private checkInput(key: string, input: any): void {
		if (this.keyInList(key, InsightFacade.MFIELDS)) {
			if (!(typeof input === "number")) {
				throw new InsightError("Invalid key type (expects number)");
			}
		}
		if (this.keyInList(key, InsightFacade.SFIELDS)) {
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
	private doQuery(query: any, dataset: object): InsightResult[] {
		const results: Array<InsightResult> = [];
		//TODO: check with carol on how its stored
		if ("results" in dataset) {
			if (Array.isArray(dataset.results) && dataset.results.every((item) => typeof item === "object")) {
				for (const entry of dataset.results) {
					if (this.fitFilter(query.WHERE, entry)) {
						results.push(this.getSpecifiedKeys(query, entry));
					}
					if (results.length > InsightFacade.MAX_QUERY_RESULT_SIZE) {
						throw new ResultTooLargeError("Result is larger than 5000 entries");
					}
				}
			}
		}
		return results;
	}

	// Private helper to make entry only contain the keys specified in COLUMNS
	private getSpecifiedKeys(query: any, entry: any): InsightResult {
		const specificKeys: InsightResult = {};
		for (const key of query.OPTIONS.COLUMNS) {
			specificKeys[key] = entry[key.split("_", 2)[1]];
		}
		return specificKeys;
	}

	// Private recursive helper that checks if entry fits the filters in query's body
	private fitFilter(query: any, entry: any): Boolean {
		const key = Object.keys(query)[0];
		if (InsightFacade.BASE_FIELDS.includes(key)) {
			return this.fitField(query[key], entry, key);
		}

		if (key === "NOT") {
			return !this.fitFilter(query[key], entry);
		}

		if (key === "AND") {
			let andResult: Boolean = true;
			for (let i = 0; i < query.AND.length; i++) {
				andResult = this.fitFilter(query[key][i], entry) && andResult;
			}
			return andResult;
		}

		if (key === "OR") {
			let orResult: Boolean = false;
			for (let i = 0; i < query.OR.length; i++) {
				orResult = this.fitFilter(query[key][i], entry) || orResult;
			}
			return orResult;
		}

		//should never reach this case
		return false;
	}

	private fitField(query: any, entry: any, field: string): Boolean {
		const key = Object.keys(query)[0].split("_")[1];
		const value = query[Object.keys(query)[0]];
		if (field === "GT") {
			return entry[key] > value;
		} else if (field === "LT") {
			return entry[key] < value;
		} else {
			if (typeof value === "string") {
				if (value.includes("*")) {
					return this.fitWildcard(value, entry[key]);
				}
			}
			return entry[key] === value;
		}
	}

	// Private helper that fits wildcard querying
	private fitWildcard(query: string, entry: string): Boolean {
		if (query[0] === "*") {
			if (query[query.length - 1] === "*") {
				return entry.includes(query.slice(1, query.length - 1));
			} else {
				for (let i = 1; i < query.length; i++) {
					if (query[query.length - i] !== entry[entry.length - i]) {
						return false;
					}
				}
				return true;
			}
		} else if (query[query.length - 1] === "*") {
			for (let i = 0; i < query.length - 1; i++) {
				if (query[i] !== entry[i]) {
					return false;
				}
			}
			return true;
		} else {
			return false;
		}
	}

	// Helper that returns InsightResult[] in the order specified by order
	private sortResult(order: string, results: InsightResult[]): InsightResult[] {
		// quicksort algorithm
		if (results.length <= 1) {
			return results;
		}

		const pivot = results[results.length - 1];
		const left: InsightResult[] = [];
		const right: InsightResult[] = [];

		for (let i = 0; i < results.length - 1; i++) {
			if (results[i][order] < pivot[order]) {
				left.push(results[i]);
			} else {
				right.push(results[i]);
			}
		}

		return [...this.sortResult(order, left), pivot, ...this.sortResult(order, right)];
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
