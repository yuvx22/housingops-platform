import { Document, Page, Text, View } from "@react-pdf/renderer";

import type { DailyReadinessSummary } from "@/lib/reports/daily-summary";

import { styles } from "./theme";

export default function DailySummaryDocument({ data }: { data: DailyReadinessSummary }) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>Daily Readiness Summary</Text>
        <Text style={styles.subtitle}>
          {data.date} · Generated {new Date(data.generatedAt).toLocaleString()}
        </Text>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Readiness</Text>
            <Text style={styles.statValue}>{data.readinessPercent}%</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Open issues</Text>
            <Text style={styles.statValue}>{data.openIssueCount}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Active tasks</Text>
            <Text style={styles.statValue}>{data.activeTaskCount}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Overdue issues</Text>
            <Text style={styles.statValue}>{data.overdueIssueCount}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Today&apos;s inspections</Text>
        <Text style={styles.cell}>
          {data.inspectionsScheduledToday.length} scheduled · {data.inspectionsCompletedToday.length} completed
        </Text>

        <Text style={styles.sectionTitle}>Tasks due today ({data.tasksDueToday.length})</Text>
        {data.tasksDueToday.length === 0 ? (
          <Text style={styles.cell}>None.</Text>
        ) : (
          data.tasksDueToday.map((task) => (
            <View key={task.id} style={styles.tableRow}>
              <Text style={styles.cell}>{task.title}</Text>
              <Text style={styles.cell}>{task.assignedTeam}</Text>
              <Text style={styles.cell}>{task.priority}</Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Urgent open issues ({data.urgentIssues.length})</Text>
        {data.urgentIssues.length === 0 ? (
          <Text style={styles.cell}>None.</Text>
        ) : (
          data.urgentIssues.map((issue) => (
            <View key={issue.id} style={styles.tableRow}>
              <Text style={styles.cell}>{issue.title}</Text>
              <Text style={styles.cell}>{issue.assignedTeam}</Text>
              <Text style={styles.cell}>{issue.dueDate}</Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Top-risk buildings</Text>
        <View style={styles.tableHeaderRow}>
          <Text style={styles.headerCell}>Building</Text>
          <Text style={styles.headerCell}>Risk score</Text>
          <Text style={styles.headerCell}>Blockers</Text>
          <Text style={styles.headerCell}>Open issues</Text>
        </View>
        {data.topRiskBuildings.map((building) => (
          <View key={building.buildingId} style={styles.tableRow}>
            <Text style={styles.cell}>{building.buildingName}</Text>
            <Text style={styles.cell}>{building.riskScore}</Text>
            <Text style={styles.cell}>{building.blockerCount}</Text>
            <Text style={styles.cell}>{building.openIssueCount}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );
}
