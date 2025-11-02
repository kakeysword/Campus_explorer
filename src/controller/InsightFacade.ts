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

		if (kind === "rooms") {
		} else if (kind === "sections") {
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
