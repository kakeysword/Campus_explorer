import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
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
	private static M_FIELDS: string[] = ["year", "avg", "pass", "fail", "audit"];
	private static S_FIELDS: string[] = ["uuid", "id", "title", "instructor", "dept"];
	private static BASE_FIELDS: string[] = ["IS", "EQ", "GT", "LT"];
	private static FIELDS: Map<string, string> = new Map<string, string>([
		["IS", "string"],
		["EQ", "number"],
		["GT", "number"],
		["LT", "number"],
	]);
	private static OLD_TO_NEW_LABELS = new Map([
		["id", "uuid"],
		["Course", "id"],
		["Title", "title"],
		["Professor", "instructor"],
		["Subject", "dept"],
		["Year", "year"],
		["Avg", "avg"],
		["Pass", "pass"],
		["Fail", "fail"],
		["Audit", "audit"],
	]);
	private static MAX_QUERY_RESULT_SIZE = 5000;
	private static PATH: string = "./data";

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const zip = new JSZip();
		let dataset: JSON[] = [];
		await this.loadDisk();
		this.validateId(id);

		let data: JSZip;
		try {
			data = await zip.loadAsync(content, { base64: true });
		} catch (err) {
			throw new InsightError("Unzip was unsuccessful and threw " + err);
		}

		if (kind == "rooms") {
			console.log(data);
		} else if (kind == "sections") {
			const filePromises = await this.loadSectionFiles(data);
			const fileTexts = await Promise.all(filePromises);

			dataset = this.validateSectionFiles(id, fileTexts);
		}

		this.listOfDatasetIDs.add(id); // only add on success
		const datasetObject = new Dataset(id, dataset, kind);

		await this.writeToDisk(id, datasetObject);
		return [...this.listOfDatasetIDs];
	}

	// private helper that returns validated section files
	// @param id:string id of dataset currently being added
	// @param fileTexts:any text files to be parsed as json
	private validateSectionFiles(id: string, fileTexts: any): Array<JSON> {
		const dataset: Array<JSON> = [];

		for (const text of fileTexts) {
			let json;
			try {
				json = JSON.parse(text);
			} catch {
				continue;
			} // skip attempt to read if not a json file
			if (this.isValidSection(id, json, dataset) && json.result.length > 0) {
				dataset.push(...json.result); // gets rid of extra brackets
			}
		}

		if (dataset.length === 0) {
			throw new InsightError("No valid sections!");
		}
		return dataset;
	}

	// private helper to load each individual file from the courses directory
	// @param data:JSZip JSZip file being read
	private async loadSectionFiles(data: JSZip): Promise<Promise<any>[]> {
		const files: any[] = [];

		for (const fileName in data.files) {
			const file = data.files[fileName];

			if (file.dir) continue;

			const rootFolder = file.name.split("/", 1)[0];
			if (rootFolder !== "courses") {
				throw new InsightError("Root folder is not courses!");
			}
			files.push(file);
		}
		return files.map(async (f) => f.async("text"));
	}

	// helper that writes dataset information to disk in JSON format
	// @param id:string name of the dataset being added
	// @param dsObject:Dataset a Dataset object being written to disk
	private async writeToDisk(id: string, dsObject: Dataset): Promise<void> {
		try {
			await fs.writeJson(InsightFacade.PATH + "/" + id + ".json", dsObject.dsGetter());
		} catch {
			throw new InsightError("Issue with writing to disk");
		}
	}

	// helper to validate id name, throws InsightError if id is invalid
	// @param id:string id of the dataset being added
	private validateId(id: string): void {
		if (id.includes("_") || id.trim().length === 0 || this.listOfDatasetIDs.has(id) || id === "") {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
	}

	// helper to check whether a course section contains the necessary keys
	// and filters out superfluous keys, while changing the key names
	// @param course:any course to validate
	// @param id:string name of the dataset course belongs to
	private isValidSection(id: string, course: any, dataset: Array<JSON>): boolean {
		const stringLabels = ["id", "Course", "Title", "Professor", "Subject"];

		const tempSections: any = [];
		if (!Object.keys(course).includes("result")) return false;
		const resultValue: any = course.result;

		const isValid = resultValue.every((section: any) =>
			[...InsightFacade.OLD_TO_NEW_LABELS.keys()].every((k) => k in section)
		);
		// necessary keys are missing
		if (!isValid) return false;

		// Create course sections with updated keys
		const newSections = resultValue.map((section: any) => {
			const newSection: any = {};
			const tempSection: any = {};
			if (section.Section === "overall") {
				section.Year = 1900;
			}
			for (const [oldKey, newKeySuffix] of InsightFacade.OLD_TO_NEW_LABELS) {
				if (stringLabels.includes(oldKey)) {
					if (newKeySuffix !== "uuid") {
						tempSection[newKeySuffix] = section[oldKey].toString();
					}
					newSection[newKeySuffix] = section[oldKey].toString();
				} else {
					newSection[newKeySuffix] = Number(section[oldKey]);
				}
			}

			if (tempSections.length !== 0) {
				if (tempSections.includes(tempSection)) return false;
			}
			tempSections.push(tempSection);

			return newSection;
		});

		// Replace the original result with transformed data
		course.result = newSections;

		return true;
	}

	// async helper to read JSON files from data directory
	// @param id to get a specific dataset
	// returns an Array<Dataset> wrapped in a Promise
	private async readDataset(id: string): Promise<Dataset> {
		try {
			const files = await fs.readdir(InsightFacade.PATH);
			for (const file of files) {
				const fileName = file.split(".")[0];
				if (fileName === id) {
					try {
						const data = await fs.readFile(InsightFacade.PATH + "/" + file, "utf-8");
						const json = JSON.parse(data);
						return new Dataset(json.id, json.content, json.kind);
					} catch (err) {
						throw new InsightError(`Error with reading file: ${err}`);
					}
				}
			}
			throw new InsightError(`dataset ${id} does not exist`);
		} catch (e) {
			throw new InsightError(`Error with retrieving dataset files:${e}`);
		}
	}

	// Private helper to load datasets from disk
	private async loadDisk(): Promise<void> {
		// get ids of all current datasets in the data directory
		if (await fs.pathExists(InsightFacade.PATH)) {
			try {
				const files = await fs.readdir(InsightFacade.PATH);
				for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
			} catch (e) {
				throw new InsightError(`Error with retrieving dataset files: ${e}`);
			}
		} else {
			await fs.mkdir(InsightFacade.PATH);
		}
	}

	public async removeDataset(id: string): Promise<string> {
		if (id.includes("_") || id.trim().length === 0 || id === "") {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
		// throw NotFoundError if dataset does not exist
		await this.loadDisk();
		if (!this.listOfDatasetIDs.has(id)) throw new NotFoundError(`Dataset ${id} not found!`);

		try {
			const filePath = InsightFacade.PATH + `/${id}.json`;
			await fs.remove(filePath);
			this.listOfDatasetIDs.delete(id);
			return id;
		} catch (err) {
			throw new InsightError(`Unsuccessful remove: ${err}`);
		}
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("Query not object or missing");
		}

		const id = await this.validateQuery(query);
		await this.loadDisk();
		if (this.listOfDatasetIDs !== null && !this.listOfDatasetIDs.has(id)) {
			throw new InsightError("A dataset called " + id + " has not been added");
		}

		const dataset = await this.readDataset(id);

		let results = this.doQuery(query, dataset.dsGetter().content);

		if ("ORDER" in (query as any).OPTIONS) {
			results = this.sortResult((query as any).OPTIONS.ORDER, results);
		}

		return results;
	}

	// Returns id found in query
	private async validateQuery(query: any): Promise<string> {
		if (Object.keys(query).length !== 2) {
			throw new InsightError("Incorrect number of keys");
		}

		if (!Object.keys(query).includes("WHERE")) {
			throw new InsightError("WHERE key missing");
		}

		if (!Object.keys(query).includes("OPTIONS")) {
			throw new InsightError("OPTIONS key missing");
		}

		this.validateOptions(query.OPTIONS);
		const id = query.OPTIONS.COLUMNS[0].split("_", 1)[0];

		if (typeof query.WHERE !== "object" || query.WHERE === null) {
			throw new InsightError("WHERE value not object or missing");
		}
		this.validateWhere(query.WHERE, id);

		return id;
	}

	private validateOptions(query: any): void {
		if (typeof query === "object") {
			if (query === null) {
				throw new InsightError("Missing OPTIONS value");
			}
			if (!("COLUMNS" in query)) {
				throw new InsightError("Missing COLUMNS key");
			}
			if (!(Array.isArray(query.COLUMNS) && query.COLUMNS.every((item: any) => typeof item === "string"))) {
				throw new InsightError("COLUMNS missing string array");
			}

			if (query.COLUMNS.length <= 0) {
				throw new InsightError("COLUMNS empty array");
			}

			//get supposed id from options columns
			const id = query.COLUMNS[0].split("_", 1)[0];

			for (const columnsKey of query.COLUMNS) {
				this.checkKey(columnsKey, id);
			}

			if ("ORDER" in query) {
				if (typeof query.ORDER === "string") {
					if (!query.COLUMNS.includes(query.ORDER)) {
						throw new InsightError("ORDER key must be in COLUMNS");
					}
				} else {
					throw new InsightError("Missing ORDER key");
				}
			}
		} else {
			throw new InsightError("OPTIONS not object");
		}
	}

	// Private recursive helper to check all WHERE keys and inputs
	// and throws InsightError at the first invalid aspect
	private validateWhere(query: any, id: string): void {
		this.isSingleKey(query);
		const field = Object.keys(query)[0];

		if (InsightFacade.BASE_FIELDS.includes(field)) {
			this.checkBaseField(query, field, id);
		}

		if (field === "NOT") {
			if (!(typeof query.NOT === "object") || query.NOT === null) {
				throw new InsightError("NOT input not object");
			}
			this.isSingleKey(query.NOT);
			// Calls on rest of the fields
			this.validateWhere(query.NOT, id);
		}

		if (field === "OR" || field === "AND") {
			this.checkArrayField(query, field, id);
		}
	}

	private checkBaseField(query: any, field: string, id: string): void {
		if (!(typeof query[field] === "object") || query[field] === null) {
			throw new InsightError(field + " input not object");
		}
		this.isSingleKey(query[field]);
		const key = Object.keys(query[field])[0];
		this.checkKey(key, id);
		this.checkInput(key, query[field][key]);
		if (InsightFacade.FIELDS.get(field) === "string") {
			if (!this.keyInList(key, InsightFacade.S_FIELDS)) {
				throw new InsightError(field + " must take a string field");
			}
			if (typeof (query.IS as any)[key] === "string" && (query.IS as any)[key].includes("*")) {
				this.checkWildcard((query.IS as any)[key]);
			}
		} else if (InsightFacade.FIELDS.get(field) === "number") {
			if (!this.keyInList(key, InsightFacade.M_FIELDS)) {
				throw new InsightError(field + " must take a number field");
			}
		}
	}

	private checkArrayField(query: any, field: string, id: string): void {
		if (!(Array.isArray(query[field]) && query[field].every((item) => typeof item === "object"))) {
			throw new InsightError(field + " missing object array");
		}
		if (query[field].length <= 0) {
			throw new InsightError(field + " array must have at least one Object");
		}
		for (const key of query[field]) {
			// Calls on rest of the fields
			this.validateWhere(key, id);
		}
	}

	private isSingleKey(query: object): void {
		const key = Object.keys(query);
		if (key.length !== 1) {
			throw new InsightError("Too many keys at once");
		}
	}

	private checkKey(key: string, id: string): void {
		const arr = key.split("_");
		const invalid =
			id.length > key.length ||
			arr.length !== 2 ||
			!(id === arr[0] && (InsightFacade.M_FIELDS.includes(arr[1]) || InsightFacade.S_FIELDS.includes(arr[1])));
		if (invalid) {
			throw new InsightError("Invalid key");
		}
	}

	// Assumes is always ran after checkKey
	private checkInput(key: string, input: any): void {
		if (this.keyInList(key, InsightFacade.M_FIELDS)) {
			if (!(typeof input === "number")) {
				throw new InsightError("Invalid key type (expects number)");
			}
		}
		if (this.keyInList(key, InsightFacade.S_FIELDS)) {
			if (!(typeof input === "string")) {
				throw new InsightError("Invalid key type (expects string)");
			}
		}
	}

	// @param key is in the format id_key
	// Assumes is always ran after checkKey
	private keyInList(key: string, list: string[]): Boolean {
		const keyEnd = key.split("_", 2)[1];
		return list.includes(keyEnd);
	}

	// @param input must include "*"
	private checkWildcard(input: string): void {
		if (!(input[0] === "*" || input[input.length - 1] === "*")) {
			throw new InsightError("Invalid wildcard");
		}
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(query: any, dataset: any[]): InsightResult[] {
		const results: Array<InsightResult> = [];

		for (const entry of dataset) {
			if (this.fitFilter(query.WHERE, entry)) {
				results.push(this.getKeysInColumns(query, entry));
			}
			if (results.length > InsightFacade.MAX_QUERY_RESULT_SIZE) {
				throw new ResultTooLargeError("Result is larger than 5000 entries");
			}
		}
		return results;
	}

	private getKeysInColumns(query: any, entry: any): InsightResult {
		const specificKeys: InsightResult = {};
		for (const key of query.OPTIONS.COLUMNS) {
			specificKeys[key] = entry[key.split("_", 2)[1]];
		}
		return specificKeys;
	}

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

		throw new Error("SHOULD NOT OCCUR: FELL THROUGH FIT FILTER CODE");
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
		}

		throw new Error("SHOULD NOT OCCUR: FELL THROUGH FIT WILDCARD CODE");
	}

	// Helper that returns InsightResult[] in the order specified by order using QuickSort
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
		const listOfInsightDatasets: InsightDataset[] = [];
		await this.loadDisk();
		if (this.listOfDatasetIDs.size !== 0) {
			const datasetPromises = [...this.listOfDatasetIDs].map(async (id) => this.readDataset(id));
			const datasets = await Promise.all(datasetPromises);

			for (const dataset of datasets) {
				const { id, content, kind: rawKind } = dataset.dsGetter();
				const kind = rawKind as InsightDatasetKind;
				const insightDataset: InsightDataset = { id, kind, numRows: content.length };
				listOfInsightDatasets.push(insightDataset);
			}
		}
		return listOfInsightDatasets;
	}
}
