import { Point3d } from "@itwin/core-geometry";
import { UnsupportedProfile } from "./UnsupportedProfile";

/** Returns the centres of the two end rings of an elongated, approximately straight mesh. */
export function mountPipeEndpoints(faces: Point3d[][]): [Point3d, Point3d] {
    const points = new Map<string, Point3d>();
    for (const face of faces) for (const point of face) {
        if (![point.x, point.y, point.z].every(Number.isFinite)) throw new UnsupportedProfile("MountPipe mesh contains invalid coordinates.");
        points.set(`${point.x},${point.y},${point.z}`, point);
    }
    const vertices = [...points.values()];
    if (vertices.length < 6) throw new UnsupportedProfile("MountPipe mesh has too few distinct vertices.");
    const mean = vertices.reduce((sum, p) => [sum[0] + p.x, sum[1] + p.y, sum[2] + p.z], [0, 0, 0])
        .map((value) => value / vertices.length);
    const covariance = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const p of vertices) {
        const d = [p.x - mean[0], p.y - mean[1], p.z - mean[2]];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) covariance[i][j] += d[i] * d[j];
    }
    const diagonal = [covariance[0][0], covariance[1][1], covariance[2][2]];
    const largest = diagonal.indexOf(Math.max(...diagonal));
    let axis = [0, 0, 0];
    axis[largest] = 1;
    for (let step = 0; step < 50; step++) {
        const next = covariance.map((row) => row.reduce((sum, value, i) => sum + value * axis[i], 0));
        const length = Math.hypot(...next);
        if (length < 1e-12) throw new UnsupportedProfile("MountPipe mesh has no measurable axis.");
        axis = next.map((value) => value / length);
    }
    const projections = vertices.map((p) => (p.x - mean[0]) * axis[0] + (p.y - mean[1]) * axis[1] + (p.z - mean[2]) * axis[2]);
    const min = Math.min(...projections);
    const max = Math.max(...projections);
    const length = max - min;
    if (length < 1e-6) throw new UnsupportedProfile("MountPipe mesh has no measurable length.");
    const capTolerance = Math.max(1e-5, length * 0.01);
    const endCenter = (upper: boolean): Point3d => {
        const cap = vertices.filter((_point, i) => upper ? max - projections[i] <= capTolerance : projections[i] - min <= capTolerance);
        if (cap.length < 3) throw new UnsupportedProfile("MountPipe mesh has no identifiable end ring.");
        const sum = cap.reduce((value, p) => [value[0] + p.x, value[1] + p.y, value[2] + p.z], [0, 0, 0]);
        return Point3d.create(sum[0] / cap.length, sum[1] / cap.length, sum[2] / cap.length);
    };
    let start = endCenter(false);
    let end = endCenter(true);
    const axisLength = start.distance(end);
    const radius = Math.max(...vertices.map((point, index) => {
        const along = projections[index];
        return Math.hypot(point.x - mean[0] - along * axis[0], point.y - mean[1] - along * axis[1], point.z - mean[2] - along * axis[2]);
    }));
    if (axisLength < radius * 4 || axisLength < 1e-6) throw new UnsupportedProfile("MountPipe mesh is not sufficiently elongated to identify its axis.");
    if (start.z > end.z || (start.z === end.z && (start.x > end.x || (start.x === end.x && start.y > end.y)))) [start, end] = [end, start];
    return [start, end];
}
