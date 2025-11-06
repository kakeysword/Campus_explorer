import { InsightResult, ResultTooLargeError } from "../controller/IInsightFacade";
import Query from "./Query";
import Decimal from "decimal.js";

export default class QueryParser extends Query {
	private readonly dataset: any;
	private readonly where: any;
	private readonly columns: any;
	private readonly order: any;
	private readonly transformations: any;
	private readonly results: InsightResult[];

	public constructor(query: any, dataset: any) {
		super();
		this.where = query.WHERE;
		this.columns = query.OPTIONS.COLUMNS;
		this.dataset = dataset;
		if ("ORDER" in query.OPTIONS) {
			this.order = query.OPTIONS.ORDER;
		} else {
			this.order = null;
		}
		if ("TRANSFORMATIONS" in query) {
			this.transformations = query.TRANSFORMATIONS;
		} else {
			this.transformations = null;
		}
		this.results = this.doQuery();
		if (this.order !== null) {
			this.sortResult();
		}
	}

	public getResults(): InsightResult[] {
		return this.results;
	}

	// Helper that filters dataset using query and returns an Insight result array
	private doQuery(): InsightResult[] {
		let results: Array<InsightResult> = [];
		if (this.transformations !== null) {
			for (const entry of this.dataset) {
				if (Object.keys(this.where).length === 0) {
					results = this.dataset;
					break;
				} else {
					if (this.fitFilter(this.where, entry)) {
						results.push(entry);
					}
				}
			}
			results = this.transform(results);
			if (results.length > QueryParser.MAX_QUERY_RESULT_SIZE) {
				throw new ResultTooLargeError("Result is larger than 5000 entries");
			}
			return results;
		} else {
			for (const entry of this.dataset) {
				if (Object.keys(this.where).length === 0) {
					results.push(this.getKeysInColumns(entry));
				} else {
					if (this.fitFilter(this.where, entry)) {
						results.push(this.getKeysInColumns(entry));
					}
				}
				if (results.length > QueryParser.MAX_QUERY_RESULT_SIZE) {
					throw new ResultTooLargeError("Result is larger than 5000 entries");
				}
			}
			return results;
		}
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

	private transform(list: InsightResult[]): InsightResult[] {
		const groups = this.group(list);
		const results: InsightResult[] = [];
		for (const group of groups) {
			const entry: InsightResult = this.keepGroupKeys(group);
			const applyRules = this.transformations.APPLY;
			for (const applyRule of applyRules) {
				const name: any = Object.keys(applyRule)[0];
				const applyToken: any = Object.keys(applyRule[name])[0];
				const key = applyRule[name][applyToken];
				entry[name] = this.calc(applyToken, key, group);
			}
			results.push(entry);
		}
		return this.keepColumnsKeys(results);
	}

	private keepColumnsKeys(list: InsightResult[]): InsightResult[] {
		const results: InsightResult[] = [];
		const groupBy = this.columns;
		for (const item of list) {
			const entry: InsightResult = {};
			for (const key of groupBy) {
				entry[key] = item[key];
			}
			results.push(entry);
		}
		return results;
	}

	private group(list: InsightResult[]): InsightResult[][] {
		let groups: InsightResult[][] = [];
		for (const entry of list) {
			if (this.alreadyInList(groups, entry)) {
				groups = this.addToList(groups, entry);
			} else {
				groups.push([entry]);
				if (groups.length > QueryParser.MAX_QUERY_RESULT_SIZE) {
					throw new ResultTooLargeError("Result is larger than 5000 entries");
				}
			}
		}
		return groups;
	}

	private keepGroupKeys(list: InsightResult[]): InsightResult {
		const entry: InsightResult = {};
		const groupBy = this.transformations.GROUP;
		for (const key of groupBy) {
			entry[key] = list[0][key.split("_")[1]];
		}
		return entry;
	}

	private addToList(groups: InsightResult[][], entry: InsightResult): InsightResult[][] {
		for (const group of groups) {
			if (this.checkQueryMatch(entry, group[0])) {
				group.push(entry);
			}
		}
		return groups;
	}

	private alreadyInList(groups: InsightResult[][], entry: InsightResult): boolean {
		let results = false;
		for (const group of groups) {
			if (this.checkQueryMatch(entry, group[0])) {
				results = true;
			}
		}
		return results;
	}
	private checkQueryMatch(entryA: InsightResult, entryB: InsightResult): boolean {
		const groupBy = this.transformations.GROUP;
		let result = true;
		for (const key of groupBy) {
			if (entryA[key.split("_")[1]] !== entryB[key.split("_")[1]]) {
				result = false;
			}
		}
		return result;
	}

	private calc(applyToken: string, key: string, list: InsightResult[]): number {
		const keyOnly = key.split("_")[1];
		if (applyToken === "MAX") {
			return this.max(keyOnly, list);
		} else if (applyToken === "MIN") {
			return this.min(keyOnly, list);
		} else if (applyToken === "SUM") {
			return this.sum(keyOnly, list);
		} else if (applyToken === "AVG") {
			return this.avg(keyOnly, list);
		} else {
			return this.count(keyOnly, list);
		}
	}

	private max(key: string, list: InsightResult[]): number {
		let max = Number.NEGATIVE_INFINITY;

		for (const item of list) {
			const value = Number(item[key]);
			if (!isNaN(value)) {
				if (max === Number.NEGATIVE_INFINITY) {
					max = value;
				} else if (value > max) {
					max = value;
				}
			}
		}

		return max;
	}

	private min(key: string, list: InsightResult[]): number {
		let min = Number.POSITIVE_INFINITY;

		for (const item of list) {
			const value = Number(item[key]);
			if (!isNaN(value)) {
				if (min === Number.POSITIVE_INFINITY) {
					min = value;
				} else if (value < min) {
					min = value;
				}
			}
		}

		return min;
	}

	private sum(key: string, list: InsightResult[]): number {
		let total = 0;

		for (const item of list) {
			const value = Number(item[key]);
			if (!isNaN(value)) {
				total += value;
			}
		}

		return Number(total.toFixed(2));
	}

	private avg(key: string, list: InsightResult[]): number {
		let total = new Decimal(0);

		for (const entry of list) {
			if (entry[key] !== undefined && entry[key] !== null) {
				total = total.add(new Decimal(entry[key]));
			}
		}

		const avg = total.toNumber() / list.length;
		return Number(avg.toFixed(2));
	}

	private count(key: string, list: InsightResult[]): number {
		const uniqueValues: any[] = [];
		let count = 0;
		for (const entry of list) {
			if (!uniqueValues.includes(entry[key])) {
				count++;
				uniqueValues.push(entry[key]);
			}
		}
		return count;
	}

	private sortResult(): void {
		if (typeof this.order === "string") {
			this.results.sort((a, b) => this.compare(a[this.order], b[this.order]));
		} else {
			const direction = this.order.dir === "UP" ? 1 : -1;
			this.results.sort((a, b): number => {
				let result: number = 0;
				for (let i = 0; i < this.order.keys.length; i++) {
					const key = this.order.keys[i];
					const c = this.compare(a[key], b[key]);
					if (c !== 0) return direction * c;
					if (i === this.order.keys.length - 1) {
						result = direction * c;
					}
				}
				return result;
			});
		}
	}

	private compare(a: any, b: any): number {
		if (typeof a === "string") {
			if (a < b) {
				return -1;
			} else if (a > b) {
				return 1;
			} else {
				return 0;
			}
		} else {
			return a - b;
		}
	}
}
