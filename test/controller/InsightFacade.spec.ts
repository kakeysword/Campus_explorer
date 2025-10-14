import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");

		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	describe("AddDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		// Invalid content
		it("should reject with an invalid content (empty)", async function () {
			try {
				const badSections = await getContentFromArchives("empty.zip");
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an invalid content (no sections)", async function () {
			try {
				const badSections = await getContentFromArchives("noSections.zip");
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an invalid content (folder not courses)", async function () {
			try {
				const badSections = await getContentFromArchives("notCourses.zip");
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an invalid content (not zip)", async function () {
			try {
				const badSections = "invalid";
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		// Invalid ID
		it("should reject with an empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an id with underscore", async function () {
			try {
				await facade.addDataset("ubc_", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject id same as one in list", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an invalid content", async function () {
			try {
				const badSections = "invalid";
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		// Valid test case
		it("should not reject with all valid inputs", async function () {
			try {
				const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				expect(result).to.have.members(["ubc"]);
			} catch (err) {
				expect.fail("Should not have thrown!" + err);
			}
		});
	});

	describe("RemoveDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			await facade.addDataset("ubc1", sections, InsightDatasetKind.Sections);
		});

		it("should remove dataset with valid ID and in list", async function () {
			try {
				const result = await facade.removeDataset("ubc");
				expect(result).to.equal("ubc");
			} catch {
				expect.fail("Should not have thrown!");
			}
		});

		it("should reject dataset with valid ID and not in list", async function () {
			try {
				await facade.removeDataset("notInList");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
		});

		it("should reject dataset with invalid ID (empty)", async function () {
			try {
				await facade.removeDataset("");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject dataset with invalid ID (underscore)", async function () {
			try {
				await facade.removeDataset("ubc_");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject removing same dataset twice", async function () {
			try {
				await facade.removeDataset("ubc");
				await facade.removeDataset("ubc");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
		});
	});

	describe("ListDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			await facade.addDataset("ubc1", sections, InsightDatasetKind.Sections);
			await facade.addDataset("ubc2", sections, InsightDatasetKind.Sections);
		});

		it("should list datasets", async function () {
			try {
				const result = await facade.listDatasets();
				expect(result).to.have.length(3);
			} catch {
				expect.fail("Should not have thrown!");
			}
		});
	});

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[] = []; // dummy value before being reassigned
			try {
				result = await facade.performQuery(input);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}
				if (expected === "InsightError") {
					expect(err).to.be.instanceOf(InsightError);
				} else if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceOf(ResultTooLargeError);
				}
				return;
			}
			if (errorExpected) {
				expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
			}
			expect(result).to.deep.equal(expected);
			return;
		}

		before(async function () {
			facade = new InsightFacade();
			//
			// // Add the datasets to InsightFacade once.
			// // Will *fail* if there is a problem reading ANY dataset.
			// const loadDatasetPromises: Promise<string[]>[] = [
			// 	facade.addDataset("sections", sections, InsightDatasetKind.Sections),
			// ];
			//
			// try {
			// 	await Promise.all(loadDatasetPromises);
			// } catch (err) {
			// 	throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			// }
		});

		after(async function () {
			await clearDisk();
		});

		// Invalid query tests (OPTIONS)
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		it("[invalid/notObject.json] Not an object", checkQuery);
		it("[invalid/ColumnsEmptyArray.json] columns empty array", checkQuery);
		it("[invalid/InvalidOrderType.json] invalid order type", checkQuery);
		it("[invalid/OptionsMissingColumns.json] options missing columns", checkQuery);
		it("[invalid/OptionsNotObject.json] options not object", checkQuery);
		it("[invalid/OrderKeyNotInColumns.json] order key not in columns", checkQuery);
		it("[invalid/WhereNotObject.json] where not object", checkQuery);
		it("[invalid/MissingOptions.json] missing options", checkQuery);
		it("[invalid/ColumnsWrongType.json] columns wrong type", checkQuery);
		it("[invalid/InvalidKeyTypeColumns.json] invalid key type columns", checkQuery);
		it("[invalid/OrderMissingKey.json] missing order key", checkQuery);

		// Invalid query tests (WHERE)
		it("[invalid/invalidWildcard.json] Invalid wildcard in the middle", checkQuery);
		it("[invalid/ColumnsNotArray.json] columns not array", checkQuery);
		it("[invalid/InvalidKeyType.json] invalid key type", checkQuery);
		it("[invalid/InvalidKeyTypeIs.json] invalid key type IS", checkQuery);
		it("[invalid/OrEmptyArray.json] or empty array", checkQuery);
		it("[invalid/AndNotObject.json] and not object", checkQuery);
		it("[invalid/invalidKeyTypeInIS.json] invalid key type is", checkQuery);
		it("[invalid/invalidKeyTypeInGT.json] invalid key type is", checkQuery);

		//Invalid query tests (General)
		// it("[invalid/tooManyEntries.json] Too many entries", checkQuery);
		it("[invalid/multipleDatasets.json] Multiple datasets", checkQuery);

		// Valid query tests
		// it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		// it("[valid/validWildcard.json] Valid wildcard", checkQuery);
		// it("[valid/ebnfLogic(And).json] ebnf and", checkQuery);
		// it("[valid/ebnfLogic(Equal).json] ebnf equal", checkQuery);
		// it("[valid/ebnfLogic(GreaterThan).json] ebnf greater than", checkQuery);
		// it("[valid/ebnfLogic(LessThan).json] ebnf less than", checkQuery);
		// it("[valid/ebnfLogic(OrAnd).json] ebnf or and", checkQuery);
		// it("[valid/complicatedQuery.json] complicated query", checkQuery);

		//temp tests
		it("valid query", async function () {
			try {
				const results = await facade.performQuery({
					WHERE: {
						LT: {
							sections_avg: 70,
						},
					},
					OPTIONS: {
						COLUMNS: ["sections_dept", "sections_avg", "sections_instructor", "sections_year", "sections_pass"],
						ORDER: "sections_avg",
					},
				});
				expect(results).to.deep.equal([
					{
						sections_dept: "cda",
						sections_avg: 10,
						sections_instructor: "will",
						sections_year: 2011,
						sections_pass: 55,
					},
					{
						sections_dept: "abb",
						sections_avg: 55,
						sections_instructor: "molly",
						sections_year: 2025,
						sections_pass: 55,
					},
				]);
			} catch (err) {
				expect.fail("Should not have thrown!" + err);
			}
		});
	});
});
