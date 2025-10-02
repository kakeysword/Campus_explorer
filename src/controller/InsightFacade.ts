import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../../test/TestUtil";
import JSZip from "jszip";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		let splitBySpace = id.split(" ");
		let numSpaces = splitBySpace.length;
		let mixedContentOne = await getContentFromArchives("mixedContentOne.zip");

		if (id.includes("_") || numSpaces === id.length) {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
		// convert content to JSzip object
		var JSZip = require("jszip");
		var zip = new JSZip();

		await zip
			.loadAsync(content, { base64: true })
			.then((data: any) => {
				data.forEach((relativePath: any, file: any) => {
					// console.log(file.name);
					let filePath = file.name; // path of each file
					let rootFolder = filePath.split("/", 1)[0];
					if (rootFolder != "courses") {
						throw new InsightError("Root folder is not courses!");
					}
				});
			})
			.catch((err: any) => {
				throw new InsightError("Unzip was unsuccessful!");
			});
		return [];
		//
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
