import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../../test/TestUtil";
import JSZip from "jszip";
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

		// reject if id contains an underscore, is all spaces, or if there is a duplicate dataset
		if (id.includes("_") || numSpaces === id.length || this.listOfDatasets.has(id)) {
			throw new InsightError(`InsightFacade:: id=${id} is invalid!`);
		}
		// convert content to JSzip object
		var JSZip = require("jszip");
		var zip = new JSZip();

		await zip
			.loadAsync(content, { base64: true })
			.then((data: any) => {
				data.forEach((relativePath: any, file: any) => {
					let filePath = file.name; // path of each file
					let rootFolder = filePath.split("/", 1)[0];
					if (rootFolder != "courses") {
						// check the root folder of the zip file
						throw new InsightError("Root folder is not courses!");
					}

					file.async("text").then((text: string) => {
						// get course section info from each file
						const json = JSON.parse(text);
						//console.log("file content", json, "\n");
						if (this.isValidSection(json)) {
							dataset.push(json);
						} else {
						}
						if (dataset.length == 0) {
							throw new InsightError("No valid sections!");
						}
					});
					this.listOfDatasets.set(id, dataset); // should only add dataset upon successful validation

					// writing to disk


				});
			})
			.catch((err: any) => {
				throw new InsightError("Unzip was unsuccessful!");
			});
		return [];
		//
	}

	// helper to check whether
	private isValidSection(course: any): boolean {
		let valid = false;
		const keys = [
			"tier_eighty_five",
			"tier_ninety",
			"Title",
			"Section",
			"Detail",
			"tier_seventy_two",
			"Other",
			"Low",
			"tier_sixty_four",
			"id",
			"tier_sixty_eight",
			"tier_zero",
			"tier_seventy_six",
			"tier_thirty",
			"tier_fifty",
			"Professor",
			"Audit",
			"tier_g_fifty",
			"tier_forty",
			"Withdrew",
			"Year",
			"tier_twenty",
			"Stddev",
			"Enrolled",
			"tier_fifty_five",
			"tier_eighty",
			"tier_sixty",
			"tier_ten",
			"High",
			"Course",
			"Session",
			"Pass",
			"Fail",
			"Avg",
			"Campus",
			"Subject",
		];

		const resultValue: any = course.result;
		for (let i of resultValue) {
			let courseSectionKeys: string[] = Object.keys(i);
			valid = keys === courseSectionKeys;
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
