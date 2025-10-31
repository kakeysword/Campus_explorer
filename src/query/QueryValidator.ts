import { InsightError } from "../controller/IInsightFacade";
import Query from "./Query";

export default class QueryValidator extends Query {
	private query: any;
	private readonly where: any;
	private readonly options: any;
	private id: string;
	private M_FIELDS: string[] = [];
	private S_FIELDS: string[] = [];
	private GROUP_KEYS: string[] = [];
	private APPLY_KEYS: string[] = [];
	private readonly MAX_KEYS: number = 3;
	private static SECTS_M_FIELDS = ["year", "avg", "pass", "fail", "audit"];
	private static SECTS_S_FIELDS = ["uuid", "id", "title", "instructor", "dept"];
	private static ROOMS_M_FIELDS = ["lat", "lon", "seats"];
	private static ROOMS_S_FIELDS = ["fullname", "shortname", "number", "name", "address", "type", "furniture", "href"];
	private static APPLY_TOKEN = ["MAX", "MIN", "AVG", "SUM", "COUNT"]; // count is all, rest is num

	public constructor(query: any) {
		super();
		this.query = query;
		this.initValidation();
		this.options = query.OPTIONS;
		this.where = query.WHERE;
		this.id = "";
		this.validate();
	}

	public getId(): string {
		return this.id;
	}

	private validate(): void {
		if ("TRANSFORMATIONS" in this.query) {
			this.validateTransformations();
		}
		this.validateOptions();
		if (typeof this.where !== "object" || this.where === null) {
			throw new InsightError("WHERE value not object or missing");
		}
		this.validateWhere(this.where);
	}

	private initValidation(): void {
		if (Object.keys(this.query).length > this.MAX_KEYS) {
			throw new InsightError("Incorrect number of keys");
		}

		if (!Object.keys(this.query).includes("WHERE")) {
			throw new InsightError("WHERE key missing");
		}

		if (!Object.keys(this.query).includes("OPTIONS")) {
			throw new InsightError("OPTIONS key missing");
		}
	}

	private validateTransformations(): void {
		const keys = Object.keys(this.options.TRANSFORMATIONS);
		if (keys.length > 2) {
			throw new InsightError("Excess keys in TRANSFORMATIONS");
		}

		if (!("GROUP" in this.query.TRANSFORMATIONS)) {
			throw new InsightError("TRANSFORMATIONS missing GROUP");
		}

		if (!("APPLY" in this.query.TRANSFORMATIONS)) {
			throw new InsightError("TRANSFORMATIONS missing APPLY");
		}

		const group = this.query.TRANSFORMATIONS.GROUP;
		if (!(Array.isArray(group) && group.every((item: any) => typeof item === "string"))) {
			throw new InsightError("GROUP missing string array");
		}

		if (group.length <= 0) {
			throw new InsightError("GROUP empty array");
		}
		//get supposed id from options columns
		this.id = group[0].split("_", 1)[0];
		this.setKind(group[0]);

		for (const groupKey of group) {
			this.checkKey(groupKey);
		}
		this.GROUP_KEYS = group;

		const applyruleList = this.query.TRANSFORMATIONS.APPLY;
		if (!(Array.isArray(applyruleList) && applyruleList.every((item) => typeof item === "object"))) {
			throw new InsightError("Apply rule not a list of objects");
		}
		if (applyruleList.length <= 0) {
			throw new InsightError(" Apply rule list empty array");
		}
		for (const applyRule of applyruleList) {
			this.checkApplyRule(applyRule);
		}

		/*
		MAX/MIN/AVG/SUM should only be requested for numeric keys. COUNT can be requested for all keys.
The applykey in an APPLYRULE should be unique, so no two APPLYRULEs should share an applykey with the same name.
If GROUP is present, all COLUMNS keys must correspond to one of the GROUP keys or to applykeys defined in the APPLY block.
		* */
		//transformation must have both group and apply
		// GROUP is a list of string keys (use check keys on them) and set groupkeys to that
		// APPLY is a list of "unique_name within apply keys with NO UNDERSCORE" : {apply_token: key}
	}

	private checkApplyRule(applyRule: any): void {
		if (typeof applyRule !== "object" || typeof applyRule === null) {
			throw new InsightError("Apply rule not an object or null");
		}
		this.isSingleKey(applyRule);
		//should be {"uniquename" : {apply_token: valid key}}
		const applyKey = Object.keys(applyRule)[0];
		if (this.APPLY_KEYS.includes(applyKey)) {
			throw new InsightError("Apply rule key is not unique");
		}
		this.checkApplyToken(applyRule[applyKey]);

		this.APPLY_KEYS.push(applyKey);
	}

	private checkApplyToken(applyToken: any): void {
		if (typeof applyToken !== "object" || typeof applyToken === null) {
			throw new InsightError("Apply token not an object or null");
		}
		this.isSingleKey(applyToken);
		const applyTokenKey = Object.keys(applyToken)[0];
		if (!QueryValidator.APPLY_TOKEN.includes(applyTokenKey)) {
			throw new InsightError("Apply token not a valid token");
		}
		this.checkKey(applyToken[applyTokenKey]);
		if (applyTokenKey !== "COUNT") {
			const key = applyToken[applyTokenKey].split("_")[1];
			if (!this.M_FIELDS.includes(key)) {
				throw new InsightError("Key of ApplyToken(MAX, MIN, AVG, SUM) must be a number");
			}
		}
	}

	private validateOptions(): void {
		if (typeof this.options === "object") {
			if (this.options === null) {
				throw new InsightError("Missing OPTIONS value");
			}
			if (!("COLUMNS" in this.options)) {
				throw new InsightError("Missing COLUMNS key");
			}
			const columns = this.options.COLUMNS;
			if (!(Array.isArray(columns) && columns.every((item: any) => typeof item === "string"))) {
				throw new InsightError("COLUMNS missing string array");
			}

			if (columns.length <= 0) {
				throw new InsightError("COLUMNS empty array");
			}
			if (this.M_FIELDS.length <= 0) {
				//get supposed id from options columns
				this.id = columns[0].split("_", 1)[0];
				this.setKind(columns[0]);
			}
			//TODO: columns can contain apply stuff
			if (this.GROUP_KEYS.length === 0) {
				for (const columnsKey of columns) {
					this.checkKey(columnsKey);
				}
			} else {
				for (const columnsKey of columns) {
					if (!this.GROUP_KEYS.includes(columnsKey) && !this.APPLY_KEYS.includes(columnsKey)) {
						throw new InsightError("COLUMNS key must be one of GROUP keys or APPLY keys");
					}
				}
			}

			if ("ORDER" in this.options) {
				//'ORDER: { dir:'  DIRECTION ', keys: [ ' ANYKEY_LIST '] }' | 'ORDER: ' ANYKEY
				if (this.options.ORDER === null) {
					throw new InsightError("Missing ORDER value");
				}
				if (typeof this.options.ORDER === "string") {
					if (!this.options.COLUMNS.includes(this.options.ORDER)) {
						throw new InsightError("ORDER key must be in COLUMNS");
					}
				} else if (typeof this.options.ORDER === "object" && !Array.isArray(this.options.ORDER)) {
					let keys = Object.keys(this.options.ORDER);
					if (keys.length > 2) {
						throw new InsightError("Excess keys in ORDER");
					}
					if (!("dir" in this.options.ORDER)) {
						throw new InsightError("ORDER object must include dir");
					}
					if (!("keys" in this.options.ORDER)) {
						throw new InsightError("ORDER object must include keys");
					}
					if (this.options.ORDER.dir !== "UP" && this.options.ORDER.dir !== "DOWN") {
						throw new InsightError("ORDER dir must be UP or DOWN");
					}
					keys = this.options.ORDER.keys;
					if (!(Array.isArray(keys) && columns.every((item: any) => typeof item === "string"))) {
						throw new InsightError("ORDER keys missing string array");
					}
					if (keys.length <= 0) {
						throw new InsightError("ORDER keys empty array");
					}
					for (const key of this.options.ORDER.keys) {
						if (!this.options.COLUMNS.includes(key)) {
							throw new InsightError("ORDER key must be in COLUMNS");
						}
					}
				} else {
					throw new InsightError("ORDER not object or string");
				}
			}
		} else {
			throw new InsightError("OPTIONS not object");
		}
	}

	private setKind(key: string): void {
		const field = key.split("_", 2);
		if (field.length !== 2) {
			throw new InsightError("Invalid Key");
		}
		if (QueryValidator.SECTS_M_FIELDS.includes(field[1]) || QueryValidator.SECTS_S_FIELDS.includes(field[1])) {
			this.M_FIELDS = QueryValidator.SECTS_M_FIELDS;
			this.S_FIELDS = QueryValidator.SECTS_S_FIELDS;
		} else {
			this.M_FIELDS = QueryValidator.ROOMS_M_FIELDS;
			this.S_FIELDS = QueryValidator.ROOMS_S_FIELDS;
		}
	}

	// Private recursive helper to check all WHERE keys and inputs
	// and throws InsightError at the first invalid aspect
	private validateWhere(query: any): void {
		this.isSingleKey(query);
		const field = Object.keys(query)[0];

		if (QueryValidator.BASE_FIELDS.includes(field)) {
			this.checkBaseField(query, field);
		}

		if (field === "NOT") {
			if (!(typeof query.NOT === "object") || query.NOT === null) {
				throw new InsightError("NOT input not object");
			}
			this.isSingleKey(query.NOT);
			// Calls on rest of the fields
			this.validateWhere(query.NOT);
		}

		if (field === "OR" || field === "AND") {
			this.checkArrayField(query, field);
		}
	}

	private checkBaseField(query: any, field: string): void {
		if (!(typeof query[field] === "object") || query[field] === null) {
			throw new InsightError(field + " input not object");
		}
		this.isSingleKey(query[field]);
		const key = Object.keys(query[field])[0];
		this.checkKey(key);
		this.checkInput(key, query[field][key]);
		if (QueryValidator.FIELDS.get(field) === "string") {
			if (!this.keyInList(key, this.S_FIELDS)) {
				throw new InsightError(field + " must take a string field");
			}
			if (typeof (query.IS as any)[key] === "string" && (query.IS as any)[key].includes("*")) {
				this.checkWildcard((query.IS as any)[key]);
			}
		} else if (QueryValidator.FIELDS.get(field) === "number") {
			if (!this.keyInList(key, this.M_FIELDS)) {
				throw new InsightError(field + " must take a number field");
			}
		}
	}

	private checkArrayField(query: any, field: string): void {
		if (!(Array.isArray(query[field]) && query[field].every((item) => typeof item === "object"))) {
			throw new InsightError(field + " missing object array");
		}
		if (query[field].length <= 0) {
			throw new InsightError(field + " array must have at least one Object");
		}
		for (const key of query[field]) {
			// Calls on rest of the fields
			this.validateWhere(key);
		}
	}

	private isSingleKey(query: object): void {
		const key = Object.keys(query);
		if (key.length !== 1) {
			throw new InsightError("Too many keys at once");
		}
	}

	private checkKey(key: string): void {
		const arr = key.split("_");
		const invalid =
			this.id.length > key.length ||
			arr.length !== 2 ||
			!(this.id === arr[0] && (this.M_FIELDS.includes(arr[1]) || this.S_FIELDS.includes(arr[1])));
		if (invalid) {
			throw new InsightError("Invalid key");
		}
	}

	// Assumes is always ran after checkKey
	private checkInput(key: string, input: any): void {
		if (this.keyInList(key, this.M_FIELDS)) {
			if (!(typeof input === "number")) {
				throw new InsightError("Invalid key type (expects number)");
			}
		}
		if (this.keyInList(key, this.S_FIELDS)) {
			if (!(typeof input === "string")) {
				throw new InsightError("Invalid key type (expects string)");
			}
		}
	}

	// @param key is in the format id_key
	// Assumes is always ran after checkKey
	private keyInList(key: string, list: string[]): Boolean {
		const keyEnd = key.split("_", 2)[1];
		return list.includes(keyEnd);
	}

	// @param input must include "*"
	private checkWildcard(input: string): void {
		if (!(input[0] === "*" || input[input.length - 1] === "*")) {
			throw new InsightError("Invalid wildcard");
		}
	}
}
