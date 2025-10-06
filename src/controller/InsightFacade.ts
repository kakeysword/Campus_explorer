import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(
			`InsightFacadeImpl::addDataset() is unimplemented! - id=${id}; content=${content?.length}; kind=${kind}`
		);
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!

		if (!(typeof query === "object")) {
			throw new InsightError("Query not object");
		}

		if (query === null) {
			throw new InsightError("Missing query");
		}

		//Validate query
		this.validateQuery(query);

		//Read dataset from file
		const dataset = JSON.parse("{}");

		//Do the query
		let results = this.doQuery(query, dataset);

		//Sort results
		results = this.sortResult("put order here", results);
		return results;
	}

	// Helper that throws Insight Error if query is invalid
	private validateQuery(query: object): void {
		// TODO: Validate query (keys (name_key), input type, where and options (and columns))

		// WHERE validation
		if (!("WHERE" in query)) {
			throw new InsightError("Missing WHERE");
		}
		if (query.WHERE === null) {
			throw new InsightError("Missing WHERE value");
		}

		// OPTIONS validation
		if (!("OPTIONS" in query)) {
			throw new InsightError("Missing OPTIONS");
		}
		if (typeof query.OPTIONS === "object") {
			if (query.OPTIONS === null) {
				throw new InsightError("Missing OPTIONS value");
			}
			if (!("COLUMNS" in query.OPTIONS)) {
				throw new InsightError("Missing COLUMNS");
			}
			if (!Array.isArray(query.OPTIONS.COLUMNS)) {
				throw new InsightError("Missing COLUMNS");
			}
		} else {
			throw new InsightError("OPTIONS not object");
		}
	}

	//private helper to check key validity
	private checkKey(key: string, id: string): Boolean {
		const keys = ["avg", "pass", "fail", "audit", "year", "dept", "id", "instructor", "title", "uuid"];
		if (id.length > key.length) {
			return false;
		}
		let keySection = false;
		for (let i = 0; i < key.length; i++) {
			if (keySection) {
				return keys.includes(key.slice(i, key.length));
			} else {
				if (i > id.length) {
					return false;
				}
				if (!(id[i] === key[i])) {
					return false;
				}
			}
			if (key[i] === "_") {
				keySection = true;
			}
		}
		return true;
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(query: object, dataset: object): InsightResult[] {
		//TODO: Do query (IS, NOT, AND, OR, GT, lT, EQ, Wildcard) (maybe make recursive?)
		if (query === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		if (dataset === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		return [{ default: "default" }];
	}

	// Helper that returns InsightResult[] in the order specified by order
	private sortResult(order: string, results: InsightResult[]): InsightResult[] {
		//TODO: result sorted according to order
		if (order === "etc") {
			//Skeleton to get rid of linting errors
		}
		return results;
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
