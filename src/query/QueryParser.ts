import { InsightResult, ResultTooLargeError } from "../controller/IInsightFacade";
import Query from "./Query";

export default class QueryParser extends Query {
	private readonly dataset: any;
	private readonly where: any;
	private readonly columns: any;
	private readonly order: any;
	private readonly results: InsightResult[];

	public constructor(query: any, dataset: any) {
		super();
		this.where = query.WHERE;
		this.columns = query.OPTIONS.COLUMNS;
		this.dataset = dataset;
		this.order = query.OPTIONS.ORDER;
		this.results = this.doQuery();
		this.results = this.sortResult(this.results);
	}

	public getResults(): InsightResult[] {
		return this.results;
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(): InsightResult[] {
		const results: Array<InsightResult> = [];

		for (const entry of this.dataset) {
			if (this.fitFilter(this.where, entry)) {
				results.push(this.getKeysInColumns(entry));
			}
			if (results.length > QueryParser.MAX_QUERY_RESULT_SIZE) {
				throw new ResultTooLargeError("Result is larger than 5000 entries");
			}
		}
		return results;
	}

	private getKeysInColumns(entry: any): InsightResult {
		const specificKeys: InsightResult = {};
		for (const key of this.columns) {
			specificKeys[key] = entry[key.split("_", 2)[1]];
		}
		return specificKeys;
	}

	private fitFilter(query: any, entry: any): Boolean {
		const key = Object.keys(query)[0];
		if (QueryParser.BASE_FIELDS.includes(key)) {
			return this.fitField(query[key], entry, key);
		}

		if (key === "NOT") {
			return !this.fitFilter(query[key], entry);
		}

		if (key === "AND") {
			let andResult: Boolean = true;
			for (let i = 0; i < query.AND.length; i++) {
				andResult = this.fitFilter(query[key][i], entry) && andResult;
			}
			return andResult;
		}

		if (key === "OR") {
			let orResult: Boolean = false;
			for (let i = 0; i < query.OR.length; i++) {
				orResult = this.fitFilter(query[key][i], entry) || orResult;
			}
			return orResult;
		}

		throw new Error("SHOULD NOT OCCUR: FELL THROUGH FIT FILTER CODE");
	}

	private fitField(query: any, entry: any, field: string): Boolean {
		const key = Object.keys(query)[0].split("_")[1];
		const value = query[Object.keys(query)[0]];
		if (field === "GT") {
			return entry[key] > value;
		} else if (field === "LT") {
			return entry[key] < value;
		} else {
			if (typeof value === "string") {
				if (value.includes("*")) {
					return this.fitWildcard(value, entry[key]);
				}
			}
			return entry[key] === value;
		}
	}

	private fitWildcard(query: string, entry: string): Boolean {
		if (query[0] === "*") {
			if (query[query.length - 1] === "*") {
				return entry.includes(query.slice(1, query.length - 1));
			} else {
				for (let i = 1; i < query.length; i++) {
					if (query[query.length - i] !== entry[entry.length - i]) {
						return false;
					}
				}
				return true;
			}
		} else if (query[query.length - 1] === "*") {
			for (let i = 0; i < query.length - 1; i++) {
				if (query[i] !== entry[i]) {
					return false;
				}
			}
			return true;
		}

		throw new Error("SHOULD NOT OCCUR: FELL THROUGH FIT WILDCARD CODE");
	}

	// Helper that returns InsightResult[] in the order specified by order using QuickSort
	private sortResult(results: InsightResult[]): InsightResult[] {
		// quicksort algorithm
		if (results.length <= 1) {
			return results;
		}

		const pivot = results[results.length - 1];
		const left: InsightResult[] = [];
		const right: InsightResult[] = [];

		for (let i = 0; i < results.length - 1; i++) {
			if (results[i][this.order] < pivot[this.order]) {
				left.push(results[i]);
			} else {
				right.push(results[i]);
			}
		}

		return [...this.sortResult(left), pivot, ...this.sortResult(right)];
	}
}
