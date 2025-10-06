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

		//Parse query into JSON object
		let JSONQuery;
		try {
			JSONQuery = this.readQuery(query);
		} catch {
			throw new InsightError();
		}

		//Validate query
		if (!this.validateQuery(JSONQuery)) {
			throw new InsightError();
		}

		//Read dataset from file
		const dataset = JSON.parse("{}");

		//Do the query
		let results = this.doQuery(JSONQuery, dataset);

		//Sort results
		results = this.sortResult("put order here", results);
		return results;
	}

	// Helper that returns true if query is valid and false otherwise
	private validateQuery(query: JSON): Boolean {
		// TODO: Validate query (keys (name_key), input type, where and options (and columns))
		if (query === JSON.parse("{}")) {
			//Skeleton to get rid of linting errors
		}
		return false;
	}

	// Helper that returns query as a JSON Object, throws syntax error if not in json format or insight error if query is not a string
	private readQuery(query: unknown): JSON {
		if (typeof query === "string") {
			return JSON.parse(query);
		} else {
			throw new InsightError();
		}
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(query: JSON, dataset: JSON): InsightResult[] {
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
