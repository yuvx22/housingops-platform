import { Document, Page, Text, View } from "@react-pdf/renderer";

import type { BuildingReadinessReportData } from "@/lib/reports/building-readiness";

import { styles } from "./theme";

export default function BuildingReadinessDocument({ data }: { data: BuildingReadinessReportData }) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>Building Readiness Report</Text>
        <Text style={styles.subtitle}>
          {data.scope} · Generated {new Date(data.generatedAt).toLocaleString()}
        </Text>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total units</Text>
            <Text style={styles.statValue}>{data.summary.totalUnits}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Ready</Text>
            <Text style={styles.statValue}>{data.summary.statusCounts.Ready}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Needs work</Text>
            <Text style={styles.statValue}>{data.summary.statusCounts["Needs Work"]}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Open issues</Text>
            <Text style={styles.statValue}>{data.summary.openIssueCount}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Unit-by-unit detail</Text>
        <View style={styles.tableHeaderRow}>
          <Text style={styles.headerCell}>Building</Text>
          <Text style={styles.headerCell}>Unit</Text>
          <Text style={styles.headerCell}>Status</Text>
          <Text style={styles.headerCell}>Open Issues</Text>
          <Text style={styles.headerCell}>Assigned Team</Text>
        </View>
        {data.rows.map((row, index) => (
          <View key={index} style={styles.tableRow}>
            <Text style={styles.cell}>{row.buildingName}</Text>
            <Text style={styles.cell}>{row.unitIdentifier}</Text>
            <Text style={styles.cell}>{row.readinessStatus}</Text>
            <Text style={styles.cell}>{row.openIssueCount}</Text>
            <Text style={styles.cell}>{row.assignedTeam}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );
}
