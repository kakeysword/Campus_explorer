import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import Dataset from "../parseData/Dataset";
import Room from "../parseData/Room";
import fs from "fs-extra";
import JSZip from "jszip";
import QueryValidator from "../query/QueryValidator";
import QueryParser from "../query/QueryParser";
import RoomsDatasetParser from "../parseData/RoomsDatasetParser";
import SectionsDatasetParser from "../parseData/SectionsDatasetParser";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private listOfDatasetIDs = new Set<string>(); // keep track of ALL datasets that get added
	private static path: string = "./data";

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
			const datasetParser = new RoomsDatasetParser();
			// <building_shortname, <dataset_key, value>>
			const allRoomsData = new Map<string, Set<Map<string, any>>>();
			const document = await datasetParser.parseRoomsDataset(data);

			const buildingTables: any[] = [];
			datasetParser.getHTMLElements(document, "table", buildingTables);
			const validBuildingTable = datasetParser.getValidBuildingTable(buildingTables);

			const validBuildingTrs = datasetParser.findValidBuildingFiles(validBuildingTable);
			const allBuildingInfo = await datasetParser.getOnlyBuildingInformation(validBuildingTrs);
			const buildingMap: Map<string, any> = await datasetParser.readBuildingFiles(data);

			for (const [buildingKey, buildingDocument] of buildingMap.entries()) {
				const validTable = datasetParser.findValidRoomTable(buildingDocument);
				if (!validTable) continue;

				const roomTRs = datasetParser.getValidRoomRows(validTable);

				for (const tr of roomTRs) {
					const currentRoomData = datasetParser.extractRoomData(tr, allBuildingInfo.get(buildingKey));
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
			const dataParser = new SectionsDatasetParser();
			const filePromises = await dataParser.loadSectionFiles(data);
			const fileTexts = await Promise.all(filePromises);

			dataset = dataParser.validateSectionFiles(id, fileTexts);
		}

		this.listOfDatasetIDs.add(id); // only add on success
		const datasetObject = new Dataset(id, dataset, kind);

		await this.writeToDisk(id, datasetObject);
		return [...this.listOfDatasetIDs];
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
