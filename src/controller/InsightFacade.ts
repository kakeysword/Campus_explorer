import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import Dataset from "./Dataset";
import Room from "./Room";
import fs from "fs-extra";
import JSZip from "jszip";
import QueryValidator from "../query/QueryValidator";
import QueryParser from "../query/QueryParser";
import * as parse5 from "parse5";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private listOfDatasetIDs = new Set<string>(); // keep track of ALL datasets that get added
	private static path: string = "./data";
	private static partialGeoPath: string = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team199/";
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
			// <building_shortname, <dataset_key, value>>
			const allRoomsData = new Map<string, Set<Map<string, any>>>();
			const document = await this.parseRoomsDataset(data);

			const buildingTables: any[] = [];
			this.getHTMLElements(document, "table", buildingTables);
			const validBuildingTable = this.getValidBuildingTable(buildingTables);

			const hrefs: any[] = [];

			// look into building TRs
			const allBuildingTRs: any[] = [];
			const validBuildingTrs: any[] = [];
			this.getHTMLElements(validBuildingTable, "tr", allBuildingTRs);
			for (const tr of allBuildingTRs) {
				const attributes = tr.attrs;
				if (!attributes) continue;
				for (const attribute of attributes) {
					if (attribute.name === "class" && attribute.value) {
						const classes = attribute.value.split(" ");
						if (classes.length !== 0) {
							if (
								classes.includes("even") ||
								classes.includes("odd") ||
								classes.includes("views-row-first") ||
								classes.includes("views-row-last")
							) {
								validBuildingTrs.push(tr);
							}
						}
					}
				}
			}
			if (validBuildingTrs.length === 0) {
				throw new InsightError("No valid building tables found");
			}

			const allBuildingInfo = await this.getOnlyBuildingInformation(validBuildingTrs, hrefs);

			const buildingMap: Map<string, any> = new Map<string, any>();

			await Promise.all(
				hrefs.map(async (href) => {
					const hrefPath = href.replace("./", "");
					const directories = hrefPath.split("/");
					const buildingKey = directories.at(-1)!.replace(".htm", "");

					const file = data.file(hrefPath);
					if (!file) return null; // skip missing files

					const text = await file.async("text");
					const buildingDocument = parse5.parse(text);

					buildingMap.set(buildingKey, buildingDocument);
					return { buildingKey, buildingDocument };
				})
			);
			if (!buildingMap.entries()) throw new InsightError("No buildings read");
			for (const [buildingKey, buildingDocument] of buildingMap.entries()) {
				const validTable = this.findValidRoomTable(buildingDocument);
				if (!validTable) continue;

				const roomTRs = this.getValidRoomRows(validTable);

				for (const tr of roomTRs) {
					const currentRoomData = this.extractRoomData(tr, allBuildingInfo.get(buildingKey), buildingKey);
					if (!currentRoomData) continue;

					if (!allRoomsData.has(buildingKey)) {
						allRoomsData.set(buildingKey, new Set());
					}
					allRoomsData.get(buildingKey)!.add(currentRoomData);
				}

				if ([...allRoomsData.keys()].length === 0) {
					throw new InsightError("No valid room tables found");
				}
				const allRoomsJSON: JSON[] = [];

				for (const [buildingKeyname, roomSet] of allRoomsData.entries()) {
					const buildingInfo = allBuildingInfo.get(buildingKeyname);
					if (!buildingInfo) continue;

					for (const roomInfo of roomSet) {
						const room = Room.mapToRoomKeys(buildingInfo, roomInfo).roomJSONGetter();
						allRoomsJSON.push(room);
					}
				}

				dataset = allRoomsJSON;
			}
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
	// Helper to extract room data information in buildingKey
	// @param tr:any row being searched
	// @param buildingInfo:Map<string, any> | undefined
	// @param buildingKey:string current building room belongs in
	private extractRoomData(
		tr: any,
		buildingInfo: Map<string, any> | undefined,
		buildingKey: string
	): Map<string, any> | null {
		const currentRoomData = new Map<string, any>();
		const roomTDs: any[] = [];
		this.getHTMLElements(tr, "td", roomTDs);

		for (const td of roomTDs) {
			if (!td.attrs) continue;

			for (const attr of td.attrs) {
				if (attr.name !== "class" || !attr.value) continue;
				const classes = attr.value.split(" ");
				if (classes.length === 0) continue;

				const aElements: any[] = [];

				if (classes.includes("views-field-field-room-number")) {
					this.getHTMLElements(td, "a", aElements);
					for (const a of aElements) {
						const hrefAttr = a.attrs?.find((aAttr: any) => aAttr.name === "href");
						if (hrefAttr) currentRoomData.set("href", hrefAttr.value);

						const numberValue = this.getChildnodeValue(a);
						if (numberValue) currentRoomData.set("number", numberValue);
					}
				} else if (classes.includes("views-field-field-room-capacity")) {
					const seatsValue = this.getChildnodeValue(td);
					if (seatsValue && !Number.isNaN(seatsValue)) currentRoomData.set("seats", Number(seatsValue));
				} else if (classes.includes("views-field-field-room-furniture")) {
					const furnitureValue = this.getChildnodeValue(td);
					if (furnitureValue) currentRoomData.set("furniture", furnitureValue);
				} else if (classes.includes("views-field-field-room-type")) {
					const typeValue = this.getChildnodeValue(td);
					currentRoomData.set("type", typeValue);
				}
			}
		}

		const roomNumber = currentRoomData.get("number");
		const roomShortname = buildingInfo?.get("shortname");
		if (roomNumber && roomShortname) {
			currentRoomData.set("name", `${roomShortname}_${roomNumber}`);
		}

		return currentRoomData.size > 0 ? currentRoomData : null;
	}

	// Helper to get valid room rows in room table
	// @param table:any room table being traversed
	private getValidRoomRows(table: any): any[] {
		const tableTRs: any[] = [];
		this.getHTMLElements(table, "tr", tableTRs);

		return tableTRs.filter((tr) => {
			const attrs = tr.attrs;
			return attrs?.some((attr: any) => attr.value.includes("odd") || attr.value.includes("even"));
		});
	}

	// Helper to find the valid room table in a building document
	// @param document:any the building document being traversed
	private findValidRoomTable(document: any): any | null {
		const roomTables: any[] = [];
		this.getHTMLElements(document, "table", roomTables);

		return (
			roomTables.find((table) => {
				if (!table.attrs) return false;
				return table.attrs.some((attr: any) => attr.value.includes("views-table"));
			}) ?? null
		);
	}

	// Helper to retrieve all information only pertinent to buildings
	// @param validBuildingTrs:any[]
	// @param hrefs:any[] link to all building files in campus
	private async getOnlyBuildingInformation(
		validBuildingTrs: any[],
		hrefs: any[]
	): Promise<Map<string, Map<string, any>>> {
		const allBuildingInfo = new Map<string, Map<string, any>>();
		const geoRequests: Promise<void>[] = [];
		for (const tr of validBuildingTrs) {
			const currentBuildingData = new Map<string, string>();
			const buildingTDs: any[] = [];
			this.getHTMLElements(tr, "td", buildingTDs);

			for (const td of buildingTDs) {
				if (!td.attrs) continue;

				const classAttr = td.attrs.find((a: any) => a.name === "class");
				if (!classAttr?.value) continue;

				const classes = classAttr.value.split(" ");
				if (classes.length === 0) continue;

				if (classes.includes("views-field-title")) {
					const aElements: any[] = [];
					this.getHTMLElements(td, "a", aElements);

					for (const a of aElements) {
						const hrefAttr = a.attrs?.find((aAttr: any) => aAttr.name === "href" && aAttr.value.includes(".htm"));
						if (hrefAttr) hrefs.push(hrefAttr.value);

						const fullname = this.getChildnodeValue(a);
						if (fullname) currentBuildingData.set("fullname", fullname.trim());
					}
				} else if (classes.includes("views-field-field-building-code")) {
					const shortname = this.getChildnodeValue(td);
					if (shortname) currentBuildingData.set("shortname", shortname.trim());
				} else if (classes.includes("views-field-field-building-address")) {
					const address = this.getChildnodeValue(td);
					if (!address) continue;

					currentBuildingData.set("address", address.trim());

					const encodedAddress = encodeURIComponent(address);
					const geoPath = InsightFacade.partialGeoPath + encodedAddress;

					geoRequests.push(
						fetch(geoPath)
							.then(async (res) => {
								if (!res.ok) throw new Error(`HTTP ${res.status}`);
								const json = await res.json();
								currentBuildingData.set("lat", json.lat);
								currentBuildingData.set("lon", json.lon);
							})
							.catch((err) => {
								throw new InsightError(`Geolocation failed for ${address}: ${err}`);
							})
					);
				}
				const key = currentBuildingData.get("shortname");
				if (key) allBuildingInfo.set(key, currentBuildingData);
			}
		}
		await Promise.all(geoRequests);
		return allBuildingInfo;
	}

	// Helper to return childNode.value of node element
	// @param node:any node that contains childNodes
	private getChildnodeValue(node: any): any {
		const childNodes = node.childNodes;
		let value;
		if (childNodes) {
			for (const childNode of childNodes) {
				if (childNode.value) {
					value = childNode.value.replace("\n", "").trim();
				}
			}
		}
		return value;
	}

	// Helper to get validBuildingTable from initial index.htm
	//@param buildingTables:any[] list of tables in index.htm
	private getValidBuildingTable(buildingTables: any[]): any {
		let validBuildingTable;
		let hasFoundTable = false;
		for (const table of buildingTables) {
			if (hasFoundTable) break;
			const tds: any[] = [];
			this.getHTMLElements(table, "td", tds);
			for (const td of tds) {
				if (hasFoundTable) break;
				const attributes = td.attrs;
				if (!attributes) continue;
				for (const attribute of attributes) {
					if (attribute.name === "class" && attribute.value) {
						const classes = attribute.value.split(" ");
						if (classes.length !== 0) {
							if (classes[0].includes("views-field") && classes[1].includes("views-field")) {
								validBuildingTable = table;
								hasFoundTable = true;
								break;
							}
						}
					}
				}
			}
		}
		return validBuildingTable;
	}
	// Helper to get all nested elements by type
	// @param node:any current HTML element we're looking at
	// @param type:string name of element type we're looking for
	private getHTMLElements(node: any, type: string, elements: any[]): any[] {
		if (node.tagName === type) elements.push(node);
		if (node.childNodes) {
			for (const child of node.childNodes) {
				this.getHTMLElements(child, type, elements);
			}
		}
		return elements;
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
			await fs.writeJson(InsightFacade.path + "/" + id + ".json", dsObject.dsGetter());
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
					// TODO: type check year before converting to type number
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

	// Helper to parse rooms dataset and check for invalid directories
	// @param data:JSZip content in zip file
	private async parseRoomsDataset(data: JSZip): Promise<any> {
		const campusFolderFiles = [];
		if (!data.files["index.htm"]) throw new InsightError("No index.html found");
		for (const file in data.files) {
			if (!file.includes("index.htm") && !file.includes("campus/")) {
				throw new InsightError("Incorrect directory");
			}
			if (file.includes("campus/")) campusFolderFiles.push(file);
		}
		if (campusFolderFiles.length === 0) throw new InsightError("No campus folder found");

		const readIndex = data.files["index.htm"];
		const indexData = await readIndex.async("text"); // html
		return parse5.parse(indexData); // type document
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
