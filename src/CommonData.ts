export type SourceAttributes = Record<string, string>;

export type PropertyValue = string | number | boolean | null | PropertyValue[];
export interface SourceProperty {
    name: string;
    type: string;
    value?: PropertyValue;
    unitRef?: string;
    properties?: SourceProperty[];
}
export interface SourcePropertySet {
    name: string;
    properties: SourceProperty[];
}
export interface SourceProperties {
    propertySets?: SourcePropertySet[];
}
export interface MemberGroup extends SourceProperties {
    id: string;
    type: string;
    label: string;
    members: string[];
    memberGroups?: MemberGroup[];
    sourceAttributes?: SourceAttributes;
}

export interface Location {
    latitudeDegrees: number;
    longitudeDegrees: number;
    altitudeMetres: number;
    altitudeBasis?: string;
}

export interface ProjectData extends SourceProperties {
    memberGroups?: MemberGroup[];
    projectId: string;
    siteName?: string;
    location: Location;
    sourceAttributes?: SourceAttributes;
}

export interface TowerInformation extends SourceProperties {
    memberGroups?: MemberGroup[];
    id: string;
    name: string;
    type: string;
    height: number;
    numberOfLegs?: number;
    declaredPanelCount?: number;
    bearingAngleDegrees: number;
    topFaceWidth: number;
    topFaceDepth: number;
    bottomFaceWidth: number;
    bottomFaceDepth: number;
    concreteHeight?: number;
    tiltX?: number;
    tiltY?: number;
    convention?: string;
    unitSystem?: string;
    towerShape?: string;
    otxmlAngle?: number;
    orientation?: string;
    partialExport?: boolean;
    sourceAttributes?: SourceAttributes;
}

export interface Node {
    id: string;
    x: number;
    y: number;
    z: number;
    sourceAttributes?: SourceAttributes;
}

export interface Member extends SourceProperties {
    id: string;
    sourceKind?: "pole" | "mount" | "mountPipe";
    startNodeId?: string;
    endNodeId?: string;
    sectionId?: string;
    betaAngleDegrees?: number;
    label: string;
    tag?: string;
    memberType?: string;
    typeOfMember?: string;
    windDescription?: string;
    sectionName?: string;
    sectionProfile?: string;
    materialName?: string;
    materialId?: string;
    materialAssignmentSource?: "exported" | "assumed";
    startRelease?: string;
    endRelease?: string;
    sourceElementId?: string;
    sourceAttributes?: SourceAttributes;
    memberGroups?: MemberGroup[];
    extractionIssues?: string[];
}

export interface Section {
    id: string;
    shape: string;
    name?: string;
    dimensions: Record<string, number>;
    contour?: Array<{ polygonId: string; x: number; y: number; z: number }>;
    sourceAttributes?: SourceAttributes;
}

export interface Leg { name: string; members: string[]; }
export interface Segment extends SourceProperties { id: string; name: string; members: string[]; memberGroups?: MemberGroup[]; }
export interface Face extends SourceProperties { id: string; name: string; segments: Segment[]; memberGroups?: MemberGroup[]; }
export interface Panel extends SourceProperties {
    id: string;
    label: string;
    height: number;
    topWidth: number;
    bottomWidth: number;
    topElevation: number;
    bottomElevation: number;
    faceBracing: string;
    planBracing: string;
    hipBracing: string;
    numberOfSegments: number;
    weight: number;
    legs: Leg[];
    faces: Face[];
    faceBracingPropertySets?: SourcePropertySet[];
    memberGroups?: MemberGroup[];
    sourceAttributes?: { panel?: SourceAttributes; panelProperty?: SourceAttributes };
}

export interface Pole extends SourceProperties {
    id: string;
    label: string;
    sourceIfcId: string;
    parentIfcId: string;
    sourceElementId: string;
    members: string[];
    sectionLength?: number;
    topElevation?: number;
    bottomElevation?: number;
    topFlatDiameter?: number;
    bottomFlatDiameter?: number;
    topTipDiameter?: number;
    bottomTipDiameter?: number;
    thickness?: number;
    sectionType?: string;
    topFlatWidth?: number;
    bottomFlatWidth?: number;
    sectionProfile?: string;
    memberGroups?: MemberGroup[];
    extractionIssues?: string[];
}

export interface Mount extends SourceProperties {
    id: string;
    label: string;
    sourceIfcId: string;
    sourceElementId?: string;
    radCenterIfcId?: string;
    name?: string;
    type?: string;
    elevation?: number;
    manufacturer?: string;
    modelName?: string;
    location?: string;
    azimuth?: number;
    absoluteAzimuth?: number;
    height?: number;
    width?: number;
    standoff?: number;
    weight?: number;
    classification?: string;
    numberOfFaces?: number;
    faceRotation?: number;
    operator?: string;
    members: string[];
    memberGroups?: MemberGroup[];
}

export interface MountPipe extends SourceProperties {
    id: string;
    label: string;
    sourceIfcId: string;
    mountId: string;
    sourceElementId?: string;
    name?: string;
    manufacturer?: string;
    modelName?: string;
    location?: string;
    type?: string;
    classification?: string;
    allocation?: string;
    lrOrdinalNumber?: string;
    antennaRefId?: string;
    antennaNames?: string;
    faceRef?: string;
    face?: string;
    antennaOrientation?: string;
    adjacentForeignPipe?: string;
    materialName?: string;
    elevation?: number;
    lateralOffset?: number;
    verticalOffset?: number;
    horizontalOffset?: number;
    topElevation?: number;
    bottomElevation?: number;
    height?: number;
    outerDiameter?: number;
    innerDiameter?: number;
    weight?: number;
    thickness?: number;
    absoluteAzimuth?: number;
    adjacentForeignPipeDistance?: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    members: string[];
    memberGroups?: MemberGroup[];
}

export interface Unit { unit: string; basis?: string; }
export interface Material {
    id: string;
    name: string;
    propertiesSource: "assumed" | "exported";
    properties: Array<{ name: string; description: string; value: string; unit: string }>;
}
export interface CommonData {
    schemaVersion: "1.0-draft" | "1.1-draft";
    source: { format: string; fileName: string };
    units: {
        nodeCoordinates: Unit;
        panelDimensions?: Unit;
        towerDimensions: Unit;
        sectionDimensions: Unit;
        panelWeight?: Unit;
        poleDimensions?: Unit;
        mountDimensions?: Unit;
    };
    coordinateSystem: { upAxis: "Y"; basis?: string };
    projectData: ProjectData;
    towerInformation: TowerInformation;
    panels?: Panel[];
    poles?: Pole[];
    mounts?: Mount[];
    mountPipes?: MountPipe[];
    nodes: Node[];
    members: Member[];
    sections: Section[];
    materials: Material[];
    notes?: string[];
}
