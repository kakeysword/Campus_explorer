import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import Dataset from "./Dataset";
import fs from "fs-extra";
import JSZip from "jszip";
import QueryValidator from "../query/QueryValidator";
import QueryParser from "../query/QueryParser";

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
	private static MAX_QUERY_RESULT_SIZE = 5000;

	private static path: string = "./data";

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const dataset: Array<JSON> = [];
		const zip = new JSZip();

		await this.loadDisk();

		// check for id containing underscore, all spaces, duplicates, and empty strings
		if (id.includes("_") || id.trim().length === 0 || this.listOfDatasetIDs.has(id) || id === "") {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
		if (kind !== InsightDatasetKind.Sections) {
			throw new InsightError("kind is not one of type InsightDatasetKind!");
		}

		let data;
		try {
			data = await zip.loadAsync(content, { base64: true });
		} catch (err) {
			throw new InsightError("Unzip was unsuccessful and threw " + err);
		}

		// Iterate over files in courses directory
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

		const filePromises = files.map(async (f) => f.async("text"));
		const fileTexts = await Promise.all(filePromises);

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

		this.listOfDatasetIDs.add(id); // only add on success
		const datasetObject = new Dataset(id, dataset, kind);

		// write information about dataset to JSON
		async function writeToDisk(): Promise<void> {
			try {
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
	private isValidSection(id: string, course: any, dataset: Array<JSON>): boolean {
		const labels = new Map([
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
		const stringLabels = ["id", "Course", "Title", "Professor", "Subject"];
		// const numberLabels = [...labels.keys()].splice(5);
		const tempSections: any = [];
		if (!Object.keys(course).includes("result")) return false;
		const resultValue: any = course.result;

		const isValid = resultValue.every((section: any) => [...labels.keys()].every((k) => k in section));
		// necessary keys are missing
		if (!isValid) return false;

		// Create course sections with updated keys
		const newSections = resultValue.map((section: any) => {
			const newSection: any = {};
			const tempSection: any = {};
			if (section.Section === "overall") {
				section.Year = 1900;
			}
			for (const [oldKey, newKeySuffix] of labels) {
				// do not add section if any m_field value is null
				// if (section[oldKey] === null) {
				// 	return false;
				// }
				// cast value of m_field to correct type (either string or number)
				if (stringLabels.includes(oldKey)) {
					if (newKeySuffix !== "uuid") {
						tempSection[newKeySuffix] = section[oldKey].toString();
					}
					newSection[newKeySuffix] = section[oldKey].toString();
				} else {
					newSection[newKeySuffix] = Number(section[oldKey]);
				}
				// casts value of section to newSection with updated m_field key
				// newSection[newKeySuffix] = section[oldKey];
			}
			// check if there is already a duplicate course section with different id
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
			const files = await fs.readdir(InsightFacade.path);
			for (const file of files) {
				const fileName = file.split(".")[0];
				if (fileName === id) {
					try {
						const data = await fs.readFile(InsightFacade.path + "/" + file, "utf-8");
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
		if (await fs.pathExists(InsightFacade.path)) {
			try {
				const files = await fs.readdir(InsightFacade.path);
				for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
			} catch (e) {
				throw new InsightError(`Error with retrieving dataset files: ${e}`);
			}
		} else {
			await fs.mkdir(InsightFacade.path);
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
			const filePath = InsightFacade.path + `/${id}.json`;
			await fs.remove(filePath);
			this.listOfDatasetIDs.delete(id);
			return id;
		} catch (err) {
			throw new InsightError(`Unsuccessful remove: ${err}`);
		}
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("query not object or missing");
		}

		const validation = new QueryValidator(query);
		const id = validation.getId();

		await this.loadDisk();
		if (this.listOfDatasetIDs !== null && !this.listOfDatasetIDs.has(id)) {
			throw new InsightError("A dataset called " + id + " has not been added");
		}

		const dataset = await this.readDataset(id);

		const parser = new QueryParser(query, dataset.dsGetter().content);
		return parser.getResults();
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
