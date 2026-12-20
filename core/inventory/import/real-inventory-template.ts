import type {
  SanitizedFloorPlanCode,
  StandardBedroomLabel,
  VerifiedHousingLocation,
} from "./types";

export type RealInventorySourceConfidence = "confirmed" | "needs_review";

export type RealInventoryBuildingType =
  | "apartment"
  | "residence_hall"
  | "crestline";

export type RealInventoryRoom = {
  id: string;
  label: StandardBedroomLabel | "Room";
  sourceLabels?: string[];
  notes?: string;
};

export type RealInventoryCommonSpace = {
  id: string;
  displayName: "Common" | "Kitchen" | "Laundry" | "Lounge";
  inspectable: true;
  notes?: string;
  sourceConfidence: RealInventorySourceConfidence;
};

export type RealInventoryUnit = {
  id: string;
  displayName: string;
  floorId: string;
  floorPlanCode: SanitizedFloorPlanCode;
  unitType: "apartment" | "residence_hall_room" | "crestline_unit";
  rooms: RealInventoryRoom[];
  sharedBathGroupId?: string;
  notes?: string;
  sourceConfidence: RealInventorySourceConfidence;
};

export type RealInventoryFloor = {
  id: string;
  displayName: string;
  level: number;
  units: RealInventoryUnit[];
  commonSpaces?: RealInventoryCommonSpace[];
  notes?: string;
  sourceConfidence: RealInventorySourceConfidence;
};

export type RealInventoryBuilding = {
  id: string;
  displayName: string;
  location: VerifiedHousingLocation;
  housingArea: "Harborview Apartments" | "Harborview Residence Halls" | "Crestline Village";
  buildingType: RealInventoryBuildingType;
  floors: RealInventoryFloor[];
  notes: string;
  sourceConfidence: RealInventorySourceConfidence;
};

export type RealInventorySummary = {
  buildingCount: number;
  floorCount: number;
  exampleUnitCount: number;
  confirmedBuildingCount: number;
  needsReviewBuildingCount: number;
  locations: VerifiedHousingLocation[];
  housingAreas: RealInventoryBuilding["housingArea"][];
};

export type RealInventoryBuildingAudit = {
  buildingId: string;
  displayName: string;
  location: VerifiedHousingLocation;
  housingArea: RealInventoryBuilding["housingArea"];
  buildingType: RealInventoryBuildingType;
  sourceConfidence: RealInventorySourceConfidence;
  floorCount: number;
  physicalUnitOrRoomCount: number;
  standardBedroomLabelCount: number;
  commonSpaceCount: number;
  sharedRelationshipCount: number;
  floorPlanMix: Partial<Record<SanitizedFloorPlanCode, number>>;
  floorPlanLabelTotals: Partial<Record<SanitizedFloorPlanCode, number>>;
  comparisonNotes: string[];
  ignoredStructuralRows: string[];
};

export type RealInventoryDuplicateId = {
  id: string;
  paths: string[];
};

export type RealInventoryFloorWarning = {
  buildingId: string;
  buildingName: string;
  floorId: string;
  floorName: string;
};

export type RealInventoryAudit = {
  totalsByLocation: Record<VerifiedHousingLocation, number>;
  totalsByHousingArea: Record<RealInventoryBuilding["housingArea"], number>;
  buildingTypeTotals: Record<RealInventoryBuildingType, number>;
  harborviewApartmentBuildingCount: number;
  harborviewResidenceHallBuildingCount: number;
  crestlineVillageBuildingCount: number;
  totalBuildings: number;
  totalFloors: number;
  totalPhysicalUnitsOrRooms: number;
  totalStandardBedroomLabels: number;
  totalCommonSpaces: number;
  totalSharedRelationships: number;
  totalFloorPlanLabelTotals: Partial<Record<SanitizedFloorPlanCode, number>>;
  sourceConfidenceCounts: {
    buildings: Record<RealInventorySourceConfidence, number>;
    allRecords: Record<RealInventorySourceConfidence, number>;
  };
  buildingsStillNeedsReview: Array<{ id: string; displayName: string }>;
  duplicateStableIds: RealInventoryDuplicateId[];
  emptyBuildings: Array<{ id: string; displayName: string }>;
  floorsWithNoUnitsOrRooms: RealInventoryFloorWarning[];
  buildings: RealInventoryBuildingAudit[];
};

export type AvailableFloorPlansByBuildingReportRow = {
  buildingName: string;
  floorPlan: SanitizedFloorPlanCode;
  count: number;
};

export type AvailableFloorPlansByBuildingReport = {
  reportTitle: "Available Floor Plans by Building";
  generatedAt: string;
  totalRecords: number;
  totalLabels: number;
  comparisonNotes: string[];
  rows: AvailableFloorPlansByBuildingReportRow[];
};

export type PhysicalInventorySummaryReport = {
  reportTitle: "Verified Physical Inventory Summary";
  generatedAt: string;
  totalBuildings: number;
  totalFloors: number;
  totalPhysicalUnitsOrRooms: number;
  totalStandardBedroomLabels: number;
  totalCommonSpaces: number;
  totalSharedRelationships: number;
  totalsByLocation: Record<VerifiedHousingLocation, number>;
  totalsByHousingArea: Record<RealInventoryBuilding["housingArea"], number>;
  totalsByBuildingType: Record<RealInventoryBuildingType, number>;
};

export type BuildingInventoryDetailReport = RealInventoryBuildingAudit & {
  reportTitle: "Verified Building Inventory Detail";
  generatedAt: string;
  buildingId: string;
  notes: string;
  floors: RealInventoryFloor[];
};

export type StarRezFloorPlanComparisonStatus =
  | "match"
  | "mismatch"
  | "missing_in_internal"
  | "missing_in_external";

export type StarRezFloorPlanComparisonTarget = {
  buildingName: string;
  floorPlan: SanitizedFloorPlanCode;
  count: number;
};

export type StarRezFloorPlanComparisonRow = {
  buildingName: string;
  floorPlan: SanitizedFloorPlanCode;
  starRezCount: number;
  internalVerifiedCount: number;
  difference: number;
  status: StarRezFloorPlanComparisonStatus;
  resolution?: "accepted_report_counting_issue" | "known_report_mismatch";
  acceptedMismatchReason?: string;
};

export type StarRezFloorPlanComparisonReport = {
  reportTitle: "External Floor Plan Comparison";
  totalStarRezLabels: number;
  totalInternalLabels: number;
  totalDifference: number;
  matchingRecordCount: number;
  mismatchingRecordCount: number;
  missingInInternalCount: number;
  missingInStarRezCount: number;
  comparisonNotes: string[];
  rows: StarRezFloorPlanComparisonRow[];
};

function bedroomRooms(labels: StandardBedroomLabel[]): RealInventoryRoom[] {
  return labels.map((label) => ({
    id: `room-${label.toLowerCase()}`,
    label,
  }));
}

function harborviewApartmentUnit(
  buildingNumber: string,
  floorLevel: number,
  unitNumber: string,
  floorPlanCode: "4X2" | "2X1" | "Studio (1A)" | "1X1 S",
): RealInventoryUnit {
  const floorId = `harborview-apartments-building-${buildingNumber}-floor-${floorLevel}`;
  const roomLabels: StandardBedroomLabel[] =
    floorPlanCode === "4X2"
      ? ["A", "B", "C", "D"]
      : floorPlanCode === "Studio (1A)"
        ? ["A"]
        : ["A", "B"];

  return {
    id: `harborview-apartments-building-${buildingNumber}-unit-${unitNumber}`,
    displayName: `Unit ${unitNumber}`,
    floorId,
    floorPlanCode,
    unitType: "apartment",
    rooms: bedroomRooms(roomLabels),
    notes: `Verified structural ${floorPlanCode} apartment. Standard room labels only; no occupancy data included.`,
    sourceConfidence: "confirmed",
  };
}

function apartmentUnit(
  unitNumber: string,
  floorPlanCode: "4X2" | "2X1",
): RealInventoryUnit {
  return harborviewApartmentUnit("0", 0, unitNumber, floorPlanCode);
}

function buildingOneApartmentUnit(
  unitNumber: string,
  floorPlanCode: "4X2" | "2X1",
): RealInventoryUnit {
  return harborviewApartmentUnit("1", 1, unitNumber, floorPlanCode);
}

function buildingTwoApartmentUnit(
  unitNumber: string,
  floorPlanCode: "2X1" | "Studio (1A)" | "1X1 S",
): RealInventoryUnit {
  return harborviewApartmentUnit("2", 2, unitNumber, floorPlanCode);
}

function buildingThreeApartmentUnit(
  unitNumber: string,
  floorPlanCode: "4X2" | "2X1",
): RealInventoryUnit {
  return harborviewApartmentUnit("3", 3, unitNumber, floorPlanCode);
}

function verifiedHarborviewApartmentBuilding(
  buildingNumber: string,
  unitPlans: Array<{
    unitNumber: string;
    floorPlanCode: "4X2" | "2X1" | "Studio (1A)" | "1X1 S";
  }>,
  ignoredRows: string[],
  comparisonNote = "",
): RealInventoryBuilding {
  const ignoredRowsNote =
    ignoredRows.length > 0
      ? ` Duplicate/flex rows ${ignoredRows.join(", ")} intentionally ignored.`
      : "";
  const appendedComparisonNote =
    comparisonNote.length > 0 ? ` ${comparisonNote}` : "";

  return {
    id: `harborview-apartments-building-${buildingNumber}`,
    displayName: `Building ${buildingNumber}`,
    location: "Harborview",
    housingArea: "Harborview Apartments",
    buildingType: "apartment",
    floors: [
      {
        id: `harborview-apartments-building-${buildingNumber}-floor-${buildingNumber}`,
        displayName: `Floor ${buildingNumber}`,
        level: Number(buildingNumber),
        sourceConfidence: "confirmed",
        notes: `Structural floor scaffold for manually verified Building ${buildingNumber} units.${ignoredRowsNote}${appendedComparisonNote}`,
        units: unitPlans.map((unit) =>
          harborviewApartmentUnit(
            buildingNumber,
            Number(buildingNumber),
            unit.unitNumber,
            unit.floorPlanCode,
          ),
        ),
      },
    ],
    notes: `Building ${buildingNumber} manually verified from the structural report.${ignoredRowsNote}${appendedComparisonNote} No resident, booking, or occupancy data included.`,
    sourceConfidence: "confirmed",
  };
}

function residenceHallRoom(
  buildingId: string,
  buildingName: string,
  floorId: string,
  roomNumber: string,
): RealInventoryUnit {
  return {
    id: `${buildingId}-room-${roomNumber}`,
    displayName: `${buildingName} Room ${roomNumber}`,
    floorId,
    floorPlanCode: "Private Bathroom",
    unitType: "residence_hall_room",
    rooms: [
      {
        id: "room",
        label: "Room",
        sourceLabels: ["A"],
        notes:
          "Simple/private residence hall room. A2 duplicate/flex-style rows are ignored and do not create extra rooms.",
      },
    ],
    notes: "MA.RH 1X1 Private structural room; no occupancy data included.",
    sourceConfidence: "confirmed",
  };
}

function floorCommonSpaces(
  buildingId: string,
  floorLevel: number,
  spaces: RealInventoryCommonSpace["displayName"][],
): RealInventoryCommonSpace[] {
  return spaces.map((space) => ({
    id: `${buildingId}-floor-${floorLevel}-${space.toLowerCase()}`,
    displayName: space,
    inspectable: true,
    notes: "Structural common space only; no cleaning status included.",
    sourceConfidence: "confirmed",
  }));
}

function roomRange(prefix: number, start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) =>
    `${prefix}${String(start + index).padStart(2, "0")}`,
  );
}

function verifiedSimpleResidenceHallBuilding(
  buildingId: string,
  buildingName: string,
  floorRoomNumbers: Array<{ floorLevel: number; roomNumbers: string[] }>,
  commonSpaces: RealInventoryCommonSpace["displayName"][],
): RealInventoryBuilding {
  return {
    id: buildingId,
    displayName: buildingName,
    location: "Harborview",
    housingArea: "Harborview Residence Halls",
    buildingType: "residence_hall",
    floors: floorRoomNumbers.map((floor) => {
      const floorId = `${buildingId}-floor-${floor.floorLevel}`;

      return {
        id: floorId,
        displayName: `Floor ${floor.floorLevel}`,
        level: floor.floorLevel,
        sourceConfidence: "confirmed",
        commonSpaces: floorCommonSpaces(
          buildingId,
          floor.floorLevel,
          commonSpaces,
        ),
        notes:
          "Simple/private residence hall floor manually verified from the structural room list. A2 duplicate/flex-style rows intentionally ignored.",
        units: floor.roomNumbers.map((roomNumber) =>
          residenceHallRoom(buildingId, buildingName, floorId, roomNumber),
        ),
      };
    }),
    notes:
      "Simple/private residence hall manually verified from the structural report / structural room list. A2 duplicate/flex-style rows ignored; no resident, booking, occupancy, cleaning status, or shared-bath pairing data included.",
    sourceConfidence: "confirmed",
  };
}

function traditionalResidenceHallRoom(
  buildingId: string,
  buildingName: string,
  floorId: string,
  roomNumber: string,
  sourceLabels: string[] = ["A", "B"],
): RealInventoryUnit {
  return {
    id: `${buildingId}-room-${roomNumber}`,
    displayName: `${buildingName} Room ${roomNumber}`,
    floorId,
    floorPlanCode: "Traditional Residence Hall",
    unitType: "residence_hall_room",
    rooms: [
      {
        id: "room",
        label: "Room",
        sourceLabels,
        notes:
          "Traditional residence hall room. Source bed labels are modeled inside one physical room; A2 BedClosed rows do not create extra physical rooms.",
      },
    ],
    notes:
      "MA.RH Traditional structural room; no resident, booking, occupancy, cleaning status, gender, or room-space ID data included.",
    sourceConfidence: "confirmed",
  };
}

function mixedTraditionalResidenceHallRoom(
  buildingId: string,
  buildingName: string,
  floorId: string,
  roomNumber: string,
  roomType: "Traditional" | "Private",
  traditionalSourceLabels: string[] = ["A", "B"],
): RealInventoryUnit {
  return roomType === "Private"
    ? residenceHallRoom(buildingId, buildingName, floorId, roomNumber)
    : traditionalResidenceHallRoom(
        buildingId,
        buildingName,
        floorId,
        roomNumber,
        traditionalSourceLabels,
      );
}

function verifiedMixedTraditionalResidenceHallBuilding(
  buildingId: string,
  buildingName: string,
  floorRoomNumbers: Array<{
    floorLevel: number;
    roomNumbers: string[];
    privateRoomNumbers: string[];
    oneLabelTraditionalRoomNumbers?: string[];
  }>,
  commonSpaces: RealInventoryCommonSpace["displayName"][],
  notes: string,
): RealInventoryBuilding {
  return {
    id: buildingId,
    displayName: buildingName,
    location: "Harborview",
    housingArea: "Harborview Residence Halls",
    buildingType: "residence_hall",
    floors: floorRoomNumbers.map((floor) => {
      const floorId = `${buildingId}-floor-${floor.floorLevel}`;
      const privateRoomNumbers = new Set(floor.privateRoomNumbers);
      const oneLabelTraditionalRoomNumbers = new Set(
        floor.oneLabelTraditionalRoomNumbers ?? [],
      );

      return {
        id: floorId,
        displayName: `Floor ${floor.floorLevel}`,
        level: floor.floorLevel,
        sourceConfidence: "confirmed",
        commonSpaces: floorCommonSpaces(
          buildingId,
          floor.floorLevel,
          commonSpaces,
        ),
        notes:
          "Mixed traditional/private residence hall floor corrected from structural room-space lookup. A2 BedClosed rows are intentionally ignored for physical inventory.",
        units: floor.roomNumbers.map((roomNumber) =>
          mixedTraditionalResidenceHallRoom(
            buildingId,
            buildingName,
            floorId,
            roomNumber,
            privateRoomNumbers.has(roomNumber) ? "Private" : "Traditional",
            oneLabelTraditionalRoomNumbers.has(roomNumber) ? ["A"] : ["A", "B"],
          ),
        ),
      };
    }),
    notes,
    sourceConfidence: "confirmed",
  };
}

function roomList(roomNumbers: string[]) {
  return roomNumbers;
}

function sharedResidenceHallRoom(
  buildingId: string,
  buildingName: string,
  floorId: string,
  roomNumber: string,
): RealInventoryUnit {
  return {
    id: `${buildingId}-room-${roomNumber}`,
    displayName: `${buildingName} Room ${roomNumber}`,
    floorId,
    floorPlanCode: "Shared Bathroom",
    unitType: "residence_hall_room",
    rooms: [
      {
        id: "room",
        label: "Room",
        sourceLabels: ["A", "B"],
        notes:
          "Shared residence hall room. A/B labels are modeled inside one physical room, not as separate rooms.",
      },
    ],
    notes:
      "MA.RH 1X1 Shared structural room; A/B labels are capacity labels only and no occupancy data is included.",
    sourceConfidence: "confirmed",
  };
}

function verifiedSharedResidenceHallBuilding(
  buildingId: string,
  buildingName: string,
  floorRoomNumbers: Array<{ floorLevel: number; roomNumbers: string[] }>,
  commonSpaces: RealInventoryCommonSpace["displayName"][],
): RealInventoryBuilding {
  return {
    id: buildingId,
    displayName: buildingName,
    location: "Harborview",
    housingArea: "Harborview Residence Halls",
    buildingType: "residence_hall",
    floors: floorRoomNumbers.map((floor) => {
      const floorId = `${buildingId}-floor-${floor.floorLevel}`;

      return {
        id: floorId,
        displayName: `Floor ${floor.floorLevel}`,
        level: floor.floorLevel,
        sourceConfidence: "confirmed",
        commonSpaces: floorCommonSpaces(
          buildingId,
          floor.floorLevel,
          commonSpaces,
        ),
        notes:
          "Shared residence hall floor manually verified from the structural room list. A/B labels are capacity labels inside each physical room.",
        units: floor.roomNumbers.map((roomNumber) =>
          sharedResidenceHallRoom(buildingId, buildingName, floorId, roomNumber),
        ),
      };
    }),
    notes:
      "Shared residence hall manually verified from the structural report / structural room list. A/B labels are represented inside each physical room; no duplicate physical rooms, resident, booking, occupancy, or cleaning status data included.",
    sourceConfidence: "confirmed",
  };
}

function suitePair(firstRoom: string, secondRoom: string) {
  return [firstRoom, secondRoom] as const;
}

function pairedSuiteRooms(
  buildingId: string,
  buildingName: string,
  floorId: string,
  firstRoom: string,
  secondRoom: string,
): RealInventoryUnit[] {
  const sharedBathGroupId = `${buildingId}-shared-bath-${firstRoom}-${secondRoom}`;

  return [firstRoom, secondRoom].map((roomNumber) => ({
    id: `${buildingId}-room-${roomNumber}`,
    displayName: `${buildingName} Room ${roomNumber}`,
    floorId,
    floorPlanCode: "Shared Bathroom",
    unitType: "residence_hall_room",
    rooms: [{ id: "room", label: "Room" }],
    sharedBathGroupId,
    notes:
      "Paired suite-style residence hall room linked by shared-bath relationship metadata; no occupancy data included.",
    sourceConfidence: "confirmed",
  }));
}

function verifiedPairedResidenceHallBuilding(
  buildingId: string,
  buildingName: string,
  floorPlans: Array<{
    floorLevel: number;
    pairs: Array<readonly [string, string]>;
    singles?: string[];
    commonSpaces?: RealInventoryCommonSpace["displayName"][];
  }>,
  comparisonNote = "",
): RealInventoryBuilding {
  const appendedComparisonNote =
    comparisonNote.length > 0 ? ` ${comparisonNote}` : "";

  return {
    id: buildingId,
    displayName: buildingName,
    location: "Harborview",
    housingArea: "Harborview Residence Halls",
    buildingType: "residence_hall",
    floors: floorPlans.map((floor) => {
      const floorId = `${buildingId}-floor-${floor.floorLevel}`;
      const pairedRooms = floor.pairs.flatMap(([firstRoom, secondRoom]) =>
        pairedSuiteRooms(
          buildingId,
          buildingName,
          floorId,
          firstRoom,
          secondRoom,
        ),
      );
      const singleRooms = (floor.singles ?? []).map((roomNumber) =>
        residenceHallRoom(buildingId, buildingName, floorId, roomNumber),
      );

      return {
        id: floorId,
        displayName: `Floor ${floor.floorLevel}`,
        level: floor.floorLevel,
        sourceConfidence: "confirmed",
        commonSpaces: floorCommonSpaces(
          buildingId,
          floor.floorLevel,
          floor.commonSpaces ?? ["Kitchen", "Lounge"],
        ),
        notes: `Paired suite-style residence hall floor manually verified from the structural room list. Slash-pair entries create two physical rooms linked by shared-bath metadata.${appendedComparisonNote}`,
        units: [...pairedRooms, ...singleRooms],
      };
    }),
    notes: `Paired suite-style residence hall manually verified from the structural room list. Slash-pair entries are modeled as separate physical rooms linked by shared-bath metadata; no resident, booking, occupancy, or cleaning status data included.${appendedComparisonNote}`,
    sourceConfidence: "confirmed",
  };
}

function mixedResidenceHallRoom(
  buildingId: string,
  buildingName: string,
  floorId: string,
  roomNumber: string,
  roomType: "Private" | "Suite",
): RealInventoryUnit {
  const isPrivate = roomType === "Private";

  return {
    id: `${buildingId}-room-${roomNumber}`,
    displayName: `${buildingName} Room ${roomNumber}`,
    floorId,
    floorPlanCode: isPrivate ? "Private Bathroom" : "Suite",
    unitType: "residence_hall_room",
    rooms: [
      {
        id: "room",
        label: "Room",
        sourceLabels: ["A"],
        notes:
          "Mixed residence hall room. A2 duplicate/flex-style rows are ignored and do not create extra rooms.",
      },
    ],
    notes: `MA.RH 1X1 ${roomType} structural room; no shared-bath relationship, occupancy data, or cleaning status included.`,
    sourceConfidence: "confirmed",
  };
}

function verifiedMixedResidenceHallBuilding(
  buildingId: string,
  buildingName: string,
  floorRoomNumbers: Array<{
    floorLevel: number;
    roomNumbers: string[];
    privateRoomNumbers: string[];
  }>,
  commonSpaces: RealInventoryCommonSpace["displayName"][],
): RealInventoryBuilding {
  return {
    id: buildingId,
    displayName: buildingName,
    location: "Harborview",
    housingArea: "Harborview Residence Halls",
    buildingType: "residence_hall",
    floors: floorRoomNumbers.map((floor) => {
      const floorId = `${buildingId}-floor-${floor.floorLevel}`;
      const privateRoomNumbers = new Set(floor.privateRoomNumbers);

      return {
        id: floorId,
        displayName: `Floor ${floor.floorLevel}`,
        level: floor.floorLevel,
        sourceConfidence: "confirmed",
        commonSpaces: floorCommonSpaces(
          buildingId,
          floor.floorLevel,
          commonSpaces,
        ),
        notes:
          "Mixed suite/private residence hall floor manually verified from the structural room list. A2 duplicate/flex-style rows intentionally ignored.",
        units: floor.roomNumbers.map((roomNumber) =>
          mixedResidenceHallRoom(
            buildingId,
            buildingName,
            floorId,
            roomNumber,
            privateRoomNumbers.has(roomNumber) ? "Private" : "Suite",
          ),
        ),
      };
    }),
    notes:
      "Mixed suite/private residence hall manually verified from the structural room list. A2 duplicate/flex-style rows, including malformed Birchwood5115-A2-style entries, are ignored; no resident, booking, occupancy, cleaning status, or shared-bath pairing data included.",
    sourceConfidence: "confirmed",
  };
}

function crestlineFloorFromUnit(unitNumber: string) {
  return Number(unitNumber.charAt(1));
}

function crestlineApartmentUnit(
  buildingCode: string,
  unitNumber: string,
  floorPlanCode: "4X4" | "2X2",
): RealInventoryUnit {
  const floorLevel = crestlineFloorFromUnit(unitNumber);
  const roomLabels: StandardBedroomLabel[] =
    floorPlanCode === "4X4" ? ["A", "B", "C", "D"] : ["A", "B"];
  const buildingId = `crestline-village-mv-building-${buildingCode}`;
  const floorId = `${buildingId}-floor-${floorLevel}`;

  return {
    id: `${buildingId}-unit-${unitNumber}`,
    displayName: `Unit ${unitNumber}`,
    floorId,
    floorPlanCode,
    unitType: "crestline_unit",
    rooms: bedroomRooms(roomLabels).map((room) => ({
      ...room,
      sourceLabels: [`${room.label}1`, `${room.label}2`],
      notes:
        "Crestline A1/A2, B1/B2, C1/C2, and D1/D2 labels normalize to standard bedroom labels A-D.",
    })),
    notes:
      "Verified Crestline Village apartment. Secondary A2/B2/C2/D2 labels are normalization inputs only and do not create extra bedrooms.",
    sourceConfidence: "confirmed",
  };
}

function verifiedCrestlineApartmentBuilding(
  buildingCode: string,
  unitPlans: Array<{ unitNumber: string; floorPlanCode: "4X4" | "2X2" }>,
): RealInventoryBuilding {
  const buildingId = `crestline-village-mv-building-${buildingCode}`;
  const floors = [1, 2, 3, 4].map((floorLevel) => ({
    id: `${buildingId}-floor-${floorLevel}`,
    displayName: `Floor ${floorLevel}`,
    level: floorLevel,
    sourceConfidence: "confirmed" as const,
    notes:
      "Crestline Village floor inferred from the second digit of each unit number.",
    units: unitPlans
      .filter((unit) => crestlineFloorFromUnit(unit.unitNumber) === floorLevel)
      .map((unit) =>
        crestlineApartmentUnit(buildingCode, unit.unitNumber, unit.floorPlanCode),
      ),
  }));

  return {
    id: buildingId,
    displayName: `MV Building ${buildingCode}`,
    location: "Crestline Village",
    housingArea: "Crestline Village",
    buildingType: "crestline",
    floors,
    notes:
      "Crestline Village apartment building manually verified from the structural report. A1/A2, B1/B2, C1/C2, and D1/D2 labels are normalized to A-D; no resident, booking, occupancy, or cleaning status data included.",
    sourceConfidence: "confirmed",
  };
}

function crestlineTownhomeUnit(
  buildingCode: string,
  unitNumber: string,
): RealInventoryUnit {
  const buildingId = `crestline-village-mv-building-${buildingCode}`;
  const floorId = `${buildingId}-townhomes`;

  return {
    id: `${buildingId}-unit-${unitNumber}`,
    displayName: `Townhome ${unitNumber}`,
    floorId,
    floorPlanCode: "Townhome",
    unitType: "crestline_unit",
    rooms: bedroomRooms(["A", "B", "C", "D"]).map((room) => ({
      ...room,
      sourceLabels: [`${room.label}1`, `${room.label}2`],
      notes:
        "Crestline townhome A1/A2, B1/B2, C1/C2, and D1/D2 labels normalize to standard bedroom labels A-D.",
    })),
    notes:
      "Verified MV.Townhome structural unit. Townhomes may have internal floors/levels and should support future inspectable spaces such as first-floor kitchen, first-floor living room, first-floor bathroom, second-floor bedrooms/bathrooms, and third-floor bedrooms/bathrooms. Secondary A2/B2/C2/D2 labels do not create extra bedrooms.",
    sourceConfidence: "confirmed",
  };
}

function verifiedCrestlineTownhomeBuilding(
  buildingCode: string,
  unitNumbers: string[],
): RealInventoryBuilding {
  const buildingId = `crestline-village-mv-building-${buildingCode}`;

  return {
    id: buildingId,
    displayName: `MV Building ${buildingCode}`,
    location: "Crestline Village",
    housingArea: "Crestline Village",
    buildingType: "crestline",
    floors: [
      {
        id: `${buildingId}-townhomes`,
        displayName: "Townhomes",
        level: 1,
        sourceConfidence: "confirmed",
        notes:
          "Crestline townhome grouping. Normal apartment floor inference is not used for townhomes.",
        units: unitNumbers.map((unitNumber) =>
          crestlineTownhomeUnit(buildingCode, unitNumber),
        ),
      },
    ],
    notes:
      "Crestline Village townhome building manually verified from the structural report. A1/A2, B1/B2, C1/C2, and D1/D2 labels are normalized to A-D; no resident, booking, occupancy, or cleaning status data included.",
    sourceConfidence: "confirmed",
  };
}

export const realInventoryTemplate: RealInventoryBuilding[] = [
  {
    id: "harborview-apartments-building-0",
    displayName: "Building 0",
    location: "Harborview",
    housingArea: "Harborview Apartments",
    buildingType: "apartment",
    floors: [
      {
        id: "harborview-apartments-building-0-floor-0",
        displayName: "Floor 0",
        level: 0,
        sourceConfidence: "confirmed",
        notes:
          "Structural floor scaffold for manually verified Building 0 units. Duplicate/flex row 0-018-A2 intentionally ignored.",
        units: [
          apartmentUnit("0-001", "4X2"),
          apartmentUnit("0-002", "2X1"),
          apartmentUnit("0-003", "2X1"),
          apartmentUnit("0-004", "4X2"),
          apartmentUnit("0-005", "4X2"),
          apartmentUnit("0-006", "2X1"),
          apartmentUnit("0-007", "2X1"),
          apartmentUnit("0-008", "4X2"),
          apartmentUnit("0-009", "4X2"),
          apartmentUnit("0-010", "2X1"),
          apartmentUnit("0-011", "2X1"),
          apartmentUnit("0-012", "4X2"),
          apartmentUnit("0-013", "4X2"),
          apartmentUnit("0-014", "2X1"),
          apartmentUnit("0-015", "2X1"),
          apartmentUnit("0-016", "4X2"),
          apartmentUnit("0-017", "4X2"),
          apartmentUnit("0-018", "2X1"),
          apartmentUnit("0-019", "2X1"),
          apartmentUnit("0-020", "4X2"),
          apartmentUnit("0-021", "4X2"),
          apartmentUnit("0-022", "2X1"),
          apartmentUnit("0-023", "2X1"),
          apartmentUnit("0-024", "4X2"),
        ],
      },
    ],
    notes:
      "Building 0 manually verified from the structural report. Duplicate/flex row 0-018-A2 ignored; no resident, booking, or occupancy data included.",
    sourceConfidence: "confirmed",
  },
  {
    id: "harborview-apartments-building-1",
    displayName: "Building 1",
    location: "Harborview",
    housingArea: "Harborview Apartments",
    buildingType: "apartment",
    floors: [
      {
        id: "harborview-apartments-building-1-floor-1",
        displayName: "Floor 1",
        level: 1,
        sourceConfidence: "confirmed",
        notes:
          "Structural floor scaffold for manually verified Building 1 units. Duplicate/flex row 1-122-B2 intentionally ignored.",
        units: [
          buildingOneApartmentUnit("1-101", "4X2"),
          buildingOneApartmentUnit("1-102", "2X1"),
          buildingOneApartmentUnit("1-103", "2X1"),
          buildingOneApartmentUnit("1-104", "2X1"),
          buildingOneApartmentUnit("1-105", "2X1"),
          buildingOneApartmentUnit("1-106", "2X1"),
          buildingOneApartmentUnit("1-107", "2X1"),
          buildingOneApartmentUnit("1-108", "2X1"),
          buildingOneApartmentUnit("1-109", "2X1"),
          buildingOneApartmentUnit("1-110", "2X1"),
          buildingOneApartmentUnit("1-111", "2X1"),
          buildingOneApartmentUnit("1-112", "4X2"),
          buildingOneApartmentUnit("1-113", "4X2"),
          buildingOneApartmentUnit("1-114", "2X1"),
          buildingOneApartmentUnit("1-115", "2X1"),
          buildingOneApartmentUnit("1-116", "2X1"),
          buildingOneApartmentUnit("1-117", "2X1"),
          buildingOneApartmentUnit("1-118", "2X1"),
          buildingOneApartmentUnit("1-119", "2X1"),
          buildingOneApartmentUnit("1-120", "2X1"),
          buildingOneApartmentUnit("1-121", "2X1"),
          buildingOneApartmentUnit("1-122", "2X1"),
          buildingOneApartmentUnit("1-123", "2X1"),
          buildingOneApartmentUnit("1-124", "4X2"),
          buildingOneApartmentUnit("1-125", "4X2"),
          buildingOneApartmentUnit("1-126", "2X1"),
          buildingOneApartmentUnit("1-127", "2X1"),
          buildingOneApartmentUnit("1-128", "2X1"),
          buildingOneApartmentUnit("1-129", "2X1"),
          buildingOneApartmentUnit("1-130", "2X1"),
          buildingOneApartmentUnit("1-131", "2X1"),
          buildingOneApartmentUnit("1-132", "4X2"),
        ],
      },
    ],
    notes:
      "Building 1 manually verified from the structural report. Duplicate/flex row 1-122-B2 ignored; no resident, booking, or occupancy data included.",
    sourceConfidence: "confirmed",
  },
  {
    id: "harborview-apartments-building-2",
    displayName: "Building 2",
    location: "Harborview",
    housingArea: "Harborview Apartments",
    buildingType: "apartment",
    floors: [
      {
        id: "harborview-apartments-building-2-floor-2",
        displayName: "Floor 2",
        level: 2,
        sourceConfidence: "confirmed",
        notes:
          "Structural floor scaffold for manually verified Building 2 units. Duplicate/flex rows 2-203-B2 and 2-215-B2 intentionally ignored.",
        units: [
          buildingTwoApartmentUnit("2-201", "Studio (1A)"),
          buildingTwoApartmentUnit("2-202", "Studio (1A)"),
          buildingTwoApartmentUnit("2-203", "2X1"),
          buildingTwoApartmentUnit("2-204", "2X1"),
          buildingTwoApartmentUnit("2-205", "1X1 S"),
          buildingTwoApartmentUnit("2-206", "1X1 S"),
          buildingTwoApartmentUnit("2-207", "1X1 S"),
          buildingTwoApartmentUnit("2-208", "1X1 S"),
          buildingTwoApartmentUnit("2-209", "2X1"),
          buildingTwoApartmentUnit("2-210", "2X1"),
          buildingTwoApartmentUnit("2-211", "Studio (1A)"),
          buildingTwoApartmentUnit("2-212", "Studio (1A)"),
          buildingTwoApartmentUnit("2-213", "Studio (1A)"),
          buildingTwoApartmentUnit("2-214", "Studio (1A)"),
          buildingTwoApartmentUnit("2-215", "2X1"),
          buildingTwoApartmentUnit("2-216", "2X1"),
          buildingTwoApartmentUnit("2-217", "1X1 S"),
          buildingTwoApartmentUnit("2-218", "1X1 S"),
          buildingTwoApartmentUnit("2-219", "1X1 S"),
          buildingTwoApartmentUnit("2-220", "1X1 S"),
          buildingTwoApartmentUnit("2-221", "2X1"),
          buildingTwoApartmentUnit("2-222", "2X1"),
          buildingTwoApartmentUnit("2-223", "Studio (1A)"),
          buildingTwoApartmentUnit("2-224", "Studio (1A)"),
          buildingTwoApartmentUnit("2-225", "2X1"),
          buildingTwoApartmentUnit("2-226", "2X1"),
          buildingTwoApartmentUnit("2-227", "2X1"),
          buildingTwoApartmentUnit("2-228", "2X1"),
        ],
      },
    ],
    notes:
      "Building 2 manually verified from the structural report. Duplicate/flex rows 2-203-B2 and 2-215-B2 ignored; no resident, booking, or occupancy data included.",
    sourceConfidence: "confirmed",
  },
  {
    id: "harborview-apartments-building-3",
    displayName: "Building 3",
    location: "Harborview",
    housingArea: "Harborview Apartments",
    buildingType: "apartment",
    floors: [
      {
        id: "harborview-apartments-building-3-floor-3",
        displayName: "Floor 3",
        level: 3,
        sourceConfidence: "confirmed",
        notes:
          "Structural floor scaffold for manually verified Building 3 units. Duplicate/flex rows 3-311-B2, 3-314-B2, 3-320-A2, 3-321-B2, and 3-328-A2 intentionally ignored.",
        units: [
          buildingThreeApartmentUnit("3-301", "4X2"),
          buildingThreeApartmentUnit("3-302", "2X1"),
          buildingThreeApartmentUnit("3-303", "2X1"),
          buildingThreeApartmentUnit("3-304", "2X1"),
          buildingThreeApartmentUnit("3-305", "2X1"),
          buildingThreeApartmentUnit("3-306", "4X2"),
          buildingThreeApartmentUnit("3-307", "4X2"),
          buildingThreeApartmentUnit("3-308", "2X1"),
          buildingThreeApartmentUnit("3-309", "2X1"),
          buildingThreeApartmentUnit("3-310", "2X1"),
          buildingThreeApartmentUnit("3-311", "2X1"),
          buildingThreeApartmentUnit("3-312", "4X2"),
          buildingThreeApartmentUnit("3-313", "4X2"),
          buildingThreeApartmentUnit("3-314", "2X1"),
          buildingThreeApartmentUnit("3-315", "2X1"),
          buildingThreeApartmentUnit("3-316", "2X1"),
          buildingThreeApartmentUnit("3-317", "2X1"),
          buildingThreeApartmentUnit("3-318", "4X2"),
          buildingThreeApartmentUnit("3-319", "4X2"),
          buildingThreeApartmentUnit("3-320", "2X1"),
          buildingThreeApartmentUnit("3-321", "2X1"),
          buildingThreeApartmentUnit("3-322", "2X1"),
          buildingThreeApartmentUnit("3-323", "2X1"),
          buildingThreeApartmentUnit("3-324", "4X2"),
          buildingThreeApartmentUnit("3-325", "2X1"),
          buildingThreeApartmentUnit("3-326", "2X1"),
          buildingThreeApartmentUnit("3-327", "2X1"),
          buildingThreeApartmentUnit("3-328", "2X1"),
        ],
      },
    ],
    notes:
      "Building 3 manually verified from the structural report. Duplicate/flex rows 3-311-B2, 3-314-B2, 3-320-A2, 3-321-B2, and 3-328-A2 ignored; no resident, booking, or occupancy data included.",
    sourceConfidence: "confirmed",
  },
  verifiedHarborviewApartmentBuilding(
    "4",
    [
      { unitNumber: "4-401", floorPlanCode: "4X2" },
      { unitNumber: "4-402", floorPlanCode: "2X1" },
      { unitNumber: "4-403", floorPlanCode: "2X1" },
      { unitNumber: "4-404", floorPlanCode: "2X1" },
      { unitNumber: "4-405", floorPlanCode: "2X1" },
      { unitNumber: "4-406", floorPlanCode: "4X2" },
      { unitNumber: "4-407", floorPlanCode: "4X2" },
      { unitNumber: "4-408", floorPlanCode: "2X1" },
      { unitNumber: "4-409", floorPlanCode: "2X1" },
      { unitNumber: "4-410", floorPlanCode: "2X1" },
      { unitNumber: "4-411", floorPlanCode: "2X1" },
      { unitNumber: "4-412", floorPlanCode: "4X2" },
      { unitNumber: "4-413", floorPlanCode: "4X2" },
      { unitNumber: "4-414", floorPlanCode: "2X1" },
      { unitNumber: "4-415", floorPlanCode: "2X1" },
      { unitNumber: "4-416", floorPlanCode: "2X1" },
      { unitNumber: "4-417", floorPlanCode: "2X1" },
      { unitNumber: "4-418", floorPlanCode: "4X2" },
      { unitNumber: "4-419", floorPlanCode: "4X2" },
      { unitNumber: "4-420", floorPlanCode: "2X1" },
      { unitNumber: "4-421", floorPlanCode: "2X1" },
      { unitNumber: "4-422", floorPlanCode: "2X1" },
      { unitNumber: "4-423", floorPlanCode: "2X1" },
      { unitNumber: "4-424", floorPlanCode: "4X2" },
      { unitNumber: "4-425", floorPlanCode: "2X1" },
      { unitNumber: "4-426", floorPlanCode: "2X1" },
      { unitNumber: "4-427", floorPlanCode: "2X1" },
      { unitNumber: "4-428", floorPlanCode: "2X1" },
    ],
    ["4-402-B2", "4-404-A2", "4-404-B2", "4-415-B2", "4-417-B2"],
  ),
  verifiedHarborviewApartmentBuilding(
    "5",
    [
      { unitNumber: "5-501", floorPlanCode: "4X2" },
      { unitNumber: "5-502", floorPlanCode: "2X1" },
      { unitNumber: "5-503", floorPlanCode: "2X1" },
      { unitNumber: "5-504", floorPlanCode: "4X2" },
      { unitNumber: "5-505", floorPlanCode: "4X2" },
      { unitNumber: "5-506", floorPlanCode: "2X1" },
      { unitNumber: "5-507", floorPlanCode: "2X1" },
      { unitNumber: "5-508", floorPlanCode: "4X2" },
      { unitNumber: "5-509", floorPlanCode: "4X2" },
      { unitNumber: "5-510", floorPlanCode: "2X1" },
      { unitNumber: "5-511", floorPlanCode: "2X1" },
      { unitNumber: "5-512", floorPlanCode: "4X2" },
      { unitNumber: "5-513", floorPlanCode: "4X2" },
      { unitNumber: "5-514", floorPlanCode: "2X1" },
      { unitNumber: "5-515", floorPlanCode: "2X1" },
      { unitNumber: "5-516", floorPlanCode: "4X2" },
      { unitNumber: "5-517", floorPlanCode: "4X2" },
      { unitNumber: "5-518", floorPlanCode: "2X1" },
      { unitNumber: "5-519", floorPlanCode: "2X1" },
      { unitNumber: "5-520", floorPlanCode: "4X2" },
      { unitNumber: "5-521", floorPlanCode: "4X2" },
      { unitNumber: "5-522", floorPlanCode: "2X1" },
      { unitNumber: "5-523", floorPlanCode: "2X1" },
      { unitNumber: "5-524", floorPlanCode: "4X2" },
    ],
    [],
  ),
  verifiedHarborviewApartmentBuilding(
    "6",
    [
      { unitNumber: "6-601", floorPlanCode: "4X2" },
      { unitNumber: "6-602", floorPlanCode: "2X1" },
      { unitNumber: "6-603", floorPlanCode: "2X1" },
      { unitNumber: "6-604", floorPlanCode: "2X1" },
      { unitNumber: "6-605", floorPlanCode: "2X1" },
      { unitNumber: "6-606", floorPlanCode: "4X2" },
      { unitNumber: "6-607", floorPlanCode: "4X2" },
      { unitNumber: "6-608", floorPlanCode: "2X1" },
      { unitNumber: "6-609", floorPlanCode: "2X1" },
      { unitNumber: "6-610", floorPlanCode: "2X1" },
      { unitNumber: "6-611", floorPlanCode: "2X1" },
      { unitNumber: "6-612", floorPlanCode: "4X2" },
      { unitNumber: "6-613", floorPlanCode: "4X2" },
      { unitNumber: "6-614", floorPlanCode: "2X1" },
      { unitNumber: "6-615", floorPlanCode: "2X1" },
      { unitNumber: "6-616", floorPlanCode: "2X1" },
      { unitNumber: "6-617", floorPlanCode: "2X1" },
      { unitNumber: "6-618", floorPlanCode: "4X2" },
      { unitNumber: "6-619", floorPlanCode: "4X2" },
      { unitNumber: "6-620", floorPlanCode: "2X1" },
      { unitNumber: "6-621", floorPlanCode: "2X1" },
      { unitNumber: "6-622", floorPlanCode: "2X1" },
      { unitNumber: "6-623", floorPlanCode: "2X1" },
      { unitNumber: "6-624", floorPlanCode: "4X2" },
      { unitNumber: "6-625", floorPlanCode: "4X2" },
      { unitNumber: "6-626", floorPlanCode: "2X1" },
      { unitNumber: "6-627", floorPlanCode: "2X1" },
      { unitNumber: "6-628", floorPlanCode: "2X1" },
      { unitNumber: "6-629", floorPlanCode: "2X1" },
      { unitNumber: "6-630", floorPlanCode: "4X2" },
      { unitNumber: "6-631", floorPlanCode: "4X2" },
      { unitNumber: "6-632", floorPlanCode: "2X1" },
      { unitNumber: "6-633", floorPlanCode: "2X1" },
      { unitNumber: "6-634", floorPlanCode: "2X1" },
      { unitNumber: "6-635", floorPlanCode: "2X1" },
      { unitNumber: "6-636", floorPlanCode: "4X2" },
    ],
    ["6-609-A2", "6-610-B2", "6-617-B2", "6-620-A2", "6-633-B2", "6-634-A2"],
  ),
  verifiedHarborviewApartmentBuilding(
    "7",
    [
      { unitNumber: "7-701", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-702", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-703", floorPlanCode: "2X1" },
      { unitNumber: "7-704", floorPlanCode: "2X1" },
      { unitNumber: "7-705", floorPlanCode: "1X1 S" },
      { unitNumber: "7-706", floorPlanCode: "1X1 S" },
      { unitNumber: "7-707", floorPlanCode: "1X1 S" },
      { unitNumber: "7-708", floorPlanCode: "1X1 S" },
      { unitNumber: "7-709", floorPlanCode: "2X1" },
      { unitNumber: "7-710", floorPlanCode: "2X1" },
      { unitNumber: "7-711", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-712", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-713", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-714", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-715", floorPlanCode: "2X1" },
      { unitNumber: "7-716", floorPlanCode: "2X1" },
      { unitNumber: "7-717", floorPlanCode: "1X1 S" },
      { unitNumber: "7-718", floorPlanCode: "1X1 S" },
      { unitNumber: "7-719", floorPlanCode: "1X1 S" },
      { unitNumber: "7-720", floorPlanCode: "1X1 S" },
      { unitNumber: "7-721", floorPlanCode: "2X1" },
      { unitNumber: "7-722", floorPlanCode: "2X1" },
      { unitNumber: "7-723", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-724", floorPlanCode: "Studio (1A)" },
      { unitNumber: "7-725", floorPlanCode: "2X1" },
      { unitNumber: "7-726", floorPlanCode: "2X1" },
      { unitNumber: "7-727", floorPlanCode: "2X1" },
      { unitNumber: "7-728", floorPlanCode: "2X1" },
    ],
    ["7-727-A2"],
    "Floor-plan summary report shows 7 Studio (1A) spaces, but direct lookup confirmed 8 Studio units including 7-711; this known report mismatch is being escalated.",
  ),
  verifiedHarborviewApartmentBuilding(
    "8",
    [
      { unitNumber: "8-801", floorPlanCode: "4X2" },
      { unitNumber: "8-802", floorPlanCode: "2X1" },
      { unitNumber: "8-803", floorPlanCode: "2X1" },
      { unitNumber: "8-804", floorPlanCode: "2X1" },
      { unitNumber: "8-805", floorPlanCode: "2X1" },
      { unitNumber: "8-806", floorPlanCode: "4X2" },
      { unitNumber: "8-807", floorPlanCode: "4X2" },
      { unitNumber: "8-808", floorPlanCode: "2X1" },
      { unitNumber: "8-809", floorPlanCode: "2X1" },
      { unitNumber: "8-810", floorPlanCode: "2X1" },
      { unitNumber: "8-811", floorPlanCode: "2X1" },
      { unitNumber: "8-812", floorPlanCode: "4X2" },
      { unitNumber: "8-813", floorPlanCode: "4X2" },
      { unitNumber: "8-814", floorPlanCode: "2X1" },
      { unitNumber: "8-815", floorPlanCode: "2X1" },
      { unitNumber: "8-816", floorPlanCode: "2X1" },
      { unitNumber: "8-817", floorPlanCode: "2X1" },
      { unitNumber: "8-818", floorPlanCode: "4X2" },
      { unitNumber: "8-819", floorPlanCode: "4X2" },
      { unitNumber: "8-820", floorPlanCode: "2X1" },
      { unitNumber: "8-821", floorPlanCode: "2X1" },
      { unitNumber: "8-822", floorPlanCode: "2X1" },
      { unitNumber: "8-823", floorPlanCode: "2X1" },
      { unitNumber: "8-824", floorPlanCode: "4X2" },
      { unitNumber: "8-825", floorPlanCode: "4X2" },
      { unitNumber: "8-826", floorPlanCode: "2X1" },
      { unitNumber: "8-827", floorPlanCode: "2X1" },
      { unitNumber: "8-828", floorPlanCode: "2X1" },
      { unitNumber: "8-829", floorPlanCode: "2X1" },
      { unitNumber: "8-830", floorPlanCode: "4X2" },
      { unitNumber: "8-831", floorPlanCode: "4X2" },
      { unitNumber: "8-832", floorPlanCode: "2X1" },
      { unitNumber: "8-833", floorPlanCode: "2X1" },
      { unitNumber: "8-834", floorPlanCode: "2X1" },
      { unitNumber: "8-835", floorPlanCode: "2X1" },
      { unitNumber: "8-836", floorPlanCode: "4X2" },
    ],
    ["8-816-A2", "8-832-A2", "8-834-A2"],
  ),
  verifiedHarborviewApartmentBuilding(
    "9",
    [
      { unitNumber: "9-901", floorPlanCode: "2X1" },
      { unitNumber: "9-902", floorPlanCode: "2X1" },
      { unitNumber: "9-903", floorPlanCode: "2X1" },
      { unitNumber: "9-904", floorPlanCode: "2X1" },
      { unitNumber: "9-905", floorPlanCode: "2X1" },
      { unitNumber: "9-906", floorPlanCode: "4X2" },
      { unitNumber: "9-907", floorPlanCode: "4X2" },
      { unitNumber: "9-908", floorPlanCode: "2X1" },
      { unitNumber: "9-909", floorPlanCode: "2X1" },
      { unitNumber: "9-910", floorPlanCode: "2X1" },
      { unitNumber: "9-911", floorPlanCode: "2X1" },
      { unitNumber: "9-912", floorPlanCode: "2X1" },
      { unitNumber: "9-913", floorPlanCode: "2X1" },
      { unitNumber: "9-914", floorPlanCode: "2X1" },
      { unitNumber: "9-915", floorPlanCode: "2X1" },
      { unitNumber: "9-916", floorPlanCode: "2X1" },
      { unitNumber: "9-917", floorPlanCode: "2X1" },
      { unitNumber: "9-918", floorPlanCode: "4X2" },
      { unitNumber: "9-919", floorPlanCode: "4X2" },
      { unitNumber: "9-920", floorPlanCode: "2X1" },
      { unitNumber: "9-921", floorPlanCode: "2X1" },
      { unitNumber: "9-922", floorPlanCode: "2X1" },
      { unitNumber: "9-923", floorPlanCode: "2X1" },
      { unitNumber: "9-924", floorPlanCode: "2X1" },
      { unitNumber: "9-925", floorPlanCode: "2X1" },
      { unitNumber: "9-926", floorPlanCode: "2X1" },
      { unitNumber: "9-927", floorPlanCode: "2X1" },
      { unitNumber: "9-928", floorPlanCode: "2X1" },
      { unitNumber: "9-929", floorPlanCode: "2X1" },
      { unitNumber: "9-930", floorPlanCode: "4X2" },
      { unitNumber: "9-931", floorPlanCode: "4X2" },
      { unitNumber: "9-932", floorPlanCode: "2X1" },
      { unitNumber: "9-933", floorPlanCode: "2X1" },
      { unitNumber: "9-934", floorPlanCode: "2X1" },
      { unitNumber: "9-935", floorPlanCode: "2X1" },
      { unitNumber: "9-936", floorPlanCode: "2X1" },
    ],
    ["9-901-A2", "9-909-A2", "9-932-A2", "9-934-A2"],
  ),
  verifiedSimpleResidenceHallBuilding(
    "harborview-residence-halls-anchor",
    "Aspen",
    [
      { floorLevel: 1, roomNumbers: roomRange(101, 1, 21) },
      { floorLevel: 2, roomNumbers: roomRange(102, 1, 21) },
      { floorLevel: 3, roomNumbers: roomRange(103, 1, 21) },
    ],
    ["Kitchen", "Laundry", "Lounge"],
  ),
  verifiedMixedResidenceHallBuilding(
    "harborview-residence-halls-bayside",
    "Birchwood",
    [
      {
        floorLevel: 1,
        roomNumbers: roomRange(51, 2, 36),
        privateRoomNumbers: ["5135"],
      },
      {
        floorLevel: 2,
        roomNumbers: roomRange(52, 1, 36),
        privateRoomNumbers: ["5201", "5235"],
      },
      {
        floorLevel: 3,
        roomNumbers: roomRange(53, 0, 36),
        privateRoomNumbers: ["5335"],
      },
    ],
    ["Kitchen", "Laundry", "Lounge"],
  ),
  verifiedSimpleResidenceHallBuilding(
    "harborview-residence-halls-compass",
    "Cedarpoint",
    [
      { floorLevel: 1, roomNumbers: roomRange(121, 1, 21) },
      { floorLevel: 2, roomNumbers: roomRange(122, 1, 21) },
      { floorLevel: 3, roomNumbers: roomRange(123, 1, 21) },
    ],
    ["Kitchen", "Laundry", "Lounge"],
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-coral",
    "Dogwood",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("8101", "8103"),
          suitePair("8102", "8104"),
          suitePair("8105", "8107"),
          suitePair("8106", "8108"),
          suitePair("8109", "8111"),
          suitePair("8110", "8112"),
          suitePair("8113", "8115"),
          suitePair("8114", "8116"),
          suitePair("8117", "8119"),
          suitePair("8118", "8120"),
          suitePair("8121", "8123"),
          suitePair("8122", "8124"),
        ],
        singles: ["8125"],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("8201", "8203"),
          suitePair("8202", "8204"),
          suitePair("8205", "8207"),
          suitePair("8206", "8208"),
          suitePair("8209", "8211"),
          suitePair("8210", "8212"),
          suitePair("8213", "8215"),
          suitePair("8214", "8216"),
          suitePair("8217", "8219"),
          suitePair("8218", "8220"),
          suitePair("8221", "8223"),
          suitePair("8222", "8224"),
        ],
        singles: ["8225"],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("8301", "8303"),
          suitePair("8302", "8304"),
          suitePair("8305", "8307"),
          suitePair("8306", "8308"),
          suitePair("8309", "8311"),
          suitePair("8310", "8312"),
          suitePair("8313", "8315"),
          suitePair("8314", "8316"),
          suitePair("8317", "8319"),
          suitePair("8318", "8320"),
          suitePair("8321", "8323"),
          suitePair("8322", "8324"),
        ],
        singles: ["8325"],
      },
    ],
  ),
  verifiedMixedTraditionalResidenceHallBuilding(
    "harborview-residence-halls-dolphin",
    "Elmhurst",
    [
      {
        floorLevel: 1,
        roomNumbers: roomRange(131, 1, 29),
        privateRoomNumbers: roomRange(131, 18, 29),
      },
      {
        floorLevel: 2,
        roomNumbers: roomRange(132, 1, 29),
        privateRoomNumbers: roomRange(132, 18, 29),
      },
      {
        floorLevel: 3,
        roomNumbers: roomRange(133, 1, 29),
        privateRoomNumbers: roomRange(133, 17, 29),
      },
    ],
    ["Kitchen", "Laundry", "Lounge"],
    "Elmhurst corrected from the Room Space Search Results and floor-plan totals. Modeled as 87 physical rooms with MA.RH Traditional and MA.RH 1X1 Private room types; expected label totals are 100 Traditional Residence Hall labels and 37 Private Bathroom labels. A2 BedClosed rows are ignored and do not create extra physical rooms. No resident, booking, occupancy, cleaning status, gender, or room-space ID data included.",
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-harbor",
    "Fairview",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("3102", "3104"),
          suitePair("3103", "3105"),
          suitePair("3106", "3108"),
          suitePair("3107", "3109"),
          suitePair("3110", "3112"),
          suitePair("3111", "3113"),
          suitePair("3114", "3116"),
          suitePair("3115", "3117"),
        ],
        singles: ["3101"],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("3202", "3204"),
          suitePair("3203", "3205"),
          suitePair("3206", "3208"),
          suitePair("3207", "3209"),
          suitePair("3210", "3212"),
          suitePair("3211", "3213"),
          suitePair("3214", "3216"),
          suitePair("3215", "3217"),
        ],
        singles: ["3201"],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("3302", "3304"),
          suitePair("3303", "3305"),
          suitePair("3306", "3308"),
          suitePair("3307", "3309"),
          suitePair("3310", "3312"),
          suitePair("3311", "3313"),
          suitePair("3314", "3316"),
          suitePair("3315", "3317"),
        ],
        singles: ["3301"],
      },
    ],
    "Fairview physical inventory is structurally confirmed: 3101, 3201, and 3301 are MA.RH 1X1 Private, every other currently modeled Fairview room is MA.RH 1X1 Suite, and there are no additional suite pairs. Fairview A2 BedClosed rows in the source system are intentionally ignored for physical inventory and are treated as a report/counting mismatch, not an inventory issue.",
  ),
  verifiedSharedResidenceHallBuilding(
    "harborview-residence-halls-jetty",
    "Grovemont",
    [
      {
        floorLevel: 1,
        roomNumbers: roomList([
          "6101",
          "6102",
          "6103",
          "6104",
          "6105",
          "6106",
          "6107",
          "6108",
          "6109",
          "6110",
          "6112",
          "6113",
          "6114",
          "6115",
          "6116",
          "6117",
          "6118",
          "6119",
          "6120",
          "6122",
        ]),
      },
      {
        floorLevel: 2,
        roomNumbers: roomList([
          "6201",
          "6202",
          "6203",
          "6204",
          "6205",
          "6206",
          "6207",
          "6208",
          "6209",
          "6210",
          "6211",
          "6212",
          "6213",
          "6214",
          "6215",
          "6216",
          "6217",
          "6218",
          "6219",
          "6220",
          "6222",
        ]),
      },
      {
        floorLevel: 3,
        roomNumbers: roomList([
          "6301",
          "6302",
          "6303",
          "6304",
          "6305",
          "6306",
          "6307",
          "6308",
          "6309",
          "6310",
          "6311",
          "6312",
          "6313",
          "6314",
          "6315",
          "6316",
          "6317",
          "6318",
          "6319",
          "6320",
          "6322",
        ]),
      },
    ],
    ["Kitchen", "Laundry", "Lounge"],
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-laguna",
    "Hazelwood",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("1101", "1103"),
          suitePair("1104", "1106"),
          suitePair("1105", "1107"),
          suitePair("1108", "1110"),
          suitePair("1109", "1111"),
          suitePair("1112", "1114"),
          suitePair("1113", "1115"),
          suitePair("1116", "1118"),
          suitePair("1117", "1119"),
          suitePair("1120", "1122"),
          suitePair("1121", "1123"),
          suitePair("1124", "1126"),
        ],
        singles: ["1102"],
        commonSpaces: ["Common", "Kitchen"],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("1200", "1202"),
          suitePair("1201", "1203"),
          suitePair("1204", "1206"),
          suitePair("1205", "1207"),
          suitePair("1208", "1210"),
          suitePair("1209", "1211"),
          suitePair("1212", "1214"),
          suitePair("1213", "1215"),
          suitePair("1216", "1218"),
          suitePair("1217", "1219"),
          suitePair("1220", "1222"),
          suitePair("1221", "1223"),
          suitePair("1224", "1226"),
        ],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("1300", "1302"),
          suitePair("1301", "1303"),
          suitePair("1304", "1306"),
          suitePair("1305", "1307"),
          suitePair("1308", "1310"),
          suitePair("1309", "1311"),
          suitePair("1312", "1314"),
          suitePair("1313", "1315"),
          suitePair("1316", "1318"),
          suitePair("1317", "1319"),
          suitePair("1320", "1322"),
          suitePair("1321", "1323"),
          suitePair("1324", "1326"),
        ],
      },
    ],
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-marina",
    "Ironwood",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("2101", "2103"),
          suitePair("2104", "2106"),
          suitePair("2105", "2107"),
          suitePair("2108", "2110"),
          suitePair("2109", "2111"),
          suitePair("2112", "2114"),
          suitePair("2113", "2115"),
          suitePair("2116", "2118"),
          suitePair("2117", "2119"),
          suitePair("2120", "2122"),
          suitePair("2121", "2123"),
          suitePair("2124", "2126"),
        ],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("2201", "2203"),
          suitePair("2204", "2206"),
          suitePair("2205", "2207"),
          suitePair("2208", "2210"),
          suitePair("2209", "2211"),
          suitePair("2212", "2214"),
          suitePair("2213", "2215"),
          suitePair("2216", "2218"),
          suitePair("2217", "2219"),
          suitePair("2220", "2222"),
          suitePair("2221", "2223"),
          suitePair("2224", "2226"),
        ],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("2300", "2302"),
          suitePair("2301", "2303"),
          suitePair("2304", "2306"),
          suitePair("2305", "2307"),
          suitePair("2308", "2310"),
          suitePair("2309", "2311"),
          suitePair("2312", "2314"),
          suitePair("2313", "2315"),
          suitePair("2316", "2318"),
          suitePair("2317", "2319"),
          suitePair("2320", "2322"),
          suitePair("2321", "2323"),
          suitePair("2324", "2326"),
        ],
      },
    ],
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-pelican",
    "Juniper",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("9102", "9104"),
          suitePair("9103", "9105"),
          suitePair("9106", "9108"),
          suitePair("9107", "9109"),
          suitePair("9110", "9112"),
          suitePair("9111", "9113"),
          suitePair("9114", "9116"),
          suitePair("9115", "9117"),
          suitePair("9118", "9120"),
          suitePair("9119", "9121"),
          suitePair("9122", "9124"),
          suitePair("9123", "9125"),
        ],
        singles: ["9101"],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("9202", "9204"),
          suitePair("9203", "9205"),
          suitePair("9206", "9208"),
          suitePair("9207", "9209"),
          suitePair("9210", "9212"),
          suitePair("9211", "9213"),
          suitePair("9214", "9216"),
          suitePair("9215", "9217"),
          suitePair("9218", "9220"),
          suitePair("9219", "9221"),
          suitePair("9222", "9224"),
          suitePair("9223", "9225"),
        ],
        singles: ["9201"],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("9302", "9304"),
          suitePair("9303", "9305"),
          suitePair("9306", "9308"),
          suitePair("9307", "9309"),
          suitePair("9310", "9312"),
          suitePair("9311", "9313"),
          suitePair("9314", "9316"),
          suitePair("9315", "9317"),
          suitePair("9318", "9320"),
          suitePair("9319", "9321"),
          suitePair("9322", "9324"),
          suitePair("9323", "9325"),
        ],
        singles: ["9301"],
      },
    ],
  ),
  verifiedPairedResidenceHallBuilding(
    "harborview-residence-halls-port",
    "Kestrel",
    [
      {
        floorLevel: 1,
        pairs: [
          suitePair("4101", "4103"),
          suitePair("4104", "4106"),
          suitePair("4105", "4107"),
          suitePair("4108", "4110"),
          suitePair("4112", "4114"),
          suitePair("4116", "4118"),
        ],
        singles: ["4102", "4109"],
      },
      {
        floorLevel: 2,
        pairs: [
          suitePair("4201", "4203"),
          suitePair("4204", "4206"),
          suitePair("4205", "4207"),
          suitePair("4208", "4210"),
          suitePair("4212", "4214"),
          suitePair("4216", "4218"),
        ],
        singles: ["4202", "4209"],
      },
      {
        floorLevel: 3,
        pairs: [
          suitePair("4301", "4303"),
          suitePair("4304", "4306"),
          suitePair("4305", "4307"),
          suitePair("4308", "4310"),
          suitePair("4312", "4314"),
          suitePair("4316", "4318"),
        ],
        singles: ["4302", "4309"],
      },
    ],
  ),
  verifiedSharedResidenceHallBuilding(
    "harborview-residence-halls-surf",
    "Larkridge",
    [
      {
        floorLevel: 1,
        roomNumbers: roomList([
          "7101",
          "7102",
          "7103",
          "7104",
          "7105",
          "7106",
          "7107",
          "7108",
          "7109",
          "7110",
          "7111",
          "7112",
          "7113",
          "7114",
          "7115",
          "7116",
          "7117",
          "7118",
          "7119",
          "7120",
          "7122",
        ]),
      },
      {
        floorLevel: 2,
        roomNumbers: roomList([
          "7201",
          "7202",
          "7203",
          "7204",
          "7205",
          "7206",
          "7207",
          "7208",
          "7209",
          "7210",
          "7211",
          "7212",
          "7213",
          "7214",
          "7215",
          "7216",
          "7217",
          "7218",
          "7219",
          "7220",
          "7222",
        ]),
      },
      {
        floorLevel: 3,
        roomNumbers: roomList([
          "7301",
          "7302",
          "7303",
          "7304",
          "7305",
          "7306",
          "7307",
          "7308",
          "7309",
          "7310",
          "7311",
          "7312",
          "7313",
          "7314",
          "7315",
          "7316",
          "7317",
          "7318",
          "7319",
          "7320",
          "7322",
          "7324",
        ]),
      },
    ],
    ["Kitchen", "Laundry", "Lounge"],
  ),
  verifiedMixedTraditionalResidenceHallBuilding(
    "harborview-residence-halls-tarpon",
    "Magnolia",
    [
      {
        floorLevel: 1,
        roomNumbers: roomRange(111, 1, 29),
        privateRoomNumbers: roomRange(111, 18, 29),
        oneLabelTraditionalRoomNumbers: ["11117"],
      },
      {
        floorLevel: 2,
        roomNumbers: roomRange(112, 1, 29),
        privateRoomNumbers: roomRange(112, 18, 29),
      },
      {
        floorLevel: 3,
        roomNumbers: roomRange(113, 1, 29),
        privateRoomNumbers: roomRange(113, 18, 29),
      },
    ],
    ["Kitchen", "Laundry", "Lounge"],
    "Magnolia corrected from the Room Space Search Results and floor-plan totals. Modeled as 87 physical rooms with MA.RH Traditional and MA.RH 1X1 Private room types; expected label totals are 101 Traditional Residence Hall labels and 36 Private Bathroom labels. A2 BedClosed rows are ignored and do not create extra physical rooms. No resident, booking, occupancy, cleaning status, gender, or room-space ID data included.",
  ),
  verifiedCrestlineApartmentBuilding(
    "01",
    [
      { unitNumber: "1101", floorPlanCode: "4X4" },
      { unitNumber: "1103", floorPlanCode: "4X4" },
      { unitNumber: "1104", floorPlanCode: "4X4" },
      { unitNumber: "1105", floorPlanCode: "4X4" },
      { unitNumber: "1106", floorPlanCode: "4X4" },
      { unitNumber: "1112", floorPlanCode: "4X4" },
      { unitNumber: "1113", floorPlanCode: "4X4" },
      { unitNumber: "1115", floorPlanCode: "4X4" },
      { unitNumber: "1116", floorPlanCode: "4X4" },
      { unitNumber: "1118", floorPlanCode: "4X4" },
      { unitNumber: "1201", floorPlanCode: "4X4" },
      { unitNumber: "1203", floorPlanCode: "4X4" },
      { unitNumber: "1204", floorPlanCode: "4X4" },
      { unitNumber: "1205", floorPlanCode: "4X4" },
      { unitNumber: "1206", floorPlanCode: "4X4" },
      { unitNumber: "1208", floorPlanCode: "4X4" },
      { unitNumber: "1209", floorPlanCode: "4X4" },
      { unitNumber: "1210", floorPlanCode: "2X2" },
      { unitNumber: "1211", floorPlanCode: "4X4" },
      { unitNumber: "1212", floorPlanCode: "4X4" },
      { unitNumber: "1213", floorPlanCode: "4X4" },
      { unitNumber: "1215", floorPlanCode: "4X4" },
      { unitNumber: "1216", floorPlanCode: "4X4" },
      { unitNumber: "1218", floorPlanCode: "4X4" },
      { unitNumber: "1301", floorPlanCode: "4X4" },
      { unitNumber: "1303", floorPlanCode: "4X4" },
      { unitNumber: "1304", floorPlanCode: "4X4" },
      { unitNumber: "1305", floorPlanCode: "4X4" },
      { unitNumber: "1306", floorPlanCode: "4X4" },
      { unitNumber: "1308", floorPlanCode: "4X4" },
      { unitNumber: "1309", floorPlanCode: "4X4" },
      { unitNumber: "1310", floorPlanCode: "2X2" },
      { unitNumber: "1311", floorPlanCode: "4X4" },
      { unitNumber: "1312", floorPlanCode: "4X4" },
      { unitNumber: "1313", floorPlanCode: "4X4" },
      { unitNumber: "1315", floorPlanCode: "4X4" },
      { unitNumber: "1316", floorPlanCode: "4X4" },
      { unitNumber: "1318", floorPlanCode: "4X4" },
      { unitNumber: "1401", floorPlanCode: "4X4" },
      { unitNumber: "1403", floorPlanCode: "4X4" },
      { unitNumber: "1404", floorPlanCode: "4X4" },
      { unitNumber: "1405", floorPlanCode: "4X4" },
      { unitNumber: "1406", floorPlanCode: "4X4" },
      { unitNumber: "1408", floorPlanCode: "4X4" },
      { unitNumber: "1409", floorPlanCode: "4X4" },
      { unitNumber: "1410", floorPlanCode: "2X2" },
      { unitNumber: "1411", floorPlanCode: "4X4" },
      { unitNumber: "1412", floorPlanCode: "4X4" },
      { unitNumber: "1413", floorPlanCode: "4X4" },
      { unitNumber: "1415", floorPlanCode: "4X4" },
      { unitNumber: "1416", floorPlanCode: "4X4" },
      { unitNumber: "1418", floorPlanCode: "4X4" },
    ],
  ),
  verifiedCrestlineApartmentBuilding(
    "02",
    [
      { unitNumber: "2101", floorPlanCode: "4X4" },
      { unitNumber: "2104", floorPlanCode: "4X4" },
      { unitNumber: "2105", floorPlanCode: "4X4" },
      { unitNumber: "2106", floorPlanCode: "4X4" },
      { unitNumber: "2107", floorPlanCode: "4X4" },
      { unitNumber: "2108", floorPlanCode: "4X4" },
      { unitNumber: "2109", floorPlanCode: "2X2" },
      { unitNumber: "2111", floorPlanCode: "4X4" },
      { unitNumber: "2112", floorPlanCode: "4X4" },
      { unitNumber: "2113", floorPlanCode: "4X4" },
      { unitNumber: "2114", floorPlanCode: "4X4" },
      { unitNumber: "2115", floorPlanCode: "4X4" },
      { unitNumber: "2116", floorPlanCode: "4X4" },
      { unitNumber: "2118", floorPlanCode: "4X4" },
      { unitNumber: "2201", floorPlanCode: "4X4" },
      { unitNumber: "2204", floorPlanCode: "4X4" },
      { unitNumber: "2205", floorPlanCode: "4X4" },
      { unitNumber: "2206", floorPlanCode: "4X4" },
      { unitNumber: "2207", floorPlanCode: "4X4" },
      { unitNumber: "2208", floorPlanCode: "4X4" },
      { unitNumber: "2209", floorPlanCode: "2X2" },
      { unitNumber: "2211", floorPlanCode: "4X4" },
      { unitNumber: "2212", floorPlanCode: "4X4" },
      { unitNumber: "2213", floorPlanCode: "4X4" },
      { unitNumber: "2214", floorPlanCode: "4X4" },
      { unitNumber: "2215", floorPlanCode: "4X4" },
      { unitNumber: "2216", floorPlanCode: "4X4" },
      { unitNumber: "2218", floorPlanCode: "4X4" },
      { unitNumber: "2301", floorPlanCode: "4X4" },
      { unitNumber: "2304", floorPlanCode: "4X4" },
      { unitNumber: "2305", floorPlanCode: "4X4" },
      { unitNumber: "2306", floorPlanCode: "4X4" },
      { unitNumber: "2307", floorPlanCode: "4X4" },
      { unitNumber: "2308", floorPlanCode: "4X4" },
      { unitNumber: "2309", floorPlanCode: "2X2" },
      { unitNumber: "2311", floorPlanCode: "4X4" },
      { unitNumber: "2312", floorPlanCode: "4X4" },
      { unitNumber: "2313", floorPlanCode: "4X4" },
      { unitNumber: "2314", floorPlanCode: "4X4" },
      { unitNumber: "2315", floorPlanCode: "4X4" },
      { unitNumber: "2316", floorPlanCode: "4X4" },
      { unitNumber: "2318", floorPlanCode: "4X4" },
      { unitNumber: "2401", floorPlanCode: "4X4" },
      { unitNumber: "2404", floorPlanCode: "4X4" },
      { unitNumber: "2405", floorPlanCode: "4X4" },
      { unitNumber: "2406", floorPlanCode: "4X4" },
      { unitNumber: "2407", floorPlanCode: "4X4" },
      { unitNumber: "2408", floorPlanCode: "4X4" },
      { unitNumber: "2409", floorPlanCode: "2X2" },
      { unitNumber: "2411", floorPlanCode: "4X4" },
      { unitNumber: "2412", floorPlanCode: "4X4" },
      { unitNumber: "2413", floorPlanCode: "4X4" },
      { unitNumber: "2414", floorPlanCode: "4X4" },
      { unitNumber: "2415", floorPlanCode: "4X4" },
      { unitNumber: "2416", floorPlanCode: "4X4" },
      { unitNumber: "2418", floorPlanCode: "4X4" },
    ],
  ),
  verifiedCrestlineTownhomeBuilding(
    "03",
    [
      "3101",
      "3102",
      "3103",
      "3104",
      "3105",
      "3106",
      "3107",
      "3108",
      "3109",
      "3110",
      "3111",
      "3112",
      "3113",
      "3114",
      "3115",
      "3116",
    ],
  ),
  verifiedCrestlineApartmentBuilding(
    "08",
    [
      { unitNumber: "8101", floorPlanCode: "4X4" },
      { unitNumber: "8105", floorPlanCode: "4X4" },
      { unitNumber: "8106", floorPlanCode: "4X4" },
      { unitNumber: "8109", floorPlanCode: "4X4" },
      { unitNumber: "8110", floorPlanCode: "4X4" },
      { unitNumber: "8111", floorPlanCode: "4X4" },
      { unitNumber: "8112", floorPlanCode: "2X2" },
      { unitNumber: "8115", floorPlanCode: "4X4" },
      { unitNumber: "8116", floorPlanCode: "4X4" },
      { unitNumber: "8117", floorPlanCode: "4X4" },
      { unitNumber: "8118", floorPlanCode: "4X4" },
      { unitNumber: "8119", floorPlanCode: "4X4" },
      { unitNumber: "8120", floorPlanCode: "4X4" },
      { unitNumber: "8122", floorPlanCode: "4X4" },
      { unitNumber: "8201", floorPlanCode: "4X4" },
      { unitNumber: "8205", floorPlanCode: "4X4" },
      { unitNumber: "8206", floorPlanCode: "4X4" },
      { unitNumber: "8209", floorPlanCode: "4X4" },
      { unitNumber: "8210", floorPlanCode: "4X4" },
      { unitNumber: "8211", floorPlanCode: "4X4" },
      { unitNumber: "8212", floorPlanCode: "2X2" },
      { unitNumber: "8215", floorPlanCode: "4X4" },
      { unitNumber: "8216", floorPlanCode: "4X4" },
      { unitNumber: "8217", floorPlanCode: "4X4" },
      { unitNumber: "8218", floorPlanCode: "4X4" },
      { unitNumber: "8219", floorPlanCode: "4X4" },
      { unitNumber: "8220", floorPlanCode: "4X4" },
      { unitNumber: "8222", floorPlanCode: "4X4" },
      { unitNumber: "8301", floorPlanCode: "4X4" },
      { unitNumber: "8305", floorPlanCode: "4X4" },
      { unitNumber: "8306", floorPlanCode: "4X4" },
      { unitNumber: "8309", floorPlanCode: "4X4" },
      { unitNumber: "8310", floorPlanCode: "4X4" },
      { unitNumber: "8311", floorPlanCode: "4X4" },
      { unitNumber: "8312", floorPlanCode: "2X2" },
      { unitNumber: "8315", floorPlanCode: "4X4" },
      { unitNumber: "8316", floorPlanCode: "4X4" },
      { unitNumber: "8317", floorPlanCode: "4X4" },
      { unitNumber: "8318", floorPlanCode: "4X4" },
      { unitNumber: "8319", floorPlanCode: "4X4" },
      { unitNumber: "8320", floorPlanCode: "4X4" },
      { unitNumber: "8322", floorPlanCode: "4X4" },
      { unitNumber: "8401", floorPlanCode: "4X4" },
      { unitNumber: "8405", floorPlanCode: "4X4" },
      { unitNumber: "8406", floorPlanCode: "4X4" },
      { unitNumber: "8409", floorPlanCode: "4X4" },
      { unitNumber: "8410", floorPlanCode: "4X4" },
      { unitNumber: "8411", floorPlanCode: "4X4" },
      { unitNumber: "8412", floorPlanCode: "2X2" },
      { unitNumber: "8415", floorPlanCode: "4X4" },
      { unitNumber: "8416", floorPlanCode: "4X4" },
      { unitNumber: "8417", floorPlanCode: "4X4" },
      { unitNumber: "8418", floorPlanCode: "4X4" },
      { unitNumber: "8419", floorPlanCode: "4X4" },
      { unitNumber: "8420", floorPlanCode: "4X4" },
      { unitNumber: "8422", floorPlanCode: "4X4" },
    ],
  ),
  verifiedCrestlineApartmentBuilding(
    "09",
    [
      { unitNumber: "9101", floorPlanCode: "4X4" },
      { unitNumber: "9104", floorPlanCode: "4X4" },
      { unitNumber: "9105", floorPlanCode: "4X4" },
      { unitNumber: "9106", floorPlanCode: "4X4" },
      { unitNumber: "9107", floorPlanCode: "4X4" },
      { unitNumber: "9108", floorPlanCode: "4X4" },
      { unitNumber: "9109", floorPlanCode: "4X4" },
      { unitNumber: "9110", floorPlanCode: "2X2" },
      { unitNumber: "9113", floorPlanCode: "4X4" },
      { unitNumber: "9114", floorPlanCode: "4X4" },
      { unitNumber: "9115", floorPlanCode: "4X4" },
      { unitNumber: "9116", floorPlanCode: "4X4" },
      { unitNumber: "9119", floorPlanCode: "4X4" },
      { unitNumber: "9120", floorPlanCode: "4X4" },
      { unitNumber: "9201", floorPlanCode: "4X4" },
      { unitNumber: "9204", floorPlanCode: "4X4" },
      { unitNumber: "9205", floorPlanCode: "4X4" },
      { unitNumber: "9206", floorPlanCode: "4X4" },
      { unitNumber: "9207", floorPlanCode: "4X4" },
      { unitNumber: "9208", floorPlanCode: "4X4" },
      { unitNumber: "9209", floorPlanCode: "4X4" },
      { unitNumber: "9210", floorPlanCode: "2X2" },
      { unitNumber: "9213", floorPlanCode: "4X4" },
      { unitNumber: "9214", floorPlanCode: "4X4" },
      { unitNumber: "9215", floorPlanCode: "4X4" },
      { unitNumber: "9216", floorPlanCode: "4X4" },
      { unitNumber: "9219", floorPlanCode: "4X4" },
      { unitNumber: "9220", floorPlanCode: "4X4" },
      { unitNumber: "9301", floorPlanCode: "4X4" },
      { unitNumber: "9304", floorPlanCode: "4X4" },
      { unitNumber: "9305", floorPlanCode: "4X4" },
      { unitNumber: "9306", floorPlanCode: "4X4" },
      { unitNumber: "9307", floorPlanCode: "4X4" },
      { unitNumber: "9308", floorPlanCode: "4X4" },
      { unitNumber: "9309", floorPlanCode: "4X4" },
      { unitNumber: "9310", floorPlanCode: "2X2" },
      { unitNumber: "9313", floorPlanCode: "4X4" },
      { unitNumber: "9314", floorPlanCode: "4X4" },
      { unitNumber: "9315", floorPlanCode: "4X4" },
      { unitNumber: "9316", floorPlanCode: "4X4" },
      { unitNumber: "9319", floorPlanCode: "4X4" },
      { unitNumber: "9320", floorPlanCode: "4X4" },
      { unitNumber: "9401", floorPlanCode: "4X4" },
      { unitNumber: "9404", floorPlanCode: "4X4" },
      { unitNumber: "9405", floorPlanCode: "4X4" },
      { unitNumber: "9406", floorPlanCode: "4X4" },
      { unitNumber: "9407", floorPlanCode: "4X4" },
      { unitNumber: "9408", floorPlanCode: "4X4" },
      { unitNumber: "9409", floorPlanCode: "4X4" },
      { unitNumber: "9410", floorPlanCode: "2X2" },
      { unitNumber: "9413", floorPlanCode: "4X4" },
      { unitNumber: "9414", floorPlanCode: "4X4" },
      { unitNumber: "9415", floorPlanCode: "4X4" },
      { unitNumber: "9416", floorPlanCode: "4X4" },
      { unitNumber: "9419", floorPlanCode: "4X4" },
      { unitNumber: "9420", floorPlanCode: "4X4" },
    ],
  ),
  verifiedCrestlineTownhomeBuilding(
    "10",
    [
      "10101",
      "10102",
      "10103",
      "10104",
      "10105",
      "10106",
      "10107",
      "10108",
      "10109",
      "10110",
      "10111",
      "10112",
    ],
  ),
  verifiedCrestlineTownhomeBuilding(
    "11",
    ["11101", "11102", "11103", "11104", "11105", "11106", "11107", "11108"],
  ),
  verifiedCrestlineTownhomeBuilding(
    "12",
    [
      "12103",
      "12104",
      "12105",
      "12106",
      "12107",
      "12108",
      "12109",
      "12110",
      "12111",
      "12112",
      "12113",
      "12114",
    ],
  ),
];

export function getRealInventoryBuildings() {
  return realInventoryTemplate;
}

export function getRealInventoryBuildingById(buildingId: string) {
  return realInventoryTemplate.find((building) => building.id === buildingId);
}

export function getRealInventorySummary(): RealInventorySummary {
  const floors = realInventoryTemplate.flatMap((building) => building.floors);
  const units = floors.flatMap((floor) => floor.units);
  const locations = Array.from(
    new Set(realInventoryTemplate.map((building) => building.location)),
  ).sort((first, second) => first.localeCompare(second));
  const housingAreas = Array.from(
    new Set(realInventoryTemplate.map((building) => building.housingArea)),
  ).sort((first, second) => first.localeCompare(second));

  return {
    buildingCount: realInventoryTemplate.length,
    floorCount: floors.length,
    exampleUnitCount: units.length,
    confirmedBuildingCount: realInventoryTemplate.filter(
      (building) => building.sourceConfidence === "confirmed",
    ).length,
    needsReviewBuildingCount: realInventoryTemplate.filter(
      (building) => building.sourceConfidence === "needs_review",
    ).length,
    locations,
    housingAreas,
  };
}

function emptyConfidenceCounts(): Record<RealInventorySourceConfidence, number> {
  return {
    confirmed: 0,
    needs_review: 0,
  };
}

function incrementRecord<T extends string>(record: Record<T, number>, key: T) {
  record[key] += 1;
}

function incrementOptionalRecord<T extends string>(
  record: Partial<Record<T, number>>,
  key: T,
) {
  record[key] = (record[key] ?? 0) + 1;
}

function addStableId(
  ids: Map<string, string[]>,
  id: string,
  path: string,
) {
  ids.set(id, [...(ids.get(id) ?? []), path]);
}

function countUnitLabels(unit: RealInventoryUnit) {
  const hasNormalizedBedroomLabels = unit.rooms.some((room) =>
    ["A", "B", "C", "D"].includes(room.label),
  );

  if (hasNormalizedBedroomLabels) {
    return unit.rooms.length;
  }

  return unit.rooms.reduce(
    (sum, room) => sum + (room.sourceLabels?.length ?? 1),
    0,
  );
}

function getInventoryComparisonNotes(building: RealInventoryBuilding) {
  const notes: string[] = [];

  if (building.id === "harborview-apartments-building-7") {
    notes.push(
      "Building 7 keeps 8 Studio (1A) units after direct lookup confirmed 7-711 as Studio; the floor-plan summary report shows 7 Studio spaces and is treated as a known report mismatch.",
    );
  }

  if (building.id === "harborview-residence-halls-dolphin") {
    notes.push(
      "Elmhurst corrected to mixed Traditional Residence Hall and Private Bathroom room types with expected label totals of 100 traditional labels and 37 private labels.",
    );
  }

  if (building.id === "harborview-residence-halls-tarpon") {
    notes.push(
      "Magnolia corrected to mixed Traditional Residence Hall and Private Bathroom room types with expected label totals of 101 traditional labels and 36 private labels.",
    );
  }

  if (building.id === "harborview-residence-halls-harbor") {
    notes.push(
      "Fairview physical inventory is structurally confirmed with 48 suite labels and 3 private labels; the external system summary mismatch is accepted as a report/counting issue caused by closed A2/flex-style bed-space records.",
    );
  }

  return notes;
}

function getIgnoredStructuralRows(building: RealInventoryBuilding) {
  if (building.id === "harborview-apartments-building-7") {
    return ["7-727-A2"];
  }

  if (
    building.id === "harborview-residence-halls-dolphin" ||
    building.id === "harborview-residence-halls-tarpon" ||
    building.id === "harborview-residence-halls-harbor"
  ) {
    return ["A2 BedClosed rows"];
  }

  return [];
}

const STARREZ_AVAILABLE_FLOOR_PLAN_TARGETS = [
  { buildingName: "Aspen", floorPlan: "Private Bathroom", count: 63 },
  { buildingName: "Birchwood", floorPlan: "Private Bathroom", count: 4 },
  { buildingName: "Birchwood", floorPlan: "Suite", count: 104 },
  { buildingName: "Building 0", floorPlan: "2X1", count: 24 },
  { buildingName: "Building 0", floorPlan: "4X2", count: 48 },
  { buildingName: "Building 1", floorPlan: "2X1", count: 52 },
  { buildingName: "Building 1", floorPlan: "4X2", count: 24 },
  { buildingName: "Building 2", floorPlan: "1X1 S", count: 16 },
  { buildingName: "Building 2", floorPlan: "2X1", count: 24 },
  { buildingName: "Building 2", floorPlan: "Studio (1A)", count: 8 },
  { buildingName: "Building 3", floorPlan: "2X1", count: 40 },
  { buildingName: "Building 3", floorPlan: "4X2", count: 32 },
  { buildingName: "Building 4", floorPlan: "2X1", count: 40 },
  { buildingName: "Building 4", floorPlan: "4X2", count: 32 },
  { buildingName: "Building 5", floorPlan: "2X1", count: 24 },
  { buildingName: "Building 5", floorPlan: "4X2", count: 48 },
  { buildingName: "Building 6", floorPlan: "2X1", count: 48 },
  { buildingName: "Building 6", floorPlan: "4X2", count: 48 },
  { buildingName: "Building 7", floorPlan: "1X1 S", count: 16 },
  { buildingName: "Building 7", floorPlan: "2X1", count: 24 },
  { buildingName: "Building 7", floorPlan: "Studio (1A)", count: 7 },
  { buildingName: "Building 8", floorPlan: "2X1", count: 48 },
  { buildingName: "Building 8", floorPlan: "4X2", count: 48 },
  { buildingName: "Building 9", floorPlan: "2X1", count: 60 },
  { buildingName: "Building 9", floorPlan: "4X2", count: 24 },
  { buildingName: "Cedarpoint", floorPlan: "Private Bathroom", count: 63 },
  { buildingName: "Dogwood", floorPlan: "Private Bathroom", count: 3 },
  { buildingName: "Dogwood", floorPlan: "Shared Bathroom", count: 72 },
  { buildingName: "Elmhurst", floorPlan: "Private Bathroom", count: 37 },
  {
    buildingName: "Elmhurst",
    floorPlan: "Traditional Residence Hall",
    count: 100,
  },
  { buildingName: "Fairview", floorPlan: "Private Bathroom", count: 3 },
  { buildingName: "Fairview", floorPlan: "Shared Bathroom", count: 54 },
  { buildingName: "Grovemont", floorPlan: "Shared Bathroom", count: 124 },
  { buildingName: "Hazelwood", floorPlan: "Private Bathroom", count: 1 },
  { buildingName: "Hazelwood", floorPlan: "Shared Bathroom", count: 76 },
  { buildingName: "Ironwood", floorPlan: "Shared Bathroom", count: 74 },
  { buildingName: "MV Building 01", floorPlan: "2X2", count: 6 },
  { buildingName: "MV Building 01", floorPlan: "4X4", count: 196 },
  { buildingName: "MV Building 02", floorPlan: "2X2", count: 8 },
  { buildingName: "MV Building 02", floorPlan: "4X4", count: 208 },
  { buildingName: "MV Building 03", floorPlan: "Townhome", count: 64 },
  { buildingName: "MV Building 08", floorPlan: "2X2", count: 8 },
  { buildingName: "MV Building 08", floorPlan: "4X4", count: 208 },
  { buildingName: "MV Building 09", floorPlan: "2X2", count: 8 },
  { buildingName: "MV Building 09", floorPlan: "4X4", count: 208 },
  { buildingName: "MV Building 10", floorPlan: "Townhome", count: 48 },
  { buildingName: "MV Building 11", floorPlan: "Townhome", count: 32 },
  { buildingName: "MV Building 12", floorPlan: "Townhome", count: 48 },
  { buildingName: "Juniper", floorPlan: "Private Bathroom", count: 3 },
  { buildingName: "Juniper", floorPlan: "Shared Bathroom", count: 72 },
  { buildingName: "Kestrel", floorPlan: "Private Bathroom", count: 6 },
  { buildingName: "Kestrel", floorPlan: "Shared Bathroom", count: 36 },
  { buildingName: "Larkridge", floorPlan: "Shared Bathroom", count: 128 },
  { buildingName: "Magnolia", floorPlan: "Private Bathroom", count: 36 },
  {
    buildingName: "Magnolia",
    floorPlan: "Traditional Residence Hall",
    count: 101,
  },
] satisfies StarRezFloorPlanComparisonTarget[];

function floorPlanComparisonKey(
  buildingName: string,
  floorPlan: SanitizedFloorPlanCode,
) {
  return `${buildingName}::${floorPlan}`;
}

function getAcceptedComparisonMismatch(
  buildingName: string,
  floorPlan: SanitizedFloorPlanCode,
):
  | Pick<
      StarRezFloorPlanComparisonRow,
      "resolution" | "acceptedMismatchReason"
    >
  | undefined {
  if (buildingName === "Building 7" && floorPlan === "Studio (1A)") {
    return {
      resolution: "known_report_mismatch",
      acceptedMismatchReason:
        "Direct lookup confirmed 8 Studio units, including 7-711; the external system summary target reports 7 Studio labels.",
    };
  }

  if (buildingName === "Fairview" && floorPlan === "Shared Bathroom") {
    return {
      resolution: "accepted_report_counting_issue",
      acceptedMismatchReason:
        "Fairview physical inventory is confirmed at 48 suite labels. The external system summary count includes closed A2/flex-style bed-space records and is treated as a report/counting issue, not an inventory issue.",
    };
  }

  return undefined;
}

export function getRealInventoryAudit(): RealInventoryAudit {
  const totalsByLocation: Record<VerifiedHousingLocation, number> = {
    Harborview: 0,
    "Crestline Village": 0,
  };
  const totalsByHousingArea: Record<RealInventoryBuilding["housingArea"], number> = {
    "Harborview Apartments": 0,
    "Harborview Residence Halls": 0,
    "Crestline Village": 0,
  };
  const buildingTypeTotals: Record<RealInventoryBuildingType, number> = {
    apartment: 0,
    residence_hall: 0,
    crestline: 0,
  };
  const buildingConfidenceCounts = emptyConfidenceCounts();
  const allRecordConfidenceCounts = emptyConfidenceCounts();
  const stableIds = new Map<string, string[]>();
  const emptyBuildings: Array<{ id: string; displayName: string }> = [];
  const floorsWithNoUnitsOrRooms: RealInventoryFloorWarning[] = [];
  const totalFloorPlanLabelTotals: Partial<
    Record<SanitizedFloorPlanCode, number>
  > = {};

  const buildings = realInventoryTemplate.map((building) => {
    incrementRecord(totalsByLocation, building.location);
    incrementRecord(totalsByHousingArea, building.housingArea);
    incrementRecord(buildingTypeTotals, building.buildingType);
    incrementRecord(buildingConfidenceCounts, building.sourceConfidence);
    incrementRecord(allRecordConfidenceCounts, building.sourceConfidence);
    addStableId(stableIds, building.id, `${building.displayName}`);

    if (building.floors.length === 0) {
      emptyBuildings.push({ id: building.id, displayName: building.displayName });
    }

    const floorPlanMix: Partial<Record<SanitizedFloorPlanCode, number>> = {};
    const floorPlanLabelTotals: Partial<Record<SanitizedFloorPlanCode, number>> =
      {};
    const sharedRelationshipIds = new Set<string>();

    let physicalUnitOrRoomCount = 0;
    let standardBedroomLabelCount = 0;
    let commonSpaceCount = 0;

    building.floors.forEach((floor) => {
      incrementRecord(allRecordConfidenceCounts, floor.sourceConfidence);
      addStableId(
        stableIds,
        floor.id,
        `${building.displayName} / ${floor.displayName}`,
      );

      if (floor.units.length === 0) {
        floorsWithNoUnitsOrRooms.push({
          buildingId: building.id,
          buildingName: building.displayName,
          floorId: floor.id,
          floorName: floor.displayName,
        });
      }

      floor.commonSpaces?.forEach((space) => {
        commonSpaceCount += 1;
        incrementRecord(allRecordConfidenceCounts, space.sourceConfidence);
        addStableId(
          stableIds,
          space.id,
          `${building.displayName} / ${floor.displayName} / ${space.displayName}`,
        );
      });

      floor.units.forEach((unit) => {
        const unitLabelCount = countUnitLabels(unit);

        physicalUnitOrRoomCount += 1;
        standardBedroomLabelCount += unitLabelCount;
        incrementOptionalRecord(floorPlanMix, unit.floorPlanCode);
        incrementOptionalRecord(floorPlanLabelTotals, unit.floorPlanCode);
        floorPlanLabelTotals[unit.floorPlanCode] =
          (floorPlanLabelTotals[unit.floorPlanCode] ?? 0) + unitLabelCount - 1;
        totalFloorPlanLabelTotals[unit.floorPlanCode] =
          (totalFloorPlanLabelTotals[unit.floorPlanCode] ?? 0) + unitLabelCount;
        incrementRecord(allRecordConfidenceCounts, unit.sourceConfidence);
        addStableId(
          stableIds,
          unit.id,
          `${building.displayName} / ${floor.displayName} / ${unit.displayName}`,
        );

        if (unit.sharedBathGroupId) {
          sharedRelationshipIds.add(unit.sharedBathGroupId);
        }
      });
    });

    return {
      buildingId: building.id,
      displayName: building.displayName,
      location: building.location,
      housingArea: building.housingArea,
      buildingType: building.buildingType,
      sourceConfidence: building.sourceConfidence,
      floorCount: building.floors.length,
      physicalUnitOrRoomCount,
      standardBedroomLabelCount,
      commonSpaceCount,
      sharedRelationshipCount: sharedRelationshipIds.size,
      floorPlanMix,
      floorPlanLabelTotals,
      comparisonNotes: getInventoryComparisonNotes(building),
      ignoredStructuralRows: getIgnoredStructuralRows(building),
    };
  });

  const duplicateStableIds = Array.from(stableIds.entries())
    .filter(([, paths]) => paths.length > 1)
    .map(([id, paths]) => ({ id, paths }));

  return {
    totalsByLocation,
    totalsByHousingArea,
    buildingTypeTotals,
    harborviewApartmentBuildingCount: totalsByHousingArea["Harborview Apartments"],
    harborviewResidenceHallBuildingCount:
      totalsByHousingArea["Harborview Residence Halls"],
    crestlineVillageBuildingCount: totalsByHousingArea["Crestline Village"],
    totalBuildings: realInventoryTemplate.length,
    totalFloors: buildings.reduce((sum, building) => sum + building.floorCount, 0),
    totalPhysicalUnitsOrRooms: buildings.reduce(
      (sum, building) => sum + building.physicalUnitOrRoomCount,
      0,
    ),
    totalStandardBedroomLabels: buildings.reduce(
      (sum, building) => sum + building.standardBedroomLabelCount,
      0,
    ),
    totalCommonSpaces: buildings.reduce(
      (sum, building) => sum + building.commonSpaceCount,
      0,
    ),
    totalSharedRelationships: buildings.reduce(
      (sum, building) => sum + building.sharedRelationshipCount,
      0,
    ),
    totalFloorPlanLabelTotals,
    sourceConfidenceCounts: {
      buildings: buildingConfidenceCounts,
      allRecords: allRecordConfidenceCounts,
    },
    buildingsStillNeedsReview: realInventoryTemplate
      .filter((building) => building.sourceConfidence === "needs_review")
      .map((building) => ({ id: building.id, displayName: building.displayName })),
    duplicateStableIds,
    emptyBuildings,
    floorsWithNoUnitsOrRooms,
    buildings,
  };
}

export function getAvailableFloorPlansByBuildingReport(): AvailableFloorPlansByBuildingReport {
  const audit = getRealInventoryAudit();
  const rows = audit.buildings
    .flatMap((building) =>
      Object.entries(building.floorPlanLabelTotals).map(
        ([floorPlan, count]) => ({
          buildingName: building.displayName,
          floorPlan: floorPlan as SanitizedFloorPlanCode,
          count: count ?? 0,
        }),
      ),
    )
    .sort((first, second) => {
      const buildingSort = first.buildingName.localeCompare(second.buildingName);

      if (buildingSort !== 0) {
        return buildingSort;
      }

      return first.floorPlan.localeCompare(second.floorPlan);
    });

  return {
    reportTitle: "Available Floor Plans by Building",
    generatedAt: new Date().toISOString(),
    totalRecords: rows.length,
    totalLabels: rows.reduce((sum, row) => sum + row.count, 0),
    comparisonNotes: audit.buildings.flatMap((building) => building.comparisonNotes),
    rows,
  };
}

export function getPhysicalInventorySummaryReport(): PhysicalInventorySummaryReport {
  const audit = getRealInventoryAudit();

  return {
    reportTitle: "Verified Physical Inventory Summary",
    generatedAt: new Date().toISOString(),
    totalBuildings: audit.totalBuildings,
    totalFloors: audit.totalFloors,
    totalPhysicalUnitsOrRooms: audit.totalPhysicalUnitsOrRooms,
    totalStandardBedroomLabels: audit.totalStandardBedroomLabels,
    totalCommonSpaces: audit.totalCommonSpaces,
    totalSharedRelationships: audit.totalSharedRelationships,
    totalsByLocation: audit.totalsByLocation,
    totalsByHousingArea: audit.totalsByHousingArea,
    totalsByBuildingType: audit.buildingTypeTotals,
  };
}

export function getBuildingInventoryDetailReport(
  buildingId: string,
): BuildingInventoryDetailReport | undefined {
  const audit = getRealInventoryAudit();
  const building = getRealInventoryBuildingById(buildingId);
  const buildingAudit = audit.buildings.find(
    (candidate) => candidate.buildingId === buildingId,
  );

  if (!building || !buildingAudit) {
    return undefined;
  }

  return {
    ...buildingAudit,
    reportTitle: "Verified Building Inventory Detail",
    generatedAt: new Date().toISOString(),
    buildingId: building.id,
    notes: building.notes,
    floors: building.floors,
  };
}

export function getStarRezFloorPlanComparisonReport(): StarRezFloorPlanComparisonReport {
  const internalReport = getAvailableFloorPlansByBuildingReport();
  const starRezTargetsByKey = new Map(
    STARREZ_AVAILABLE_FLOOR_PLAN_TARGETS.map((row) => [
      floorPlanComparisonKey(row.buildingName, row.floorPlan),
      row,
    ]),
  );
  const internalRowsByKey = new Map(
    internalReport.rows.map((row) => [
      floorPlanComparisonKey(row.buildingName, row.floorPlan),
      row,
    ]),
  );
  const comparisonKeys = Array.from(
    new Set([...starRezTargetsByKey.keys(), ...internalRowsByKey.keys()]),
  ).sort();
  const rows: StarRezFloorPlanComparisonRow[] = comparisonKeys.map((key) => {
    const starRezTarget = starRezTargetsByKey.get(key);
    const internalRow = internalRowsByKey.get(key);
    const [buildingName, floorPlan] = key.split("::") as [
      string,
      SanitizedFloorPlanCode,
    ];
    const starRezCount = starRezTarget?.count ?? 0;
    const internalVerifiedCount = internalRow?.count ?? 0;
    const difference = starRezCount - internalVerifiedCount;
    const status: StarRezFloorPlanComparisonStatus = !starRezTarget
      ? "missing_in_external"
      : !internalRow
        ? "missing_in_internal"
        : difference === 0
          ? "match"
          : "mismatch";
    const acceptedMismatch = getAcceptedComparisonMismatch(
      buildingName,
      floorPlan,
    );

    return {
      buildingName,
      floorPlan,
      starRezCount,
      internalVerifiedCount,
      difference,
      status,
      ...acceptedMismatch,
    };
  });
  const countByStatus = (status: StarRezFloorPlanComparisonStatus) =>
    rows.filter((row) => row.status === status).length;
  const totalStarRezLabels = STARREZ_AVAILABLE_FLOOR_PLAN_TARGETS.reduce(
    (sum, row) => sum + row.count,
    0,
  );
  const comparisonNotes = [
    ...internalReport.comparisonNotes,
    "External comparison targets are safe structural-only Available Floor Plans by Building summary counts. They exclude resident, booking, occupancy, gender, room-space ID, and cleaning status data.",
  ];

  return {
    reportTitle: "External Floor Plan Comparison",
    totalStarRezLabels,
    totalInternalLabels: internalReport.totalLabels,
    totalDifference: totalStarRezLabels - internalReport.totalLabels,
    matchingRecordCount: countByStatus("match"),
    mismatchingRecordCount: countByStatus("mismatch"),
    missingInInternalCount: countByStatus("missing_in_internal"),
    missingInStarRezCount: countByStatus("missing_in_external"),
    comparisonNotes,
    rows,
  };
}
