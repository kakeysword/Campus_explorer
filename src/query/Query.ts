export default abstract class Query {
	protected static BASE_FIELDS: string[] = ["IS", "EQ", "GT", "LT"];
	protected static FIELDS: Map<string, string> = new Map<string, string>([
		["IS", "string"],
		["EQ", "number"],
		["GT", "number"],
		["LT", "number"],
	]);
	protected static MAX_QUERY_RESULT_SIZE = 5000;
	protected static SECTS_M_FIELDS = ["year", "avg", "pass", "fail", "audit"];
	protected static SECTS_S_FIELDS = ["uuid", "id", "title", "instructor", "dept"];
	protected static ROOMS_M_FIELDS = ["lat", "lon", "seats"];
	protected static ROOMS_S_FIELDS = ["fullname", "shortname", "number", "name", "address", "type", "furniture", "href"];
	protected constructor() {}
}
