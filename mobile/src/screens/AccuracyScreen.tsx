import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import {
  Body,
  Card,
  CardHeader,
  Divider,
  ErrorNote,
  Label,
  Metric,
  PageHeader,
  Screen,
  Skeleton,
} from "../components/ui";
import { api } from "../lib/api";
import { formatPercent, formatPktShort, relativeTime } from "../lib/format";
import type { TestResultRow } from "../lib/types";
import { useAppTheme } from "../theme";

export default function AccuracyScreen() {
  const { colors, space } = useAppTheme();
  const query = useQuery({
    queryKey: ["test-results", 200],
    queryFn: () => api.testResults(200),
  });
  const summary = query.data;

  const rows = summary?.rows ?? [];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space(8) }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.teal}
          />
        }
      >
        <PageHeader
          title="Accuracy"
          description="How the face check performs on the events you have labelled."
        />

        {query.isError ? (
          <ErrorNote message="Could not load the accuracy report." onRetry={() => void query.refetch()} />
        ) : query.isLoading || !summary ? (
          <View style={{ paddingHorizontal: space(4), gap: space(2) }}>
            <Skeleton height={110} />
            <Skeleton height={110} />
          </View>
        ) : (
          <>
            <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
              <CardHeader
                title="Summary"
                hint={`${summary.total} checks · ${summary.labelled} labelled`}
              />
              <Divider />
              <View style={{ padding: space(4), gap: space(4) }}>
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(3) }}>
                  <Text
                    style={{
                      color: colors.teal,
                      fontSize: 44,
                      fontWeight: "700",
                      letterSpacing: -1.5,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatPercent(summary.accuracy)}
                  </Text>
                  <View style={{ paddingBottom: space(2), gap: 2 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                      {summary.correct} of {summary.labelled} correct
                    </Text>
                    <Text style={{ color: colors.subtle, fontSize: 12 }}>
                      Avg decision {summary.avg_latency_ms.toFixed(0)} ms
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(4) }}>
                  <Metric label="False accepts" value={String(summary.false_accepts)} mono />
                  <Metric label="False rejects" value={String(summary.false_rejects)} mono />
                  <Metric label="Unlabelled" value={String(summary.total - summary.labelled)} mono />
                </View>

                {summary.labelled === 0 ? (
                  <Body muted>
                    Label expected outcomes on events to build this report. Owners can label from
                    any event's detail screen.
                  </Body>
                ) : null}
              </View>
            </Card>

            <Card style={{ marginHorizontal: space(4) }}>
              <CardHeader title="Labelled checks" hint="Newest first" />
              <Divider />
              {rows.length === 0 ? (
                <View style={{ padding: space(5), alignItems: "center" }}>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>No labelled events yet.</Text>
                </View>
              ) : (
                rows.slice(0, 40).map((row: TestResultRow, index: number) => (
                  <View key={row.id}>
                    {index > 0 ? <Divider /> : null}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: space(3),
                        paddingHorizontal: space(4),
                        paddingVertical: space(2.5),
                      }}
                    >
                      <Ionicons
                        name={
                          row.correct === null
                            ? "help-circle-outline"
                            : row.correct
                              ? "checkmark-circle"
                              : "close-circle"
                        }
                        size={18}
                        color={row.correct === null ? colors.subtle : row.correct ? colors.ok : colors.alarm}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "500" }}>
                          {row.result}
                          {row.name ? ` · ${row.name}` : ""}
                        </Text>
                        <Text style={{ color: colors.subtle, fontSize: 11 }}>
                          Expected {row.expected_label ?? "—"} · {relativeTime(row.created_at)}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 2 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, fontVariant: ["tabular-nums"] }}>
                          {formatPktShort(row.created_at)}
                        </Text>
                        <Label style={{ fontSize: 10 }}>
                          {row.latency_ms === null ? "—" : `${row.latency_ms} ms`}
                        </Label>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
