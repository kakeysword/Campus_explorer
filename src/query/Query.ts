export default abstract class Query {
	protected static BASE_FIELDS: string[] = ["IS", "EQ", "GT", "LT"];
	protected static FIELDS: Map<string, string> = new Map<string, string>([
		["IS", "string"],
		["EQ", "number"],
		["GT", "number"],
		["LT", "number"],
	]);
	protected static MAX_QUERY_RESULT_SIZE = 5000;

	protected constructor() {}
}
