import * as https from "https";
import * as fs from "fs";
import * as path from "path";
import { CommonData, Member, Mount, Section } from "./CommonData";

type JsonObject = Record<string, unknown>;
export type CatalogRequest = (url: string, body?: unknown, token?: string) => Promise<unknown>;

export interface MountSectionCatalogOptions {
    bffUrl: string;
    sectionsUrl: string;
    accessToken: string;
    defaultPipe?: { outsideDiameter: number; nominalThickness: number };
    request?: CatalogRequest;
}

interface ShapeMapping {
    table: string;
    aliases: string[];
    dimensions: Record<string, string[]>;
}

const shapes: ShapeMapping[] = [
    { table: "W_M_S_HP_Section", aliases: ["wide flange", "wideflange", "m", "s", "w", "hp"],
        dimensions: { Depth: ["d"], FlangeWidth: ["bf"], FlangeThickness: ["tf"], WebThickness: ["tw"] } },
    { table: "RectangularHSSTubeSection", aliases: ["hss rect", "rect", "hssrect", "hss-rect", "square"],
        dimensions: { Tnom: ["tnom"], Width: ["b"], Depth: ["ht"] } },
    { table: "RoundHSSPipeSection", aliases: ["pipe", "round"],
        dimensions: { OuterDiameter: ["od"], InnerDiameter: ["id"] } },
    { table: "ChannelSection", aliases: ["channel", "c"],
        dimensions: { Depth: ["d"], Width: ["bf"], FlangeThickness: ["tf"], WebThickness: ["tw"], FlangeWidth: ["none"] } },
    { table: "DoubleAngleSection", aliases: ["2l"], dimensions: { Depth: ["d"], Width: ["b"], Thickness: ["t"] } },
    { table: "SingleAngleSection", aliases: ["l"], dimensions: { Depth: ["d"], Width: ["b"], Thickness: ["t"] } },
    { table: "PlateSection", aliases: ["flat bar", "flatbar"],
        dimensions: { Width: ["zd"], Depth: ["yd"], Thickness: ["zd"] } },
    { table: "RodSection", aliases: ["soild rod", "solid rod", "solidrod", "rb", "custom shape"],
        dimensions: { Diameter: ["yd"] } },
    { table: "", aliases: ["wide t", "widet", "tapered wide flange", "tapperedwideflange"], dimensions: {} },
];

const mountTypes: Array<[string, string]> = [
    ["sectorframe", "sectorframe"], ["sector frame", "sectorframe"], ["sector mount", "sectorframe"],
    ["lowprofileplatform", "platform"], ["framedcircularplatform", "platform"], ["circularplatform", "platform"],
    ["sidearm", "sidearm"], ["tarm", "tarm"], ["t-arm", "tarm"], ["standoff", "standoff"],
    ["starmount", "starmount"], ["pipemount", "pipemount"], ["pipe mount", "pipemount"],
];

function object(value: unknown, context: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${context} must be an object.`);
    return value as JsonObject;
}

function string(value: unknown, context: string): string {
    if (typeof value !== "string" || !value.trim()) throw new Error(`${context} must be a nonempty string.`);
    return value;
}

function number(value: unknown, context: string): number {
    if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "" || !Number.isFinite(Number(value))) {
        throw new Error(`${context} must be a finite number.`);
    }
    return Number(value);
}

function secureUrl(raw: string): URL {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("Mount catalog URLs must use HTTPS without embedded credentials.");
    return url;
}

export const requestCatalogJson: CatalogRequest = (url, body, token) => new Promise((resolve, reject) => {
    const target = secureUrl(url);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const headers: Record<string, string | number> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
        headers["Content-Length"] = Buffer.byteLength(payload);
    }
    const request = https.request(target, { method: payload === undefined ? "GET" : "POST", headers }, (response) => {
        const status = response.statusCode;
        if (status !== 200) {
            response.resume();
            reject(new Error(`Mount catalog request failed (HTTP ${status === undefined ? "unknown" : status}).`));
            return;
        }
        const chunks: Buffer[] = [];
        let length = 0;
        response.on("data", (chunk: Buffer) => {
            length += chunk.length;
            if (length > 20 * 1024 * 1024) response.destroy(new Error("Mount catalog response exceeds 20 MiB."));
            else chunks.push(chunk);
        });
        response.on("error", () => reject(new Error("Mount catalog response could not be read.")));
        response.on("end", () => {
            try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
            catch { reject(new Error("Mount catalog returned invalid JSON.")); }
        });
    });
    request.setTimeout(30000, () => request.destroy(new Error("Mount catalog request timed out.")));
    request.on("error", () => reject(new Error("Mount catalog request failed; check connectivity and endpoint configuration.")));
    request.end(payload);
});

function catalogFileValues(configPath: string): NodeJS.ProcessEnv {
    let content: string;
    try { content = fs.readFileSync(configPath, "utf8"); }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
        throw error;
    }
    let parsed: unknown;
    try { parsed = JSON.parse(content); }
    catch { throw new Error("Mount catalog configuration must contain valid JSON; check mount-catalog.local.json."); }
    const config = object(parsed, "Mount catalog configuration");
    const values: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(config)) {
        const dimension = key === "IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER" || key === "IFC_MOUNT_DEFAULT_PIPE_NOMINAL_THICKNESS";
        if (!dimension && !["IFC_MOUNT_BFF_URL", "IFC_MOUNT_SECTIONS_URL", "IFC_MOUNT_ACCESS_TOKEN"].includes(key)) {
            throw new Error(`Unknown mount catalog configuration key ${key}.`);
        }
        if (typeof value !== "string" && !(dimension && typeof value === "number" && Number.isFinite(value))) {
            throw new Error(`Mount catalog configuration ${key} must be ${dimension ? "a string or finite number" : "a string"}.`);
        }
        if (String(value).trim()) values[key] = String(value).trim();
    }
    return values;
}

export function mountSectionCatalogOptions(env: NodeJS.ProcessEnv = process.env,
    configPath = path.resolve(__dirname, "..", "mount-catalog.local.json")): MountSectionCatalogOptions {
    env = { ...env, ...catalogFileValues(configPath) };
    const bffUrl = string(env.IFC_MOUNT_BFF_URL, "IFC_MOUNT_BFF_URL");
    const sectionsUrl = string(env.IFC_MOUNT_SECTIONS_URL, "IFC_MOUNT_SECTIONS_URL");
    const accessToken = string(env.IFC_MOUNT_ACCESS_TOKEN, "IFC_MOUNT_ACCESS_TOKEN");
    secureUrl(bffUrl);
    secureUrl(sectionsUrl);
    const outside = env.IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER;
    const thickness = env.IFC_MOUNT_DEFAULT_PIPE_NOMINAL_THICKNESS;
    let defaultPipe: MountSectionCatalogOptions["defaultPipe"];
    if (outside !== undefined || thickness !== undefined) {
        defaultPipe = {
            outsideDiameter: number(outside, "IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER"),
            nominalThickness: number(thickness, "IFC_MOUNT_DEFAULT_PIPE_NOMINAL_THICKNESS"),
        };
        validateDefaultPipe(defaultPipe);
    }
    return { bffUrl, sectionsUrl, accessToken, defaultPipe };
}

function validateDefaultPipe(pipe: NonNullable<MountSectionCatalogOptions["defaultPipe"]>): void {
    if (!Number.isFinite(pipe.outsideDiameter) || !Number.isFinite(pipe.nominalThickness) ||
        pipe.outsideDiameter <= 0 || pipe.nominalThickness <= 0 || pipe.nominalThickness * 2 >= pipe.outsideDiameter) {
        throw new Error("Default mount pipe requires positive inch dimensions and a thickness smaller than its radius.");
    }
}

function designation(value: string): string {
    return value.trim().replace(/X\./g, "X0.");
}

function nameKey(value: string): string {
    return designation(value.toUpperCase()).replace(/\s+/g, " ");
}

interface SectionQuery {
    tableName: string;
    designation: string;
    shape: string;
    substitution: boolean;
}

function sectionQuery(name: string, shapeName: string): SectionQuery {
    let shape = shapeName;
    if (shape.includes("-")) {
        shape = shape.split("-").pop()!.split("#").pop()!;
        if (shape.toLowerCase() === "shape") name = "RB1";
    } else if (shape.includes("#")) {
        shape = shape.split("#").pop()!.split("-").pop()!;
    }
    const mapping = shapes.find((entry) => entry.aliases.includes(shape.toLowerCase()));
    return {
        tableName: mapping ? mapping.table : "RodSection",
        designation: mapping ? designation(name) : "RB1",
        shape: mapping ? shape : "RodSection",
        substitution: !mapping,
    };
}

function queryKey(query: Pick<SectionQuery, "tableName" | "designation">): string {
    return JSON.stringify([query.tableName, query.designation]);
}

function geometryKey(section: Pick<Section, "shape" | "dimensions">): string {
    return JSON.stringify([section.shape, Object.keys(section.dimensions).sort().map((key) => [key, section.dimensions[key]])]);
}

async function getMountDetailsFromCatalog(mount: Mount, options: MountSectionCatalogOptions, request: CatalogRequest): Promise<JsonObject[] | undefined> {
    if (!mount.type || !mount.manufacturer || !mount.modelName) return undefined;
    const type = mount.type;
    const catalogName = type.includes("/") ? type : (mountTypes.find(([name]) => type.toLowerCase().includes(name)) || [type, type])[1];
    const details = `manufacturer: ${JSON.stringify(mount.manufacturer)} modelName: ${JSON.stringify(mount.modelName)} mountType: ${JSON.stringify(catalogName)}`;
    const result = object(await request(options.bffUrl, {
        query: `query { retrieveMountCatalogSharedAccessKey(mountDetails: { ${details} }) { fileSharedAccessService } }`,
    }, options.accessToken), "Mount catalog response");
    if (result.errors !== undefined || result.error !== undefined) throw new Error("Mount catalog GraphQL request returned errors.");
    const data = object(result.data, "Mount catalog data");
    const lookup = data.retrieveMountCatalogSharedAccessKey;
    if (lookup === null) return undefined;
    const entry = object(lookup, "Mount catalog lookup");
    const url = string(entry.fileSharedAccessService, "Mount catalog download URL");
    secureUrl(url);
    const catalog = object(await request(url), "Mount catalog document");
    if (!Array.isArray(catalog.SectionDetails)) throw new Error("Mount catalog SectionDetails must be an array.");
    return catalog.SectionDetails.map((section) => object(section, "Mount catalog section"));
}

async function collectionMountSectionDetails(queries: SectionQuery[], options: MountSectionCatalogOptions,
    request: CatalogRequest, warnings: string[]): Promise<Map<string, Record<string, number> | undefined>> {
    const result = new Map<string, Record<string, number> | undefined>();
    if (!queries.length) return result;
    // The sections API requires each request body to have distinct table names, so queries
    // sharing a table are spread round-robin across successive requests.
    const grouped = new Map<string, SectionQuery[]>();
    for (const query of queries) {
        const group = grouped.get(query.tableName);
        if (group) group.push(query);
        else grouped.set(query.tableName, [query]);
    }
    const batches: SectionQuery[][] = [];
    for (const group of grouped.values()) group.forEach((query, index) => {
        if (!batches[index]) batches[index] = [];
        batches[index].push(query);
    });
    const response: unknown[] = [];
    for (const batch of batches) {
        const queryBody = batch.map(({ tableName, designation: name }) => ({ tableName, designation: name }));
        const part = await request(options.sectionsUrl, queryBody, options.accessToken);
        if (!Array.isArray(part)) throw new Error("Mount section API response must be an array.");
        response.push(...part);
    }
    const requested = new Map(queries.map((query): [string, SectionQuery] => [queryKey(query), query]));
    for (const raw of response) {
        const item = object(raw, "Mount section API item");
        const key = queryKey({
            tableName: string(item.tableName, "Mount section tableName"),
            designation: string(item.designation, "Mount section designation"),
        });
        if (!requested.has(key) || result.has(key)) throw new Error("Mount section API returned an unexpected or duplicate section.");
        if (item.results === null || (Array.isArray(item.results) && item.results.length === 0)) {
            result.set(key, undefined);
            warnings.push(`Mount section API found no results for ${item.tableName} / ${item.designation}.`);
            continue;
        }
        if (!Array.isArray(item.results)) throw new Error("Mount section API results must be an array or null.");
        if (item.results.length > 1) warnings.push(`Mount section API returned ${item.results.length} results for ${item.tableName} / ${item.designation}; using the first, as in the legacy implementation.`);
        const record = object(object(item.results[0], "Mount section result").data, "Mount section dimensions");
        const dimensions = new Map(Object.entries(record).map(([field, value]): [string, unknown] => [field.toLowerCase(), value]));
        const mapping = shapes.find((shape) => shape.table === item.tableName)!;
        const geometry: Record<string, number> = {};
        for (const [dimension, fields] of Object.entries(mapping.dimensions)) {
            let value: unknown;
            for (const field of fields) if (dimensions.has(field)) value = dimensions.get(field);
            // The legacy channel mapping intentionally has no FlangeWidth source.
            if (fields[0] === "none") geometry[dimension] = 0;
            else {
                geometry[dimension] = number(value, `Mount section ${item.designation}.${dimension}`);
                if (geometry[dimension] <= 0) throw new Error(`Mount section ${item.designation}.${dimension} must be positive.`);
            }
        }
        if (geometry.InnerDiameter !== undefined && geometry.InnerDiameter >= geometry.OuterDiameter) {
            throw new Error(`Mount section ${item.designation} has invalid pipe diameters.`);
        }
        result.set(key, geometry);
    }
    for (const query of queries) if (!result.has(queryKey(query))) {
        warnings.push(`Mount section API omitted ${query.tableName} / ${query.designation}; treating it as unresolved.`);
        result.set(queryKey(query), undefined);
    }
    return result;
}

const missingGeometryIssue = "Mount member section geometry is not normalized; source section labels are retained.";

/** Enriches normalized mount members only; existing tower sections and IFC geometry stay unchanged. */
export async function resolveMountSections(data: CommonData, options: MountSectionCatalogOptions): Promise<string[]> {
    const mounts = data.mounts || [];
    if (!mounts.length) return [];
    secureUrl(options.bffUrl);
    secureUrl(options.sectionsUrl);
    string(options.accessToken, "Mount catalog access token");
    if (options.defaultPipe) validateDefaultPipe(options.defaultPipe);
    const request = options.request || requestCatalogJson;
    const warnings: string[] = [];
    const catalogCache = new Map<string, JsonObject[] | undefined>();
    const members = new Map(data.members.map((member): [string, Member] => [member.id, member]));
    const plans: Array<{ member: Member; queries: SectionQuery[] }> = [];
    const queries = new Map<string, SectionQuery>();
    const owners = new Set<string>();
    for (const mount of mounts) {
        const key = JSON.stringify([mount.type, mount.manufacturer, mount.modelName]);
        if (!catalogCache.has(key)) catalogCache.set(key, await getMountDetailsFromCatalog(mount, options, request));
        const catalog = catalogCache.get(key);
        if (!catalog) warnings.push(`Mount ${mount.id}: catalog unavailable or type/manufacturer/model missing; using source section names/profile types for lookup.`);
        for (const id of mount.members) {
            if (owners.has(id)) throw new Error(`Duplicate mount member ownership for ${id}.`);
            owners.add(id);
            const member = members.get(id);
            if (!member || member.sourceKind !== "mount") throw new Error(`Mount ${mount.id} references missing or non-mount member ${id}.`);
            if (member.sectionId !== undefined) {
                if (!data.sections.some((section) => section.id === member.sectionId)) throw new Error(`Mount member ${id} references a missing section.`);
                continue;
            }
            const matches = catalog && member.sectionName ? catalog.filter((section) =>
                nameKey(string(section.SectionName, "Catalog SectionName")) === nameKey(member.sectionName!)) : [];
            const memberQueries = matches.length ? matches.map((section) =>
                sectionQuery(string(section.SectionName, "Catalog SectionName"), string(section.ShapeName, "Catalog ShapeName"))) :
                member.sectionName && member.sectionProfile ? [sectionQuery(member.sectionName, member.sectionProfile.split("_")[0])] : [];
            for (const query of memberQueries) if (query.tableName) queries.set(queryKey(query), query);
            plans.push({ member, queries: memberQueries });
        }
    }
    const geometries = await collectionMountSectionDetails([...queries.values()], options, request, warnings);
    const pending: Section[] = [];
    const assignments: Array<{ member: Member; sectionId?: string; issue?: string }> = [];
    const usedIds = new Set(data.sections.map((section) => section.id));
    const sectionIds = new Map(data.sections.map((section): [string, string] => [geometryKey(section), section.id]));
    let nextId = 1;
    for (const plan of plans) {
        const candidates = plan.queries.map((query) => ({ query, dimensions: geometries.get(queryKey(query)) }));
        const valid = candidates.filter((candidate) => candidate.dimensions !== undefined);
        if (valid.length > 1 && new Set(valid.map(({ query, dimensions }) => geometryKey({ shape: query.shape, dimensions: dimensions! }))).size > 1) {
            throw new Error(`Mount member ${plan.member.id} matches conflicting catalog section geometries.`);
        }
        if (valid.length && valid.length !== candidates.length) {
            assignments.push({ member: plan.member, issue: `Mount member ${plan.member.id}: section unresolved because some matching catalog sections were not returned; no SectionID assigned.` });
            continue;
        }
        let section: Omit<Section, "id">;
        let issue: string | undefined;
        if (valid.length) {
            const { query, dimensions } = valid[0];
            section = { shape: query.shape, name: query.designation, dimensions: dimensions! };
            if (query.substitution) issue = `Mount member ${plan.member.id}: legacy RB1 substitution used for an unsupported/custom shape; this is not recovered IFC geometry.`;
        } else {
            const pipe = options.defaultPipe;
            if (!pipe) {
                assignments.push({ member: plan.member, issue: `Mount member ${plan.member.id}: section unresolved; no SectionID assigned. Configure Pipe2STD dimensions to enable the legacy default-pipe fallback.` });
                continue;
            }
            section = { shape: "HollowCircleProfile", name: "Pipe2STD (legacy fallback)",
                dimensions: { Radius: pipe.outsideDiameter / 2, WallThickness: pipe.nominalThickness } };
            issue = `Mount member ${plan.member.id}: legacy Pipe2STD fallback used because its section was unresolved; this is an assumed replacement, not recovered IFC geometry.`;
        }
        const key = geometryKey(section);
        let sectionId = sectionIds.get(key);
        if (!sectionId) {
            while (usedIds.has(String(nextId))) nextId++;
            sectionId = String(nextId++);
            usedIds.add(sectionId);
            pending.push({ id: sectionId, ...section });
            sectionIds.set(key, sectionId);
        }
        assignments.push({ member: plan.member, sectionId, issue });
    }
    // Apply only after every lookup and assignment has succeeded.
    data.sections.push(...pending);
    for (const { member, sectionId, issue } of assignments) {
        if (sectionId !== undefined) member.sectionId = sectionId;
        const issues = (member.extractionIssues || []).filter((entry) => entry !== missingGeometryIssue);
        if (issue) { issues.push(issue); warnings.push(issue); }
        if (issues.length) member.extractionIssues = issues;
        else delete member.extractionIssues;
    }
    const resolved = assignments.filter((assignment) => assignment.sectionId !== undefined).length;
    warnings.push(`Resolved ${resolved} mount member section assignments using catalog data/legacy substitutions; ${assignments.length - resolved} unresolved; added ${pending.length} sections. No IFC endpoint coordinates were changed.`);
    const initialMountWarning = "Mount dimensions are unconverted source values with unconfirmed units; mount member sections are not normalized, even with --calculateSectionProfiles.";
    data.notes = (data.notes || []).filter((note) => note !== initialMountWarning &&
        !/^\d+ members have incomplete normalization; see their extractionIssues\./.test(note));
    data.notes.push("Mount dimensions are unconverted source values with unconfirmed units.");
    const incomplete = data.members.filter((member) => member.extractionIssues?.length).length;
    if (incomplete) data.notes.push(`${incomplete} members have incomplete normalization; see their extractionIssues. Membership and available properties were retained.`);
    data.notes.push(...warnings);
    return warnings;
}
