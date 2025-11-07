import DatasetParser from "./DatasetParser";
import JSZip from "jszip";
import { InsightError } from "../controller/IInsightFacade";
import * as parse5 from "parse5";

export default class RoomsDatasetParser extends DatasetParser {
	private partialGeoPath: string = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team199/";
	private hrefs: any[];
	public constructor() {
		super();
		this.hrefs = [];
	}

	// Helper to parse rooms dataset and check for invalid directories
	// @param data:JSZip content in zip file
	public async parseRoomsDataset(data: JSZip): Promise<any> {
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

	// Helper to get all nested elements by type
	// @param node:any current HTML element we're looking at
	// @param type:string name of element type we're looking for
	public getHTMLElements(node: any, type: string, elements: any[]): any[] {
		if (node.tagName === type) elements.push(node);
		if (node.childNodes) {
			for (const child of node.childNodes) {
				this.getHTMLElements(child, type, elements);
			}
		}
		return elements;
	}

	// Helper to find the valid room table in a building document
	// @param document:any the building document being traversed
	public findValidRoomTable(document: any): any | null {
		const roomTables: any[] = [];
		this.getHTMLElements(document, "table", roomTables);

		return (
			roomTables.find((table) => {
				if (!table.attrs) return false;
				return table.attrs.some((attr: any) => attr.value.includes("views-table"));
			}) ?? null
		);
	}

	// Helper to get valid room rows in room table
	// @param table:any room table being traversed
	public getValidRoomRows(table: any): any[] {
		const tableTRs: any[] = [];
		this.getHTMLElements(table, "tr", tableTRs);

		return tableTRs.filter((tr) => {
			const attrs = tr.attrs;
			return attrs?.some((attr: any) => attr.value.includes("odd") || attr.value.includes("even"));
		});
	}

	public findValidBuildingFiles(validBuildingTable: any): any {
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
			throw new InsightError("No valid building files found");
		}
		return validBuildingTrs;
	}

	// Helper to retrieve all information only pertinent to buildings
	// @param validBuildingTrs:any[]
	// @param hrefs:any[] link to all building files in campus
	public async getOnlyBuildingInformation(validBuildingTrs: any[]): Promise<Map<string, Map<string, any>>> {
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
						if (hrefAttr) this.hrefs.push(hrefAttr.value);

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
					const geoPath = this.partialGeoPath + encodedAddress;

					geoRequests.push(
						fetch(geoPath).then(async (res) => {
							if (!res.ok) throw new Error(`HTTP ${res.status}`);
							const json = await res.json();
							currentBuildingData.set("lat", json.lat);
							currentBuildingData.set("lon", json.lon);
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
	public getValidBuildingTable(buildingTables: any[]): any {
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
	// Helper to extract room data information in buildingKey
	// @param tr:any row being searched
	// @param buildingInfo:Map<string, any> | undefined
	// @param buildingKey:string current building room belongs in
	public extractRoomData(tr: any, buildingInfo: Map<string, any> | undefined): Map<string, any> | null {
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

	public async readBuildingFiles(data: JSZip): Promise<Map<string, any>> {
		const buildingMap: Map<string, any> = new Map<string, any>();
		await Promise.all(
			this.hrefs.map(async (href) => {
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
		if ([...buildingMap.entries()].length === 0) throw new InsightError("No buildings read");
		return buildingMap;
	}
}
