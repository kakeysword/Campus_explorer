import JSZip from "jszip";
import fs from "fs-extra";
import { InsightError } from "../controller/IInsightFacade";
import Dataset from "./Dataset";

export default abstract class DatasetParse {
	private zip = new JSZip();
	private listOfDatasetIDs: Set<any> = new Set<any>();
	private path: string = "./data";

	protected async unzipData(content: string): Promise<JSZip> {
		let data: JSZip;
		try {
			data = await this.zip.loadAsync(content, { base64: true });
			return data;
		} catch (err) {
			throw new InsightError("Unzip was unsuccessful and threw " + err);
		}
	}

	// helper to validate id name, throws InsightError if id is invalid
	// @param id:string id of the dataset being added
	protected validateId(id: string): void {
		if (id.includes("_") || id.trim().length === 0 || this.listOfDatasetIDs.has(id) || id === "") {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
	}
	// helper that writes dataset information to disk in JSON format
	// @param id:string name of the dataset being added
	// @param dsObject:Dataset a Dataset object being written to disk
	protected async writeToDisk(id: string, dsObject: Dataset): Promise<void> {
		try {
			await fs.writeJson(this.path + "/" + id + ".json", dsObject.dsGetter());
		} catch {
			throw new InsightError("Issue with writing to disk");
		}
	}

	// Private helper to load datasets from disk
	protected async loadDisk(): Promise<void> {
		// get ids of all current datasets in the data directory
		if (await fs.pathExists(this.path)) {
			try {
				const files = await fs.readdir(this.path);
				for (const file of files) this.listOfDatasetIDs.add(file.split(".")[0]);
			} catch (e) {
				throw new InsightError(`Error with retrieving dataset files: ${e}`);
			}
		} else {
			await fs.mkdir(this.path);
		}
	}

	protected constructor() {}
}
