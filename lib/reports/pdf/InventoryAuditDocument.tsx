import { Document, Page, Text, View } from "@react-pdf/renderer";

import type { InventoryAuditReportData } from "@/lib/reports/inventory-audit";

import { styles } from "./theme";

export default function InventoryAuditDocument({ data }: { data: InventoryAuditReportData }) {
  const { audit } = data;

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>Inventory Verification / Audit Report</Text>
        <Text style={styles.subtitle}>Generated {new Date(data.generatedAt).toLocaleString()}</Text>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Buildings</Text>
            <Text style={styles.statValue}>{audit.totalBuildings}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Floors</Text>
            <Text style={styles.statValue}>{audit.totalFloors}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Units / Rooms</Text>
            <Text style={styles.statValue}>{audit.totalPhysicalUnitsOrRooms}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Needs review</Text>
            <Text style={styles.statValue}>{audit.buildingsStillNeedsReview.length}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Buildings</Text>
        <View style={styles.tableHeaderRow}>
          <Text style={styles.headerCell}>Building</Text>
          <Text style={styles.headerCell}>Location</Text>
          <Text style={styles.headerCell}>Housing Area</Text>
          <Text style={styles.headerCell}>Confidence</Text>
          <Text style={styles.headerCell}>Units/Rooms</Text>
        </View>
        {audit.buildings.map((building) => (
          <View key={building.buildingId} style={styles.tableRow}>
            <Text style={styles.cell}>{building.displayName}</Text>
            <Text style={styles.cell}>{building.location}</Text>
            <Text style={styles.cell}>{building.housingArea}</Text>
            <Text style={styles.cell}>{building.sourceConfidence}</Text>
            <Text style={styles.cell}>{building.physicalUnitOrRoomCount}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );
}
