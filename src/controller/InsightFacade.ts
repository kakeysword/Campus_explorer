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
		// attempt to convert content to zip file
		var JSZip = require("jszip");
		var zip = new JSZip();

		zip.loadAsync(content, { base64: true }).then((data: any) => {
				data.forEach((relativePath: any, file: any) => {
					console.log("File name:", relativePath);
				});
			}).catch((err: any) => {
				throw new InsightError("");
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
