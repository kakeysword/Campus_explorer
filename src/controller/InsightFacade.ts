import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
import Dataset from "./Dataset";
import fs from "fs-extra";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private listOfDatasets: Map<string, any> = new Map(); // keep track of ALL datasets that get added

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		let splitBySpace = id.split(" ");
		let numSpaces = splitBySpace.length;
		let dataset: Array<JSON> = [];
		let datasetObject: Dataset;

		if (id.includes("_") || id.trim().length === 0 || this.listOfDatasets.has(id)) {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}

		const JSZip = require("jszip");
		const zip = new JSZip();

		let data;
		try {
			data = await zip.loadAsync(content, { base64: true });
		} catch (err) {
			throw new InsightError("Unzip was unsuccessful!");
		}

		// Iterate over files
		for (const fileName in data.files) {
			const file = data.files[fileName];

			if (file.dir) continue; // skip directories

			const rootFolder = file.name.split("/", 1)[0];
			if (rootFolder !== "courses") {
				throw new InsightError("Root folder is not courses!");
			}

			try {
				const text = await file.async("text");
				const json = JSON.parse(text);
				if (this.isValidSection(json)) {
					dataset.push(json);
				}
			} catch (err) {
				throw new InsightError("Issue with parsing");
			}
		}

		if (dataset.length === 0) {
			throw new InsightError("No valid sections!");
		}

		this.listOfDatasets.set(id, dataset); // only add on success
		datasetObject = new Dataset(id, dataset, kind);

		const fs = require("fs-extra");
		console.log(datasetObject);
		async function writeToDisk() {
			try {
				console.log("attempting to write...");
				console.log("CWD:", process.cwd());
				await fs.writeJson("./test.json", datasetObject.dsGetter());
			} catch {
				console.log("write failed");
				throw new InsightError("Issue with writing to disk");
			}
		}

		await writeToDisk();
		console.log("reached the end");

		return [];
	}

	// helper to check whether a course section contains the necessary keys
	// and filters out superfluous keys
	private isValidSection(course: any): boolean {
		let valid = false;
		const keys = ["Title", "id", "Professor", "Audit", "Withdrew", "Year", "Course", "Pass", "Fail", "Avg", "Subject"];

		const resultValue: any = course.result;
		for (let i of resultValue) {
			console.log("before removal:", i);
			let courseSectionKeys: string[] = Object.keys(i);
			for (let k of courseSectionKeys) {
				if (!keys.includes(k)) {
					delete i[k];
				}
			}
			console.log("after removal", i);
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
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
