import { strict as assert } from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Element, xml2js } from "xml-js";
import { convertIfcToOtxml } from "../src/IfcToOtxml";
import { convertIfcFiles } from "../src/ConvertIfc";
import { angleContour, fixture } from "./fixtures/TowerIfc";
import { convertIfcToCommonData } from "../src/IfcToCommonData";
import { convertIfcToCommonDataFiles } from "../src/ConvertIfcToCommonData";
import { CatalogRequest, MountSectionCatalogOptions, mountSectionCatalogOptions, resolveMountSections } from "../src/MountSectionCatalog";
import { Point3d } from "@itwin/core-geometry";
import { mountPipeEndpoints } from "../src/ifc/geometry/MountPipeEndpoints";
import { stepText } from "../src/ifc/StepParser";

function all(node: Element, name: string): Element[] {
    const found = node.name === name ? [node] : [];
    return found.concat(...(node.elements || []).map((child) => all(child, name)));
}

function monopoleFixture(): string {
    const input = fixture("solid");
    const tower = /^#(\d+)=IFCBUILDING\('tower'/m.exec(input)![1];
    const panel = /^#(\d+)=IFCBUILDINGSTOREY\('panel'/m.exec(input)![1];
    return input.replace("IFCTEXT('SelfSupported')", "IFCTEXT('Monopole')")
        .replace(new RegExp(`^#\\d+=IFCRELNESTS\\('nest',\\$,\\$,\\$,#${tower},\\(#${panel}\\)\\);\\r?\\n`, "m"), "")
        .replace(/\r?\nENDSEC;\r?\nEND-ISO/, `
#9000=IFCBUILDINGELEMENTPART('base',$,'Base',$,$,$,$,$);
#9001=IFCBUILDINGSTOREY('pole',$,'Pole 1',$,$,$,$,$,.ELEMENT.,$);
#9002=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('BaseStructure'),$);
#9003=IFCPROPERTYSET('baseprops',$,'[OpenTower].[Base]',$,(#9002));
#9004=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9000),#9003);
#9005=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('Pole'),$);
#9006=IFCPROPERTYSINGLEVALUE('Pole ID',$,IFCINTEGER(1),$);
#9007=IFCPROPERTYSINGLEVALUE('User Label',$,IFCTEXT('Pole 1'),$);
#9008=IFCPROPERTYSINGLEVALUE('StartPoint',$,IFCTEXT('0,30,0'),$);
#9009=IFCPROPERTYSINGLEVALUE('EndPoint',$,IFCTEXT('0,0,0'),$);
#9010=IFCPROPERTYSINGLEVALUE('Length of the Section',$,IFCREAL(98.68),$);
#9011=IFCPROPERTYSINGLEVALUE('Thickness of Pole',$,IFCREAL(0.02),$);
#9012=IFCPROPERTYSINGLEVALUE('SectionProfile of Pole',$,IFCTEXT('TT508'),$);
#9013=IFCPROPERTYSET('poleprops',$,'[OpenTower].[Pole]',$,(#9005,#9006,#9007,#9008,#9009,#9010,#9011,#9012));
#9014=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9001),#9013);
#9015=IFCRELNESTS('nest',$,$,$,#${tower},(#9000));
#9016=IFCRELNESTS('nest',$,$,$,#9000,(#9001));
#9017=IFCRELAGGREGATES('aggregate',$,$,$,#9000,(#9001));
#9018=IFCBUILDINGELEMENTPART('mount',$,'Mount',$,$,$,$,$);
#9019=IFCRELNESTS('nest',$,$,$,#9001,(#9018));
#9020=IFCBUILDINGELEMENTPART('rad',$,'RadCenter',$,$,$,$,$);
#9021=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('RadCenter'),$);
#9022=IFCPROPERTYSINGLEVALUE('Elevation',$,IFCTEXT('94.55'),$);
#9023=IFCPROPERTYSINGLEVALUE('Operator',$,IFCTEXT('-'),$);
#9024=IFCPROPERTYSET('radprops',$,'[OpenTower].[RadCenter]',$,(#9021,#9022,#9023));
#9025=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9020),#9024);
#9026=IFCRELNESTS('nest',$,$,$,#${tower},(#9020));
ENDSEC;
END-ISO`);
}

function mountFixture(input = fixture(), type = "SectorFrame"): string {
    const tower = /^#(\d+)=IFCBUILDING\('tower'/m.exec(input)![1];
    return input.replace(/\r?\nENDSEC;\r?\nEND-ISO/, `
#9200=IFCBUILDINGSTOREY('rad',$,'RadCenter',$,$,$,$,$,.ELEMENT.,$);
#9201=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('RadCenter'),$);
#9202=IFCPROPERTYSET('props',$,'[OpenTower].[RadCenter]',$,(#9201));
#9203=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9200),#9202);
#9204=IFCRELNESTS('nest',$,$,$,#${tower},(#9200));
#9210=IFCSPACE('mount',$,'Mount_1',$,$,$,$,$,.ELEMENT.,.NOTDEFINED.,$);
#9211=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('Mount'),$);
#9212=IFCPROPERTYSINGLEVALUE('MountID',$,IFCREAL(1.),$);
#9213=IFCPROPERTYSINGLEVALUE('Label',$,IFCTEXT('Mount label'),$);
#9214=IFCPROPERTYSINGLEVALUE('Type',$,IFCTEXT('${type}'),$);
#9215=IFCPROPERTYSINGLEVALUE('Elevation',$,IFCREAL(100.),$);
#9216=IFCPROPERTYSINGLEVALUE('Stand',$,IFCREAL(3.45),$);
#9217=IFCPROPERTYSINGLEVALUE('Facerotation',$,IFCREAL(22.903),$);
#9218=IFCPROPERTYSET('props',$,'[OpenTower].[Mount]',$,(#9211,#9212,#9213,#9214,#9215,#9216,#9217));
#9219=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9210),#9218);
#9220=IFCRELNESTS('nest',$,$,$,#9200,(#9210));
#9221=IFCRELAGGREGATES('aggregate',$,$,$,#9200,(#9210));
#9230=IFCBUILDINGELEMENTPART('members',$,'MountMembers',$,$,$,$,$);
#9231=IFCRELNESTS('nest',$,$,$,#9210,(#9230));
#9240=IFCMEMBER('member',$,'Member_1',$,$,$,$,$);
#9241=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('MountMember'),$);
#9242=IFCPROPERTYSINGLEVALUE('Start Point',$,IFCTEXT('0,1,-1'),$);
#9243=IFCPROPERTYSINGLEVALUE('End Point',$,IFCTEXT('1,2,3'),$);
#9244=IFCPROPERTYSINGLEVALUE('Section',$,IFCTEXT('Pipe_2.38_1.02'),$);
#9245=IFCPROPERTYSINGLEVALUE('SectionName',$,IFCTEXT('Pipe 2STD'),$);
#9246=IFCPROPERTYSINGLEVALUE('MaterialName',$,IFCTEXT('A36'),$);
#9247=IFCPROPERTYSINGLEVALUE('BetaAngle',$,IFCTEXT('45'),$);
#9248=IFCPROPERTYSINGLEVALUE('Type',$,IFCTEXT('Tieback'),$);
#9249=IFCPROPERTYSET('props',$,'[OpenTower].[MountMember]',$,(#9241,#9242,#9243,#9244,#9245,#9246,#9247,#9248));
#9250=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9240),#9249);
#9251=IFCRELNESTS('nest',$,$,$,#9230,(#9240));
ENDSEC;
END-ISO`);
}

function mountPipeFixture(input = mountFixture(fixture("tube"))): string {
    const beam = /^#\d+=IFCBEAM\([^,]+,\$,[^,]+,\$,\$,(#\d+),(#\d+),\$\);/m.exec(input);
    if (!beam) throw new Error("Missing fixture beam geometry.");
    return input.replace(/\r?\nENDSEC;\r?\nEND-ISO/, `
#9300=IFCELEMENTASSEMBLY('pipes',$,'MountPipes',$,$,$,$,$,$,$);
#9301=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('MountPipes'),$);
#9302=IFCPROPERTYSET('props',$,'[OpenTower].[MountPipes]',$,(#9301));
#9303=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9300),#9302);
#9304=IFCRELCONTAINEDINSPATIALSTRUCTURE('contained',$,$,$,(#9300),#9210);
#9310=IFCMEMBER('pipe',$,'MountPipe_4',$,$,${beam[1]},${beam[2]},$);
#9311=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCTEXT('MountPipe'),$);
#9312=IFCPROPERTYSINGLEVALUE('MountPipePropertyID',$,IFCTEXT('4'),$);
#9313=IFCPROPERTYSINGLEVALUE('MountRefId',$,IFCREAL(1.),$);
#9314=IFCPROPERTYSINGLEVALUE('Label',$,IFCTEXT('Pipe2STD'),$);
#9315=IFCPROPERTYSINGLEVALUE('OuterDia',$,IFCREAL(2.375),$);
#9316=IFCPROPERTYSINGLEVALUE('Thickness',$,IFCREAL(0.154),$);
#9317=IFCPROPERTYSINGLEVALUE('Roll',$,IFCREAL(0.),$);
#9318=IFCPROPERTYSINGLEVALUE('TopElevation',$,IFCTEXT('6.56'),$);
#9319=IFCPROPERTYSINGLEVALUE('BottomElevation',$,IFCTEXT('3.28'),$);
#9320=IFCPROPERTYSET('props',$,'[OpenTower].[MountPipe]',$,(#9311,#9312,#9313,#9314,#9315,#9316,#9317,#9318,#9319));
#9321=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9310),#9320);
#9322=IFCRELNESTS('nest',$,$,$,#9300,(#9310));
ENDSEC;
END-ISO`);
}

describe("OpenTower IFC to OTXML", () => {
    it("decodes STEP single-byte escapes in IFC property names", () => {
        assert.equal(stepText("'Roll (\\X\\B0)'"), "Roll (\u00b0)");
        assert.throws(() => stepText("'bad \\X\\ZZ'"), /Unsupported STEP string escape/);
    });

    it("extracts MountPipe properties and calculated transformed endpoints for spatially contained pipes", () => {
        const ifc = mountPipeFixture();
        const { data, warnings } = convertIfcToCommonData(ifc, "pipe.ifc");
        assert.equal(data.mountPipes!.length, 1);
        const pipe = data.mountPipes![0];
        assert.equal(pipe.id, "4");
        assert.equal(pipe.mountId, "1");
        assert.equal(pipe.outerDiameter, 2.375);
        assert.equal(pipe.thickness, 0.154);
        assert.equal(pipe.roll, 0);
        assert.equal(pipe.sourceIfcId, "9310");
        const member = data.members.find((entry) => entry.id === pipe.members[0])!;
        assert.equal(member.sourceKind, "mountPipe");
        const start = data.nodes.find((node) => node.id === member.startNodeId)!;
        const end = data.nodes.find((node) => node.id === member.endNodeId)!;
        for (const [actual, expected] of [[start.x, 1], [start.y, 1], [start.z, 1], [end.x, 1], [end.y, 2], [end.z, 1]]) {
            assert(Math.abs(actual - expected) < 1e-6, `Expected ${expected}, got ${actual}; start=${JSON.stringify(start)}, end=${JSON.stringify(end)}`);
        }
        assert(warnings.some((warning) => warning.includes("calculated from transformed IFC mesh")));
        assert.throws(() => convertIfcToCommonData(mountPipeFixture().replace("IFCREAL(1.),$);", "IFCREAL(9.),$);"), "bad.ifc"), /MountRefId|Duplicate|hierarchy/);
    });

    it("derives tilted pipe endpoints and rejects geometry without identifiable caps", () => {
        const direction = [0.6, 0, 0.8];
        const vertices = [0, 2].map((distance) => Array.from({ length: 8 }, (_, index) => {
            const angle = index * Math.PI / 4;
            return Point3d.create(3 + distance * direction[0] + 0.08 * Math.cos(angle) * 0.8,
                4 + 0.08 * Math.sin(angle), 5 + distance * direction[2] - 0.08 * Math.cos(angle) * 0.6);
        }));
        const [start, end] = mountPipeEndpoints(vertices);
        assert(start.distance(Point3d.create(3, 4, 5)) < 1e-6);
        assert(end.distance(Point3d.create(4.2, 4, 6.6)) < 1e-6);
        assert.throws(() => mountPipeEndpoints([[Point3d.create(0, 0, 0)]]), /too few/);
    });

    it("reports missing MountPipe mesh endpoints and rejects invalid parent links", () => {
        const ifc = mountPipeFixture();
        const missing = ifc.replace(/(#9310=IFCMEMBER\('pipe',\$,'MountPipe_4',\$,\$,#\d+,)#\d+(,\$\);)/, "$1$$$2");
        const { data } = convertIfcToCommonData(missing, "missing-pipe-mesh.ifc");
        const member = data.members.find((entry) => entry.id === "9310")!;
        assert.equal(member.startNodeId, undefined);
        assert.equal(member.endNodeId, undefined);
        assert(member.extractionIssues!.some((issue) => issue.includes("endpoints could not be calculated")));
        assert.throws(() => convertIfcToCommonData(ifc.replace("(#9300),#9210", "(#9300),#9200"), "orphan-pipe.ifc"), /no Mount ancestor or spatial container/);
    });

    it("resolves mount sections from catalog APIs, caches lookups and preserves IFC geometry", async () => {
        const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
        const mount = data.mounts![0];
        mount.manufacturer = 'Maker "quoted"';
        mount.modelName = "Model";
        const member = data.members.find((entry) => entry.id === mount.members[0])!;
        data.members.push({ ...member, id: "another-mount-member" });
        data.mounts!.push({ ...mount, id: "2", members: ["another-mount-member"] });
        const originalSections = JSON.stringify(data.sections);
        const originalNodes = JSON.stringify(data.nodes);
        const calls: string[] = [];
        const options: MountSectionCatalogOptions = {
            bffUrl: "https://catalog.example/graphql", sectionsUrl: "https://sections.example/sections", accessToken: "test-token",
            request: async (url, body, token) => {
                calls.push(url);
                if (url === "https://catalog.example/graphql") {
                    assert.equal(token, "test-token");
                    assert((body as { query: string }).query.includes('mountType: "sectorframe"'));
                    assert((body as { query: string }).query.includes(JSON.stringify(mount.manufacturer)));
                    return { data: { retrieveMountCatalogSharedAccessKey: { fileSharedAccessService: "https://download.example/mount" } } };
                }
                if (url === "https://download.example/mount") {
                    assert.equal(token, undefined);
                    return { SectionDetails: [{ SectionName: "Pipe 2STD", ShapeName: "Pipe#Standard#AISC14-PIPE" }] };
                }
                assert.equal(url, "https://sections.example/sections");
                assert.equal(token, "test-token");
                assert.deepEqual(body, [{ tableName: "RoundHSSPipeSection", designation: "Pipe 2STD" }]);
                return [{ tableName: "RoundHSSPipeSection", designation: "Pipe 2STD", results: [{ data: { OD: "2.375", ID: "2.067", A: "1.07" } }] }];
            },
        };
        const warnings = await resolveMountSections(data, options);
        assert.equal(calls.length, 3);
        assert.equal(JSON.stringify(data.nodes), originalNodes);
        assert.equal(JSON.stringify(data.sections.slice(0, -1)), originalSections);
        const section = data.sections[data.sections.length - 1];
        assert.equal(section.shape, "PIPE");
        assert.deepEqual(section.dimensions, { OuterDiameter: 2.375, InnerDiameter: 2.067 });
        assert.equal(member.sectionId, section.id);
        assert.equal(data.members[data.members.length - 1].sectionId, section.id);
        assert.equal(member.sectionName, "Pipe 2STD");
        assert.equal(member.extractionIssues, undefined);
        assert(warnings.some((warning) => warning.includes("Resolved 2 mount member")));
        assert(!data.notes!.some((note) => note.includes("mount member sections are not normalized")));
    });

    it("ports catalog shape/dimension mappings and normalizes X. designations", async () => {
        const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
        const original = data.members.find((entry) => entry.id === "9240")!;
        const specs = [
            { name: "FB 1/2x10", shape: "FlatBar_10_0.5", table: "PlateSection", raw: { ZD: 10, YD: 0.5 }, expected: { Width: 10, Depth: 0.5, Thickness: 10 } },
            { name: "HSS4X4X.25", shape: "HSSRect_4", table: "RectangularHSSTubeSection", raw: { tnom: 0.25, b: 4, ht: 4 }, expected: { Tnom: 0.25, Width: 4, Depth: 4 } },
            { name: "C6", shape: "Channel_6", table: "ChannelSection", raw: { d: 6, bf: 2, tf: 0.3, tw: 0.2 }, expected: { Depth: 6, Width: 2, FlangeThickness: 0.3, WebThickness: 0.2, FlangeWidth: 0 } },
            { name: "W8", shape: "W_8", table: "W_M_S_HP_Section", raw: { d: 8, bf: 6, tf: 0.4, tw: 0.3 }, expected: { Depth: 8, FlangeWidth: 6, FlangeThickness: 0.4, WebThickness: 0.3 } },
            { name: "L2", shape: "L_2", table: "SingleAngleSection", raw: { D: 2, B: 2, T: 0.25 }, expected: { Depth: 2, Width: 2, Thickness: 0.25 } },
        ];
        data.mounts![0].members = [];
        data.members = data.members.filter((member) => member.id !== original.id);
        for (const [index, spec] of specs.entries()) {
            const id = `mapped-${index}`;
            data.members.push({ ...original, id, sectionName: spec.name, sectionProfile: spec.shape });
            data.mounts![0].members.push(id);
        }
        const request: CatalogRequest = async (_url, body) => {
            const queries = body as Array<{ tableName: string; designation: string }>;
            assert.equal(queries.length, specs.length);
            assert.equal(queries[1].designation, "HSS4X4X0.25");
            return queries.map((query, index) => {
                assert.equal(query.tableName, specs[index].table);
                return { ...query, results: [{ data: specs[index].raw }] };
            });
        };
        await resolveMountSections(data, { bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example",
            accessToken: "test-token", request });
        for (const [index, spec] of specs.entries()) {
            const member = data.members.find((entry) => entry.id === `mapped-${index}`)!;
            assert.deepEqual(data.sections.find((section) => section.id === member.sectionId)!.dimensions, spec.expected);
        }
    });

    it("records legacy RB1 and default-pipe substitutions without claiming IFC geometry", async () => {
        for (const rigid of [true, false]) {
            const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
            const member = data.members.find((entry) => entry.id === "9240")!;
            if (rigid) { member.sectionName = "RIGID"; member.sectionProfile = "Custom#Standard#AISC14-CUSTOM-SHAPE"; }
            const warnings = await resolveMountSections(data, {
                bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
                defaultPipe: { outsideDiameter: 2.375, nominalThickness: 0.154 },
                request: async (_url, body) => {
                    const query = (body as Array<{ tableName: string; designation: string }>)[0];
                    if (rigid) assert.deepEqual(query, { tableName: "RodSection", designation: "RB1" });
                    return [{ ...query, results: rigid ? [{ data: { yd: 1 } }] : null }];
                },
            });
            const section = data.sections.find((entry) => entry.id === member.sectionId)!;
            assert.deepEqual(section.dimensions, rigid ? { Diameter: 1 } : { Radius: 1.1875, WallThickness: 0.154 });
            assert(member.extractionIssues!.some((issue) => issue.includes(rigid ? "RB1 substitution" : "Pipe2STD fallback")));
            assert(warnings.some((warning) => warning.includes(rigid ? "not recovered IFC geometry" : "assumed replacement")));
        }
    });

    it("handles omitted or empty section results without losing resolved assignments", async () => {
        for (const withFallback of [false, true]) {
            const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
            const original = data.members.find((member) => member.id === "9240")!;
            const mount = data.mounts![0];
            for (let index = 1; index < 18; index++) {
                const member = { ...original, id: `extra-${index}`, sectionName: `Pipe ${index}` };
                data.members.push(member);
                mount.members.push(member.id);
            }
            const received: Array<{ tableName: string; designation: string }> = [];
            const warnings = await resolveMountSections(data, {
                bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
                ...(withFallback ? { defaultPipe: { outsideDiameter: 2.375, nominalThickness: 0.154 } } : {}),
                request: async (_url, body) => {
                    const queries = body as Array<{ tableName: string; designation: string }>;
                    assert.equal(new Set(queries.map((query) => query.tableName)).size, queries.length);
                    received.push(...queries);
                    return queries.filter((query) => query.designation !== "Pipe 17").map((query) => ({
                        ...query, results: query.designation === "Pipe 1" ? [] : [{ data: { OD: 2.375, ID: 2.067 } }],
                    }));
                },
            });
            assert.equal(received.length, 18);
            assert(data.members.find((member) => member.id === "9240")!.sectionId);
            for (const id of ["extra-1", "extra-17"]) {
                const member = data.members.find((entry) => entry.id === id)!;
                assert.equal(member.sectionId !== undefined, withFallback);
                assert(member.extractionIssues!.some((issue) => issue.includes(withFallback ? "Pipe2STD fallback" : "section unresolved")));
            }
            assert(warnings.some((warning) => warning.includes("API omitted") && warning.includes("Pipe 17")));
            assert(warnings.some((warning) => warning.includes("found no results") && warning.includes("Pipe 1")));
            assert(warnings.some((warning) => warning.includes(withFallback ? "18 mount member section assignments" : "16 mount member section assignments")));
        }
    });

    it("leaves a member unresolved if only some matching catalog sections are returned", async () => {
        const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
        const mount = data.mounts![0];
        mount.manufacturer = "Maker";
        mount.modelName = "Model";
        const sectionQueries: Array<{ tableName: string; designation: string }> = [];
        const warnings = await resolveMountSections(data, {
            bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
            defaultPipe: { outsideDiameter: 2.375, nominalThickness: 0.154 },
            request: async (url, body) => {
                if (url === "https://catalog.example") return { data: { retrieveMountCatalogSharedAccessKey: { fileSharedAccessService: "https://download.example" } } };
                if (url === "https://download.example") return { SectionDetails: [
                    { SectionName: "Pipe 2STD", ShapeName: "PIPE" },
                    { SectionName: "PIPE 2STD", ShapeName: "ROUND" },
                ] };
                // Both catalog matches map to RoundHSSPipeSection, so each call carries one query.
                const queries = body as Array<{ tableName: string; designation: string }>;
                assert.equal(queries.length, 1);
                sectionQueries.push(...queries);
                return queries.filter((query) => query.designation === "Pipe 2STD").map((query) => ({ ...query, results: [{ data: { OD: 2.375, ID: 2.067 } }] }));
            },
        });
        assert.equal(sectionQueries.length, 2);
        const member = data.members.find((entry) => entry.id === "9240")!;
        assert(warnings.some((warning) => warning.includes("some matching catalog sections were not returned")));
        assert.equal(member.sectionId, undefined);
    });

    it("uses the first of multiple results as in the legacy section service", async () => {
        const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
        const warnings = await resolveMountSections(data, {
            bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
            request: async (_url, body) => (body as Array<{ tableName: string; designation: string }>).map((query) => ({
                ...query, results: [{ data: { OD: 2.375, ID: 2.067 } }, { data: { OD: 4, ID: 3 } }],
            })),
        });
        const member = data.members.find((entry) => entry.id === "9240")!;
        assert.deepEqual(data.sections.find((section) => section.id === member.sectionId)!.dimensions,
            { OuterDiameter: 2.375, InnerDiameter: 2.067 });
        assert(warnings.some((warning) => warning.includes("2 results") && warning.includes("using the first")));
    });

    it("rejects malformed API data atomically rather than substituting on service errors", async () => {
        const responses: unknown[] = [
            { errors: [{ message: "no" }] },
            [{ tableName: "RoundHSSPipeSection", designation: "Pipe 2STD", results: {} }],
            [{ tableName: "RoundHSSPipeSection", designation: "Pipe 2STD", results: [{ data: { OD: 2, ID: "bad" } }] }],
            [{ tableName: "RoundHSSPipeSection", designation: "Pipe 2STD", results: [{ data: { OD: 2, ID: 3 } }] }],
        ];
        for (const response of responses) {
            const { data } = convertIfcToCommonData(mountFixture(), "mount.ifc");
            const before = JSON.stringify(data);
            await assert.rejects(() => resolveMountSections(data, {
                bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
                defaultPipe: { outsideDiameter: 2.375, nominalThickness: 0.154 }, request: async () => response,
            }), /Mount section/);
            assert.equal(JSON.stringify(data), before);
        }
    });

    it("validates environment configuration without reading Python settings or credentials", () => {
        assert.throws(() => mountSectionCatalogOptions({}), /IFC_MOUNT_BFF_URL/);
        const env = { IFC_MOUNT_BFF_URL: "https://catalog.example", IFC_MOUNT_SECTIONS_URL: "https://sections.example",
            IFC_MOUNT_ACCESS_TOKEN: "test-token" };
        assert.equal(mountSectionCatalogOptions(env).defaultPipe, undefined);
        assert.throws(() => mountSectionCatalogOptions({ ...env, IFC_MOUNT_BFF_URL: "http://catalog.example" }), /HTTPS/);
        assert.throws(() => mountSectionCatalogOptions({ ...env, IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER: "2.375" }), /NOMINAL_THICKNESS/);
    });

    it("loads local JSON catalog settings with file precedence and optional environment fallback", () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-catalog-config-"));
        const file = path.join(directory, "mount-catalog.local.json");
        const env = { IFC_MOUNT_BFF_URL: "https://env.example", IFC_MOUNT_SECTIONS_URL: "https://sections.example",
            IFC_MOUNT_ACCESS_TOKEN: "env-test-token" };
        try {
            assert.equal(mountSectionCatalogOptions(env, file).bffUrl, env.IFC_MOUNT_BFF_URL);
            fs.writeFileSync(file, JSON.stringify({
                IFC_MOUNT_BFF_URL: "https://file.example", IFC_MOUNT_ACCESS_TOKEN: "file-test-token",
                IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER: 2.375, IFC_MOUNT_DEFAULT_PIPE_NOMINAL_THICKNESS: "0.154",
            }));
            const options = mountSectionCatalogOptions(env, file);
            assert.equal(options.bffUrl, "https://file.example");
            assert.equal(options.sectionsUrl, env.IFC_MOUNT_SECTIONS_URL);
            assert.equal(options.accessToken, "file-test-token");
            assert.deepEqual(options.defaultPipe, { outsideDiameter: 2.375, nominalThickness: 0.154 });
            fs.writeFileSync(file, JSON.stringify({ IFC_MOUNT_ACCESS_TOKEN: "" }));
            assert.equal(mountSectionCatalogOptions(env, file).accessToken, "env-test-token");
            fs.writeFileSync(file, JSON.stringify(env));
            assert.equal(mountSectionCatalogOptions({}, file).accessToken, "env-test-token");
        } finally {
            if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("rejects malformed catalog JSON and invalid settings without exposing token values", () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-catalog-config-"));
        const file = path.join(directory, "mount-catalog.local.json");
        try {
            for (const content of ['{"IFC_MOUNT_ACCESS_TOKEN": "private-token",', '[]',
                '{"IFC_MOUNT_ACCESS_TOKEN": 123}', '{"IFC_MOUNT_SECTIONS_URl": "typo"}']) {
                fs.writeFileSync(file, content);
                assert.throws(() => mountSectionCatalogOptions({}, file), (error: Error) =>
                    /configuration/.test(error.message) && !error.message.includes("private-token"));
            }
        } finally {
            if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("extracts mount properties and source member endpoints using shared registries", () => {
        for (const type of ["LowProfilePlatform", "SectorFrame", "Standoff", "T-Arm", "FutureType"]) {
            const result = convertIfcToCommonData(mountFixture(fixture(), type), "mount.ifc");
            const mount = result.data.mounts![0];
            assert.equal(mount.id, "1");
            assert.equal(mount.type, type);
            assert.equal(mount.elevation, 100);
            assert.equal(mount.standoff, 3.45);
            assert.equal(mount.faceRotation, 22.903);
            assert.equal(mount.radCenterIfcId, "9200");
            assert.deepEqual(mount.members, ["9240"]);
            const member = result.data.members.find((entry) => entry.id === "9240")!;
            assert.equal(member.sourceKind, "mount");
            assert.equal(member.memberType, "Tieback");
            assert.equal(member.sectionProfile, "Pipe_2.38_1.02");
            assert.equal(member.sectionName, "Pipe 2STD");
            assert.equal(member.materialName, "A36");
            assert.equal(member.materialId, undefined);
            assert.equal(member.sectionId, undefined);
            assert.equal(member.betaAngleDegrees, 45);
            assert(member.extractionIssues!.some((issue) => issue.includes("not normalized")));
            const node = result.data.nodes.find((entry) => entry.id === member.startNodeId)!;
            assert.deepEqual([node.x, node.y, node.z], [0, 1, -1]);
            assert(result.data.members.some((entry) => entry.id !== member.id && entry.startNodeId === node.id));
            assert.equal(result.counts.bracingMembers, 3);
            assert(result.warnings.some((warning) => warning.includes("mount member sections are not normalized")));
        }
    });

    it("extracts mounts from monopoles and reports incomplete or invalid source data", () => {
        const input = mountFixture(monopoleFixture(), "Standoff");
        const result = convertIfcToCommonData(input.replace("IFCTEXT('1,2,3')", "IFCTEXT('')"), "mount.ifc");
        const mount = result.data.mounts![0];
        const member = result.data.members.find((entry) => entry.id === mount.members[0])!;
        assert.equal(result.data.poles!.length, 1);
        assert.equal(member.endNodeId, undefined);
        assert(member.extractionIssues!.some((issue) => issue.includes("Missing End Point")));
        assert.throws(() => convertIfcToCommonData(input.replace("IFCREAL(22.903)", "IFCTEXT('bad')"), "bad.ifc"), /Facerotation/);
        assert.throws(() => convertIfcToCommonData(input.replace("#9230,(#9240)", "#9200,(#9240)"), "orphan.ifc"), /no Mount ancestor/);
    });

    it("automatically resolves mount sections in compact CLI output with all flags", async () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-mount-"));
        const input = path.join(directory, "input.ifc");
        const output = path.join(directory, "output.json");
        try {
            fs.writeFileSync(input, mountFixture());
            await convertIfcToCommonDataFiles([input, output, "--compact", "--allowPartial", "--calculateSectionProfiles"], {
                bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
                request: async (_url, body) => (body as Array<{ tableName: string; designation: string }>).map((query) => ({
                    ...query, results: [{ data: { OD: 2.375, ID: 2.067 } }],
                })),
            });
            const data = JSON.parse(fs.readFileSync(output, "utf8"));
            const mount = data.mounts[0];
            const member = data.members.find((entry: { id: string }) => entry.id === mount.members[0]);
            assert.equal(mount.type, "SectorFrame");
            assert.equal(mount.propertySets, undefined);
            assert.equal(member.propertySets, undefined);
            assert.equal(member.sectionProfile, "Pipe_2.38_1.02");
            const section = data.sections.find((entry: { id: string }) => entry.id === member.sectionId);
            assert.deepEqual(section.dimensions, { OuterDiameter: 2.375, InnerDiameter: 2.067 });
            assert(data.nodes.some((node: { id: string }) => node.id === member.endNodeId));
            assert.throws(() => convertIfcToCommonDataFiles([input, output, "--resolveMountSections"]), /Usage/);
        } finally {
            for (const file of [input, output]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("does not write mount output when automatic catalog resolution fails", async () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-mount-error-"));
        const input = path.join(directory, "input.ifc");
        const output = path.join(directory, "output.json");
        try {
            fs.writeFileSync(input, mountFixture());
            await assert.rejects(() => Promise.resolve(convertIfcToCommonDataFiles([input, output], {
                bffUrl: "https://catalog.example", sectionsUrl: "https://sections.example", accessToken: "test-token",
                request: async () => { throw new Error("Catalog unavailable"); },
            })), /Catalog unavailable/);
            assert.equal(fs.existsSync(output), false);
        } finally {
            if (fs.existsSync(input)) fs.unlinkSync(input);
            if (fs.existsSync(output)) fs.unlinkSync(output);
            fs.rmdirSync(directory);
        }
    });

    it("extracts pole members and endpoints without inventing sections or panels", () => {
        const { data } = convertIfcToCommonData(monopoleFixture(), "pole.ifc");
        assert.equal(data.towerInformation.type, "Monopole");
        assert.equal(data.panels, undefined);
        assert.equal(data.towerInformation.declaredPanelCount, undefined);
        assert.equal(data.towerInformation.numberOfLegs, undefined);
        assert.equal(data.poles!.length, 1);
        const pole = data.poles![0];
        assert.equal(pole.id, "1");
        assert.equal(pole.sourceIfcId, "9001");
        assert.equal(pole.parentIfcId, "9000");
        assert.equal(pole.sectionLength, 98.68);
        assert.equal(pole.thickness, 0.02);
        assert.equal(pole.sectionProfile, "TT508");
        assert.deepEqual(pole.members, ["9001"]);
        const member = data.members.find((entry) => entry.id === pole.members[0])!;
        assert.equal(member.sourceKind, "pole");
        assert.equal(member.sectionId, undefined);
        assert.equal(member.betaAngleDegrees, undefined);
        assert.equal(member.materialId, undefined);
        assert.deepEqual(data.nodes.find((node) => node.id === member.startNodeId), { id: member.startNodeId, x: 0, y: 30, z: 0 });
        assert.deepEqual(data.nodes.find((node) => node.id === member.endNodeId), { id: member.endNodeId, x: 0, y: 0, z: 0 });
        assert.equal(pole.memberGroups![0].label, "Mount");
        assert.equal(data.towerInformation.memberGroups![0].id, pole.parentIfcId);
        assert.equal(data.members.length, 1);
        assert.deepEqual(data.sections, []);
        assert.equal(data.units.poleDimensions!.unit, "unknown");
    });

    it("handles multiple poles, incomplete endpoints, and invalid pole hierarchies", () => {
        const input = monopoleFixture();
        const second = input.replace(/\r?\nENDSEC;\r?\nEND-ISO/, `
#9100=IFCBUILDINGSTOREY('pole2',$,'Pole 2',$,$,$,$,$,.ELEMENT.,$);
#9101=IFCPROPERTYSINGLEVALUE('Pole ID',$,IFCINTEGER(2),$);
#9102=IFCPROPERTYSET('pole2props',$,'[OpenTower].[Pole]',$,(#9005,#9101,#9009));
#9103=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9100),#9102);
#9104=IFCRELNESTS('nest',$,$,$,#9000,(#9100));
ENDSEC;
END-ISO`);
        const result = convertIfcToCommonData(second, "poles.ifc");
        const pole = result.data.poles!.find((item) => item.id === "2")!;
        assert.equal(result.data.poles!.length, 2);
        const member = result.data.members.find((item) => item.id === pole.members[0])!;
        const first = result.data.members.find((item) => item.id === result.data.poles![0].members[0])!;
        assert.equal(member.endNodeId, first.endNodeId);
        assert(member.extractionIssues!.some((issue) => issue.includes("StartPoint")));
        assert(result.warnings.some((warning) => warning.includes("incomplete normalization")));
        assert.throws(() => convertIfcToCommonData(second.replace("IFCINTEGER(2)", "IFCINTEGER(1)"), "duplicate.ifc"), /Duplicate pole ID/);
        assert.throws(() => convertIfcToCommonData(input.replace("#9000,(#9001));", "#9018,(#9001));"), "cycle.ifc"), /Cyclic IFC nesting|invalid pole hierarchy/i);
        assert.throws(() => convertIfcToCommonData(input.replace("IFCREAL(0.02)", "IFCTEXT('bad')"), "bad.ifc"), /Thickness of Pole/);
    });

    it("keeps normalized pole data when compact is combined with the other CLI flags", () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-pole-"));
        const input = path.join(directory, "input.ifc");
        const output = path.join(directory, "output.json");
        try {
            fs.writeFileSync(input, monopoleFixture());
            convertIfcToCommonDataFiles([input, output, "--compact", "--allowPartial", "--calculateSectionProfiles"]);
            const data = JSON.parse(fs.readFileSync(output, "utf8"));
            assert.equal(data.poles[0].sectionLength, 98.68);
            assert.equal(data.poles[0].propertySets, undefined);
            assert.equal(data.panels, undefined);
            const member = data.members.find((item: { id: string }) => item.id === data.poles[0].members[0]);
            assert(data.nodes.some((node: { id: string }) => node.id === member.startNodeId));
            const rad = data.towerInformation.memberGroups.find((group: { type: string }) => group.type === "RadCenter");
            assert.equal(rad.sourceAttributes.Elevation, "94.55");
            assert.equal(rad.sourceAttributes.Operator, "-");
            assert.equal(rad.propertySets, undefined);
        } finally {
            for (const file of [input, output]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("extracts unfamiliar nested groups and named properties without a component allowlist", () => {
        const input = fixture();
        const panel = /^#(\d+)=IFCBUILDINGSTOREY/m.exec(input)![1];
        const beam = /^#(\d+)=IFCBEAM\('beam0false'/m.exec(input)![1];
        const reparented = input.replace(new RegExp(`^(#\\d+=IFCRELNESTS\\('nest',\\$,\\$,\\$,)#\\d+,\\(#${beam}\\)`, "m"),
            `$1#9001,(#${beam})`);
        const extended = reparented.replace(/\r?\nENDSEC;\r?\nEND-ISO/, `
#9000=IFCBUILDINGELEMENTPART('group',$,'Future Assembly',$,$,$,$,$);
#9001=IFCCURTAINWALL('subgroup',$,'Auxiliary Bracing 7',$,$,$,$,$);
#9002=IFCRELNESTS('nest',$,$,$,#${panel},(#9000));
#9003=IFCRELAGGREGATES('aggregate',$,$,$,#9000,(#9001));
#9004=IFCPROPERTYSINGLEVALUE('ComponentName',$,IFCLABEL('AuxiliaryBracing'),$);
#9005=IFCPROPERTYLISTVALUE('Design Factors',$,(IFCREAL(1.25),IFCREAL(1.5)),$);
#9006=IFCPROPERTYSET('props',$,'Unfamiliar Pset',$,(#9004,#9005));
#9007=IFCRELDEFINESBYPROPERTIES('props',$,$,$,(#9001,#${panel}),#9006);
ENDSEC;
END-ISO`);
        const { data } = convertIfcToCommonData(extended, "future.ifc");
        const group = data.panels![0].memberGroups![0].memberGroups![0];
        assert.equal(group.label, "Auxiliary Bracing 7");
        assert.equal(group.type, "AuxiliaryBracing");
        assert.deepEqual(group.members, [beam]);
        const member = data.members.find((entry) => entry.id === beam)!;
        assert(data.nodes.some((node) => node.id === member.startNodeId));
        assert(data.sections.some((section) => section.id === member.sectionId));
        assert.deepEqual(data.panels![0].propertySets?.find((set) => set.name === "Unfamiliar Pset")?.properties[1].value, [1.25, 1.5]);
    });

    it("keeps a member and its endpoint references when section geometry cannot be recovered", () => {
        const { data, warnings } = convertIfcToCommonData(fixture("tapered"), "tapered.ifc");
        const member = data.members.find((entry) => entry.extractionIssues?.some((issue) => /constant-section/.test(issue)))!;
        assert(member);
        assert.equal(member.sectionId, undefined);
        assert(data.nodes.some((node) => node.id === member.startNodeId));
        assert(data.nodes.some((node) => node.id === member.endNodeId));
        assert(warnings.some((warning) => warning.includes("incomplete normalization")));
    });

    it("extracts common data directly with hierarchy, materials and mesh contour", () => {
        const result = convertIfcToCommonData(fixture(), "sample.ifc", { calculateSectionProfiles: true });
        const data = result.data;
        assert.deepEqual(result.counts, { panels: 1, legs: 3, bracingMembers: 3, nodes: 6 });
        assert.equal(data.source.format, "IFC");
        assert.equal(data.panels![0].legs.length, 3);
        assert.equal(data.panels![0].faces.length, 3);
        assert.equal(data.members.length, 6);
        assert.equal(data.sections[0].contour!.length, 6);
        assert.equal(data.materials[0].propertiesSource, "assumed");
        assert(data.members.some((member) => member.materialAssignmentSource === "assumed"));
        assert.equal(data.members[0].startRelease, "00000");
        assert.equal(data.projectData.location.altitudeMetres, 682.025);
        assert.equal(data.projectData.siteName, undefined);
    });

    it("requires explicit partial permission for common JSON and preserves declared counts", () => {
        const input = fixture("solid").replace(/('No\. of Panels',\$,IFCTEXT\()'1'/, "$1'46'");
        assert.throws(() => convertIfcToCommonData(input, "partial.ifc"), /declares 46 panels/);
        const result = convertIfcToCommonData(input, "partial.ifc", { allowPartial: true });
        assert.equal(result.data.towerInformation.declaredPanelCount, 46);
        assert.equal(result.data.towerInformation.partialExport, true);
        assert.equal(result.data.panels!.length, 1);
        assert.equal(result.data.sections[0].contour, undefined);
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-common-"));
        const ifc = path.join(directory, "partial.ifc");
        const output = path.join(directory, "output.json");
        try {
            fs.writeFileSync(ifc, input);
            convertIfcToCommonDataFiles([ifc, output, "--allow-partial"]);
            assert.deepEqual(JSON.parse(fs.readFileSync(output, "utf8")), result.data);
            assert.throws(() => convertIfcToCommonDataFiles([ifc, output, "--allow-partial"]), /EEXIST/);
        } finally {
            for (const file of [ifc, output]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("includes section contours only when requested, preserving dimensions and member references", () => {
        const ifc = fixture();
        const normal = convertIfcToCommonData(ifc, "sample.ifc");
        const calculated = convertIfcToCommonData(ifc, "sample.ifc", { calculateSectionProfiles: true });
        assert(normal.data.sections.length > 0);
        assert(normal.data.sections.every((section) => section.contour === undefined));
        assert(calculated.data.sections.some((section) => section.contour && section.contour.length === 6));
        assert.deepEqual(normal.data.sections, calculated.data.sections.map(({ contour, ...section }) => section));
        assert.deepEqual(normal.data.members, calculated.data.members);
        assert.deepEqual(normal.data.nodes, calculated.data.nodes);
        assert(normal.warnings.some((warning) => warning.includes("contour output is disabled")));
        assert(!normal.warnings.some((warning) => warning.includes("outer contour vertices")));
        assert(calculated.warnings.some((warning) => warning.includes("outer contour vertices")));
    });

    it("combines profile calculation with partial and compact CLI options in either order", () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-profiles-"));
        const input = path.join(directory, "input.ifc");
        const first = path.join(directory, "first.json");
        const second = path.join(directory, "second.json");
        try {
            fs.writeFileSync(input, fixture().replace(/('No\. of Panels',\$,IFCTEXT\()'1'/, "$1'46'"));
            assert.throws(() => convertIfcToCommonDataFiles([input, first, "--calculateSectionProfiles"]), /declares 46 panels/);
            convertIfcToCommonDataFiles([input, first, "--allowPartial", "--calculateSectionProfiles", "--compact"]);
            convertIfcToCommonDataFiles([input, second, "--compact", "--calculateSectionProfiles", "--allow-partial"]);
            const data = JSON.parse(fs.readFileSync(first, "utf8"));
            assert.deepEqual(data, JSON.parse(fs.readFileSync(second, "utf8")));
            assert.equal(data.towerInformation.partialExport, true);
            assert(data.sections.some((section: { contour?: unknown[] }) => section.contour?.length === 6));
            assert.equal(data.projectData.propertySets, undefined);
            assert.throws(() => convertIfcToCommonDataFiles([input, first, "--allowPartial", "--allow-partial"]), /Usage/);
            assert.throws(() => convertIfcToCommonDataFiles([input, first, "--calculateSectionProfiles", "--calculateSectionProfiles"]), /Usage/);
        } finally {
            for (const file of [input, first, second]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("omits property sets throughout compact JSON without changing other data", () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-compact-"));
        const input = path.join(directory, "input.ifc");
        const normal = path.join(directory, "normal.json");
        const compact = path.join(directory, "compact.json");
        const compactReversed = path.join(directory, "compact-reversed.json");
        try {
            fs.writeFileSync(input, fixture("solid").replace(/('No\. of Panels',\$,IFCTEXT\()'1'/, "$1'46'"));
            convertIfcToCommonDataFiles([input, normal, "--allow-partial"]);
            convertIfcToCommonDataFiles([input, compact, "--compact", "--allow-partial"]);
            convertIfcToCommonDataFiles([input, compactReversed, "--allow-partial", "--compact"]);
            const full = fs.readFileSync(normal, "utf8");
            const parsed = JSON.parse(full);
            assert(parsed.projectData.propertySets.length);
            assert(parsed.panels[0].faceBracingPropertySets.length);
            assert(parsed.panels[0].faces[0].segments[0].propertySets.length);
            const expected = JSON.parse(JSON.stringify(parsed, (key, value: unknown) =>
                key === "propertySets" || key === "faceBracingPropertySets" ? undefined : value));
            assert.deepEqual(JSON.parse(fs.readFileSync(compact, "utf8")), expected);
            assert.deepEqual(JSON.parse(fs.readFileSync(compactReversed, "utf8")), expected);
            assert.throws(() => convertIfcToCommonDataFiles([input, compact, "--compact", "--allow-partial"]), /EEXIST/);
            assert.throws(() => convertIfcToCommonDataFiles([input, compact, "--compact", "--compact"]), /Usage/);
            assert.throws(() => convertIfcToCommonDataFiles([input, compact, "--unknown"]), /Usage/);
            assert.throws(() => convertIfcToCommonDataFiles([input, compact, "--compact", "--unknown"]), /Usage/);
        } finally {
            for (const file of [input, normal, compact, compactReversed]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("recovers explicit members and L-shape contours from mapped IFC geometry without any OTXML input", () => {
        const result = convertIfcToOtxml(fixture());
        const xml = xml2js(result.xml, { compact: false }) as Element;
        assert.deepEqual(result.counts, { panels: 1, legs: 3, bracingMembers: 3, nodes: 6 });
        assert.equal(all(xml, "Face").length, 3);
        const members = all(xml, "PhysicalMember");
        assert.equal(members.length, 6);
        const nodes = all(xml, "Node");
        const legA = all(xml, "Leg").find((leg) => leg.attributes!.Name === "A")!;
        const firstLegMember = all(legA, "PhysicalMember")[0];
        const start = nodes.find((n) => n.attributes!.ID === firstLegMember.attributes!.StartNodeID)!;
        assert.equal(start.attributes!.Y, "1");
        assert.equal(start.attributes!.Z, "-1");
        assert.equal(members[0].attributes!.StartRelease, "00000");
        assert.equal(members[3].attributes!.BetaAngle, "180");
        assert.equal(all(xml, "PanelProperty")[0].attributes!.Height, "6.56");
        assert.equal(all(xml, "Segment")[0].attributes!.Name, "X 'Brace'; /* label */");
        assert.equal(all(xml, "TowerInformation")[0].attributes!.TowerName, "Test & Tower");
        assert.equal(all(xml, "ProjectData")[0].attributes!.Site_Altitude, "682.025");
        const contour = all(xml, "PolyLine").map((p) => [Number(p.attributes!.X), Number(p.attributes!.Z)]);
        assert.equal(contour.length, 6);
        for (const [x, z] of angleContour) assert(contour.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1e-10));
        assert(Number(all(xml, "Section")[0].attributes!.Width) > 0);
        assert.equal(all(xml, "Section")[0].attributes!.ID, members[0].attributes!.SectionID);
        const property = all(xml, "MaterialProperty")[0].attributes!;
        assert.equal(property.Value, "205000");
        assert.equal(property.RefID, members[0].attributes!.MaterialID);
        assert.equal(all(xml, "Material").length, 2);
        assert(result.warnings.some((w) => w.includes("3 members assigned 'Default Steel'")));
        assert(result.warnings.some((w) => w.includes("3 members have five-character")));
    });

    it("recovers a horizontal member profile with beta rotation instead of baking beta into the contour", () => {
        const result = convertIfcToOtxml(fixture("angle", true));
        const xml = xml2js(result.xml, { compact: false }) as Element;
        const points = all(xml, "PolyLine").map((p) => [Number(p.attributes!.X), Number(p.attributes!.Z)]);
        for (const [x, z] of angleContour) assert(points.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1e-10));
        assert(all(xml, "PhysicalMember").every((m) => m.attributes!.BetaAngle === "180"));
    });

    it("recovers the hollow-circle outer contour and wall thickness from cap mesh boundaries", () => {
        const result = convertIfcToOtxml(fixture("tube"));
        const xml = xml2js(result.xml, { compact: false }) as Element;
        const section = all(xml, "Section")[0].attributes!;
        assert.equal(section.Name, "HollowCircleProfile");
        assert.equal(all(xml, "PolyLine").length, 8);
        assert(Math.abs(Number(section.Radius) / 39.3701 - 0.025) < 1e-10);
        assert(Math.abs(Number(section.WallThickness) / 39.3701 - 0.004) < 1e-10);
        for (const point of all(xml, "PolyLine")) {
            assert(Math.abs(Math.hypot(Number(point.attributes!.X), Number(point.attributes!.Z)) - 0.025) < 1e-10);
        }
    });

    it("fails explicitly for unsupported geometry and rejects the obsolete catalog CLI arguments", () => {
        assert.throws(() => convertIfcToOtxml(fixture().replace("=IFCFACETEDBREP(", "=IFCUNSUPPORTEDBREP(")), /Missing or invalid/);
        assert.throws(() => convertIfcFiles(["tower.ifc", "tower.otxml", "--catalog", "old.otxml"]), /Usage/);
        assert.throws(() => convertIfcFiles(["tower.ifc", "tower.ifc"]), /overwrite/);
        assert.throws(() => convertIfcFiles(["tower.ifc", "tower.otxml", "--unknown"]), /Usage/);
    });

    it("recovers tilted OpenTower solid circles and separates different sizes behind the same generic label", () => {
        const result = convertIfcToOtxml(fixture("solid", false, true));
        const xml = xml2js(result.xml, { compact: false }) as Element;
        const sections = all(xml, "Section");
        assert.equal(sections.length, 3);
        assert.equal(all(xml, "PolyLine").length, 0);
        const braces = all(xml, "PhysicalMember").slice(3);
        const radii = braces.map((m) => Number(sections.find((s) => s.attributes!.ID === m.attributes!.SectionID)!.attributes!.Radius) / 39.3701).sort((a, b) => a - b);
        assert(Math.abs(radii[0] - 0.025) < 1e-10);
        assert(Math.abs(radii[1] - 0.025) < 1e-10);
        assert(Math.abs(radii[2] - 0.05) < 1e-10);
        assert.equal(new Set(braces.map((m) => m.attributes!.SectionID)).size, 2);
        assert.equal(sections[0].attributes!.WallThickness, "0.157");
        const tower = all(xml, "TowerInformation")[0].attributes!;
        assert.equal(tower.Convention, "OpenTower");
        assert.equal(tower.UnitSystem, "Imperial");
        assert.equal(tower.TowerShape, undefined);
        assert.equal(tower.TowerTiltX, "0.07");
        assert.equal(tower.TowerTiltY, "0.01");
        assert.equal(tower.ConcreteHeight, "1.14");
        assert.throws(() => convertIfcToOtxml(fixture("tapered")), /constant-section/);
    });

    it("recovers the connector's parametric L depth and thickness rather than treating its shortest edge as wall thickness", () => {
        const result = convertIfcToOtxml(fixture("parametricAngle", true));
        const xml = xml2js(result.xml, { compact: false }) as Element;
        assert.equal(all(xml, "PolyLine").length, 0);
        for (const section of all(xml, "Section")) {
            assert(Math.abs(Number(section.attributes!.Depth) / 39.3701 - 0.05) < 1e-10);
            assert(Math.abs(Number(section.attributes!.Thickness) / 39.3701 - 0.004) < 1e-10);
        }
        assert(all(xml, "PhysicalMember").every((m) => m.attributes!.BetaAngle === "180"));
        assert.throws(() => convertIfcToOtxml(fixture("tube").replace("'MS TOWER'", "'OpenTower'")), /one solid parametric section contour/);
    });

    it("requires explicit partial-export permission and records actual and source panel counts through the CLI", () => {
        const inputIfc = fixture("solid").replace(/('No\. of Panels',\$,IFCTEXT\()'1'/, "$1'46'");
        assert.throws(() => convertIfcToOtxml(inputIfc), /declares 46 panels but exports 1/);
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ifc-partial-"));
        const input = path.join(directory, "input.ifc");
        const output = path.join(directory, "output.otxml");
        try {
            fs.writeFileSync(input, inputIfc);
            convertIfcFiles([input, output, "--allow-partial"]);
            const xml = xml2js(fs.readFileSync(output, "utf8"), { compact: false }) as Element;
            const tower = all(xml, "TowerInformation")[0].attributes!;
            assert.equal(all(xml, "Panel").length, 1);
            assert.equal(tower.NoofPanel, "1");
            assert.equal(tower.SourcePanelCount, "46");
            assert.equal(tower.PartialExport, "True");
            assert(convertIfcToOtxml(inputIfc, { allowPartial: true }).warnings.some((w) => w.includes("45 panels are missing")));
            assert.throws(() => convertIfcFiles([input, output, "--allow-partial"]), /EEXIST/);
            assert.throws(() => convertIfcToOtxml(inputIfc.replace(/('PanelID',\$,IFCTEXT\()'1'/, "$1'2'"), { allowPartial: true }), /consecutive/);
        } finally {
            for (const file of [input, output]) if (fs.existsSync(file)) fs.unlinkSync(file);
            fs.rmdirSync(directory);
        }
    });

    it("rejects orphaned members, cycles and incomplete documents instead of silently dropping data", () => {
        assert.throws(() => convertIfcToOtxml(fixture().replace(/#\d+=IFCRELNESTS[^;]+;\n/, "")), /hierarchy|unparented|nesting/);
        const tower = /#(\d+)=IFCBUILDING\(/.exec(fixture())![1];
        const panel = /#(\d+)=IFCBUILDINGSTOREY\(/.exec(fixture())![1];
        const cycle = fixture().replace("\nENDSEC;\nEND-ISO", `\n#99999=IFCRELNESTS('cycle',$,$,$,#${panel},(#${tower}));\nENDSEC;\nEND-ISO`);
        assert.throws(() => convertIfcToOtxml(cycle), /Cyclic/);
        assert.throws(() => convertIfcToOtxml(fixture().replace("END-ISO-10303-21;", "")), /Incomplete/);
        assert.throws(() => convertIfcToOtxml(fixture().replace("'0,1,-1'", "'NaN,1,-1'")), /Invalid number/);
    });

    it("rejects incompatible conventions and units", () => {
        assert.throws(() => convertIfcToOtxml(fixture().replace("'IFC2X3'", "'IFC4'")), /IFC2X3/);
        assert.throws(() => convertIfcToOtxml(fixture().replace(".LENGTHUNIT.,$,.METRE.", ".LENGTHUNIT.,.MILLI.,.METRE.")), /must be metres/);
        assert.throws(() => convertIfcToOtxml(fixture().replace("'MS TOWER'", "'OTHER'")), /MS TOWER/);
    });
});
