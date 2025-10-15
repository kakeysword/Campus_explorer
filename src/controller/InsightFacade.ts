import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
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
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
