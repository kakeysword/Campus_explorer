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
import fs from "fs-extra";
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
	let rooms: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("oneEntry.zip");
		rooms = await getContentFromArchives("campus.zip");
		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	describe("AddDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		// Invalid content
		it("(sections) should reject with an invalid content (empty)", async function () {
			try {
				const badSections = await getContentFromArchives("empty.zip");
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("(rooms) should reject with an invalid content (empty)", async function () {
			try {
				const badSections = await getContentFromArchives("empty.zip");
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Rooms);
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
		it("(sections) should reject with an empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("(rooms) should reject with an empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Rooms);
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
		it("should reject with an id with underscore (rooms)", async function () {
			try {
				await facade.addDataset("ubc_", sections, InsightDatasetKind.Rooms);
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
		it("should reject id same as one in list (rooms)", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Rooms);
				await facade.addDataset("ubc", sections, InsightDatasetKind.Rooms);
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

		it("should reject with an invalid content (rooms)", async function () {
			try {
				const badSections = "invalid";
				await facade.addDataset("ubc", badSections, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should accept with an InsightDatasetKind.Rooms", async function () {
			try {
				const smallDataset = await getContentFromArchives("campus.zip");
				const result = await facade.addDataset("ubcRooms", smallDataset, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["ubcRooms"]);
			} catch (err) {
				expect.fail(`Should not have thrown! ${err}`);
			}
		});
		it("should reject with an sections not in result key", async function () {
			try {
				const notInResult = await getContentFromArchives("sectionsNotInResult.zip");
				await facade.addDataset("ubc", notInResult, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should reject with invalid JSON format", async function () {
			try {
				const invalidJSON = await getContentFromArchives("invalidJSONFormat.zip");
				await facade.addDataset("ubc", invalidJSON, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		// Rooms dataset tests
		it("should reject with mismatched dataset and kind", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should accept with at least one valid section", async function () {
			try {
				const oneFileNotJSON = await getContentFromArchives("oneFileNotJSON.zip");
				const result = await facade.addDataset("ubc", oneFileNotJSON, InsightDatasetKind.Sections);
				expect(result).to.have.members(["ubc"]);
			} catch (err) {
				expect.fail(`Should not have thrown! ${err}`);
			}
		});

		it("should accept with at least one valid building file", async function () {
			try {
				const oneFileNotJSON = await getContentFromArchives("onlyOneBuildingFile.zip");
				const result = await facade.addDataset("ubc", oneFileNotJSON, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["ubc"]);
			} catch (err) {
				expect.fail(`Should not have thrown! ${err}`);
			}
		});
		it("should reject with same id but different kind", async function () {
			try {
				const oneEntry = await getContentFromArchives("oneEntry.zip");
				await facade.addDataset("ubc", oneEntry, InsightDatasetKind.Sections);
				const oneBuilding = await getContentFromArchives("onlyOneBuildingFile.zip");
				await facade.addDataset("ubc", oneBuilding, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should reject with no building files", async function () {
			try {
				const indexMissing = await getContentFromArchives("noBuildingFiles.zip");
				await facade.addDataset("ubc", indexMissing, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with index.htm file missing", async function () {
			try {
				const indexMissing = await getContentFromArchives("indexMissing.zip");
				await facade.addDataset("ubc", indexMissing, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should reject with missing campus root folder", async function () {
			try {
				const onlyIndex = await getContentFromArchives("onlyIndex.zip");
				await facade.addDataset("ubc", onlyIndex, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should reject with an empty Index.htm (rooms)", async function () {
			try {
				const badRooms = await getContentFromArchives("emptyIndexFile.zip");
				await facade.addDataset("ubc", badRooms, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should reject with invalid HTML (rooms)", async function () {
			try {
				const badRooms = await getContentFromArchives("invalidHTML.zip");
				await facade.addDataset("ubc", badRooms, InsightDatasetKind.Rooms);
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

		it("(sections) should remove dataset with valid ID and in list", async function () {
			try {
				let files = await fs.readdir("./data");
				expect(files).to.have.length(2);
				const result = await facade.removeDataset("ubc");
				files = await fs.readdir("./data");
				expect(files).to.have.length(1);
				expect(result).to.equal("ubc");
			} catch (err) {
				expect.fail(`Should not have thrown! ${err}`);
			}
		});
		it("should remove dataset with new instance of InsightFacade (persistence)", async function () {
			try {
				const newIF = new InsightFacade();
				let files = await fs.readdir("./data");
				expect(files).to.have.length(2);
				const result = await newIF.removeDataset("ubc");
				files = await fs.readdir("./data");
				expect(files).to.have.length(1);
				expect(result).to.equal("ubc");
			} catch (err) {
				expect.fail(`Should not have thrown! ${err}`);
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
			await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);
		});

		it("should list datasets", async function () {
			try {
				const result = await facade.listDatasets();
				expect(result).to.have.length(4);
			} catch {
				expect.fail("Should not have thrown!");
			}
		});

		it("should list datasets on disk with new InsightFacade (persistence)", async function () {
			try {
				const newFacade = new InsightFacade();
				const result = await newFacade.listDatasets();
				expect(result).to.have.length(4);
			} catch {
				expect.fail("Should not have thrown!");
			}
		});
		it("should return empty list with no datasets", async function () {
			try {
				let result = await facade.listDatasets();
				expect(result).to.have.length(4);
				await facade.removeDataset("ubc");
				await facade.removeDataset("ubc1");
				await facade.removeDataset("ubc2");
				await facade.removeDataset("rooms");
				result = await facade.listDatasets();
				expect(result).to.have.length(0);
			} catch {
				expect.fail("Should not have thrown!");
			}
		});
		it("should have correct dataset attributes", async function () {
			try {
				const result = await facade.listDatasets();
				expect(result).to.have.length(4);
				expect(result).to.deep.equal([
					{
						id: "ubc",
						kind: InsightDatasetKind.Sections,
						numRows: 2,
					},
					{
						id: "ubc1",
						kind: InsightDatasetKind.Sections,
						numRows: 2,
					},
					{
						id: "ubc2",
						kind: InsightDatasetKind.Sections,
						numRows: 2,
					},
					{
						id: "rooms",
						kind: InsightDatasetKind.Rooms,
						numRows: 364,
					},
				]);
			} catch {
				expect.fail("Should not have thrown!");
			}
		});
	});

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
	describe("PerformQueryValidator", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */

		before(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		after(async function () {
			await clearDisk();
		});

		// Invalid query tests (Initial)
		it("[invalid/notObject.json] Not an object", checkQuery);
		it("[invalid/queryMissing.json] Query missing", checkQuery);
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		it("[invalid/excessKeys.json] Excess keys", checkQuery);

		// Invalid query tests (TRANSFORMATIONS)
		it("[invalid/transformationsMissingAPPLY.json] missing APPLY key", checkQuery);
		it("[invalid/transformationsMissingGROUP.json] missing GROUP key", checkQuery);
		it("[invalid/extraKeysInTRANSFORMATIONS.json] Extra keys TRANSFORMATION", checkQuery);
		it("[invalid/gROUPEmptyArray.json] Empty GROUP array", checkQuery);
		it("[invalid/gROUPIsNull.json] Null GROUP value", checkQuery);
		it("[invalid/gROUPNotArray.json] GROUP value not array", checkQuery);
		it("[invalid/groupArrayNotString.json] GROUP array not string", checkQuery);
		it("[invalid/applyArrayNotObject.json] APPLY array not object", checkQuery);
		it("[invalid/applyNotArray.json] APPLY not array", checkQuery);
		it("[invalid/applyRuleBodyMustBeObject.json] APPLY rule body not object", checkQuery);
		it("[invalid/duplicateApplyKey.json] duplicate APPLY rule key", checkQuery);
		it("[invalid/aPPLYRuleNull.json] APPLY run null", checkQuery);
		it("[invalid/invalidApplyRuleKeyType.json] Invalid APPLY rule key type", checkQuery);
		it("[invalid/invalidApplyRuleTargetKey.json] Invalid APPLY rule target key", checkQuery);
		it("[invalid/invalidApplyToken.json] Invalid APPLY token", checkQuery);
		it("[invalid/aPPLYRuleKeyContainsUnderscore.json] APPLY rule key contains underscore", checkQuery);

		// Invalid query tests (OPTIONS)
		it("[invalid/MissingOptions.json] missing OPTIONS key", checkQuery);
		it("[invalid/missingOptionsValue.json] missing OPTIONS value", checkQuery);
		it("[invalid/OptionsNotObject.json] OPTIONS not object", checkQuery);
		it("[invalid/OptionsMissingColumns.json] OPTIONS missing COLUMNS", checkQuery);
		it("[invalid/ColumnsNotArray.json] COLUMNS not array", checkQuery);
		it("[invalid/ColumnsEmptyArray.json] COLUMNS empty array", checkQuery);
		it("[invalid/ColumnsWrongType.json] COLUMNS wrong type", checkQuery);
		it("[invalid/InvalidKeyTypeColumns.json] invalid key type COLUMNS", checkQuery);
		it("[invalid/columnsKeyNotInGroupOrApplyKeys.json] COLUMNS key not in GROUP/APPLY", checkQuery);

		// Invalid query tests (ORDER)
		it("[invalid/InvalidOrderType.json] invalid ORDER type", checkQuery);
		it("[invalid/OrderKeyNotInColumns.json] ORDER key not in COLUMNS", checkQuery);
		it("[invalid/OrderMissingKey.json] Missing ORDER value", checkQuery);
		it("[invalid/emptyOrderObject.json] Empty ORDER Object", checkQuery);
		it("[invalid/excessOrderKeys.json] Excess ORDER keys", checkQuery);
		it("[invalid/emptyOrderKeysArray.json] Empty ORDER keys array", checkQuery);
		it("[invalid/missingOrderDir.json] Missing ORDER dir", checkQuery);
		it("[invalid/missingOrderKeys.json] Missing ORDER keys", checkQuery);
		it("[invalid/orderKeysNotInColumns.json] ORDER keys not in columns", checkQuery);
		it("[invalid/invalidORDERDirection.json] invalid ORDER direction", checkQuery);
		it("[invalid/oRDERKeysNotArray.json] ORDER keys not array", checkQuery);

		// Invalid query tests (WHERE)
		it("[invalid/WhereNotObject.json] WHERE not object", checkQuery);
		it("[invalid/moreThanOneKey.json] more than one key", checkQuery);
		it("[invalid/OrEmptyArray.json] OR empty array", checkQuery);
		it("[invalid/AndNotObject.json] AND not object", checkQuery);
		it("[invalid/IsInputNotObject.json] IS invalid input not object", checkQuery);
		it("[invalid/NotInputNotObject.json] NOT invalid input not object", checkQuery);
		it("[invalid/invalidWildcard.json] Invalid wildcard in the middle", checkQuery);
		it("[invalid/InvalidKeyType.json] invalid key name", checkQuery);
		it("[invalid/InvalidValueTypeString.json] invalid value type string", checkQuery);
		it("[invalid/InvalidValueTypeNumber.json] invalid value type number", checkQuery);
		it("[invalid/invalidKeyTypeInIS.json] invalid key type IS", checkQuery);
		it("[invalid/invalidKeyTypeInGT.json] invalid key type GT", checkQuery);

		// Invalid query tests (General)
		it("[invalid/multipleDatasets.json] Multiple datasets", checkQuery);
		it("[invalid/notInList.json] ID not in list", checkQuery);
	});

	describe("PerformQuerySections", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */

		before(async function () {
			await clearDisk();
			sections = await getContentFromArchives("pair.zip");
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			await facade.listDatasets(); // just to initialize the data directory
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});
		//Invalid Query
		it("[invalid/tooManyEntries.json] Too many entries", checkQuery);
		// Valid query tests
		// it("[valid/UPDATEDValidOrderButSwitched.json] valid but order and where is switched", checkQuery);
		// it("[valid/updatedEbnfLogic(Equal).json] ebnf equal", checkQuery);
		// it("[valid/updatedEbnfLogic(GreaterThan).json] ebnf greater than", checkQuery);
		// it("[valid/updatedEbnfLogic(LessThan).json] ebnf less than", checkQuery);
		// it("[valid/updatedEbnfLogic(OrAnd).json] ebnf or and", checkQuery);
		it("[valid/updatedSmallComplicatedValidQuery.json] small complicated query", checkQuery);
		it("[valid/validDownOrderWithTieBreak.json] DOWN order with tie break", checkQuery);
		// it("[valid/tieBreakWithUp.json] UP order with tiebreak", checkQuery);
		// it("[valid/noOrder.json] no order", checkQuery);
	});

	describe("PerformQueryRoomsAndTransformations", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		before(async function () {
			await clearDisk();
			sections = await getContentFromArchives("pair.zip");
			rooms = await getContentFromArchives("campus.zip");
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			await facade.listDatasets(); // just to initialize the data directory
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
				facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Valid transformations
		// it("[valid/simpleValidTransformations.json] simple transformations avg", checkQuery);
		// it("[valid/simpleValidTransformations(EmptyApply).json] simple transformations with empty apply", checkQuery);
		// it("[valid/simpleTransformations(Max).json] simple transformations max", checkQuery);
		// it("[valid/simpleTransformations(Min).json] simple min", checkQuery);
		// it("[valid/simpleTransformations(Sum).json] simple transformations sum", checkQuery);
		// it("[valid/simpleTransformations(CountNumber).json] simple transformations count number", checkQuery);
		// it("[valid/simpleTransformations(CountString).json] simple transformations count string", checkQuery);
		// it("[valid/simpleTransformations(NotAllGroup).json] transform but columns only have some of group", checkQuery);
		// it("[valid/simpleTransformations(MultipleApplyRules).json] simple transformations multiple rules", checkQuery);

		// Valid rooms
		it("[valid/validRooms.json] valid rooms", checkQuery);
		it("[valid/roomsWithAllKeys.json] valid rooms with all keys", checkQuery);
		it("[valid/orderTieBreakerAllTheSame.json] order tie breaks all the same", checkQuery);

		//SUM
		// it("[valid/allSectionsSum.json] all sections sum", checkQuery);
		it("[valid/allRoomsSum.json] all rooms sum", checkQuery);
		it("[valid/defaultRooms.json] rooms with no query and all keys", checkQuery);

		// Long tests
		// it("[invalid/sectionsNoWhereTooManyGroups.json] no Where too many transformation results", checkQuery);
		// it("[valid/noWhereAllSum.json] no where all sum", checkQuery);
		// it("[valid/bigTransformationsQuery(Sum).json] big query sum", checkQuery);
		// it("[valid/bigTransformationsQuery(Sum).json] big query avg", checkQuery);
	});
});
