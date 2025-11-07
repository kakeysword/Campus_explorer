import DatasetParser from "./DatasetParser";
import JSZip from "jszip";
import { InsightError } from "../controller/IInsightFacade";
export default class SectionsDatasetParser extends DatasetParser {
	private OLD_TO_NEW_LABELS = new Map([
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

	public constructor() {
		super();
	}

	// @param data:JSZip JSZip file being read
	public async loadSectionFiles(data: JSZip): Promise<Promise<any>[]> {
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

	// helper to check whether a course section contains the necessary keys
	// and filters out superfluous keys, while changing the key names
	// @param course:any course to validate
	// @param id:string name of the dataset course belongs to
	private isValidSection(id: string, course: any, dataset: Array<JSON>): boolean {
		const stringLabels = ["id", "Course", "Title", "Professor", "Subject"];

		const tempSections: any = [];
		if (!Object.keys(course).includes("result")) return false;
		const resultValue: any = course.result;
		const labelKeys = [...this.OLD_TO_NEW_LABELS.keys()];
		const isValid = resultValue.every((section: any) => labelKeys.every((k) => k in section));
		// necessary keys are missing
		if (!isValid) return false;

		// Create course sections with updated keys
		const newSections = resultValue.map((section: any) => {
			const newSection: any = {};
			const tempSection: any = {};
			if (section.Section === "overall") {
				section.Year = 1900;
			}
			for (const [oldKey, newKeySuffix] of this.OLD_TO_NEW_LABELS) {
				if (stringLabels.includes(oldKey)) {
					if (newKeySuffix !== "uuid") {
						tempSection[newKeySuffix] = section[oldKey].toString();
					}
					newSection[newKeySuffix] = section[oldKey].toString();
				} else {
					const toNumeric = Number(section[oldKey]);
					if (Number.isNaN(toNumeric)) {
						return false;
					}
					newSection[newKeySuffix] = toNumeric;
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
	// private helper that returns validated section files
	// @param id:string id of dataset currently being added
	// @param fileTexts:any text files to be parsed as json
	public validateSectionFiles(id: string, fileTexts: any): Array<JSON> {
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
}
