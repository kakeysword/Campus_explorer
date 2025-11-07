import { InsightDatasetKind } from "../controller/IInsightFacade";

/**
 * Represents a dataset object that has an id name, the content of the dataset, and the
 * kind which is either Sections or Rooms
 */
export default class Dataset {
	private id: string;
	private content: any;
	private kind: InsightDatasetKind;

	public constructor(id: string, content: any, kind: InsightDatasetKind) {
		this.id = id;
		this.content = content;
		this.kind = kind;
	}

	public dsGetter(): any {
		return {
			id: this.id,
			content: this.content,
			kind: this.kind as InsightDatasetKind,
		};
	}
}
