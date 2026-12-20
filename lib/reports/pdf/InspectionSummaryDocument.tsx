import { Document, Page, Text, View } from "@react-pdf/renderer";

import type { InspectionSummaryReportData } from "@/lib/reports/inspection-summary";

import { styles } from "./theme";

export default function InspectionSummaryDocument({ data }: { data: InspectionSummaryReportData }) {
  const { inspection } = data;

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>Inspection Summary</Text>
        <Text style={styles.subtitle}>
          {inspection.id} · {inspection.unitIdentifier} · {inspection.inspectionType} · Generated{" "}
          {new Date(data.generatedAt).toLocaleString()}
        </Text>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Passed</Text>
            <Text style={styles.statValue}>{inspection.passCount}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Needs work</Text>
            <Text style={styles.statValue}>{inspection.needsAttentionCount}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Failed</Text>
            <Text style={styles.statValue}>{inspection.failedItemCount}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Blockers</Text>
            <Text style={styles.statValue}>{inspection.blockerCount}</Text>
          </View>
        </View>

        {inspection.sections.map((section) => (
          <View key={section.id} wrap={false}>
            <Text style={styles.sectionTitle}>{section.name}</Text>
            <View style={styles.tableHeaderRow}>
              <Text style={styles.headerCell}>Item</Text>
              <Text style={styles.headerCell}>Status</Text>
              <Text style={styles.headerCell}>Priority</Text>
              <Text style={styles.headerCell}>Blocker</Text>
            </View>
            {section.items.map((item) => (
              <View key={item.id} style={styles.tableRow}>
                <Text style={styles.cell}>{item.label}</Text>
                <Text style={styles.cell}>{item.status}</Text>
                <Text style={styles.cell}>{item.priority}</Text>
                <Text style={styles.cell}>{item.moveInBlocker ? "Yes" : "No"}</Text>
              </View>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  );
}
