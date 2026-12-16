import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Linking, RefreshControl, ScrollView, Text, View } from "react-native";

import { AuthImage } from "../components/AuthImage";
import {
  ArmedPill,
  Body,
  Button,
  Card,
  CardHeader,
  Divider,
  ErrorNote,
  Label,
  Metric,
  Mono,
  OnlinePill,
  PageHeader,
  ResultPill,
  Screen,
  Skeleton,
} from "../components/ui";
import { api, photoUrl } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  formatHeap,
  formatPercent,
  formatPktShort,
  formatUptime,
  relativeTime,
} from "../lib/format";
import { useLive } from "../lib/live";
import type { RootStackParamList, TabParamList } from "../lib/nav";
import type { CommandName } from "../lib/types";
import { useAppTheme } from "../theme";

export default function OverviewScreen() {
  const { colors, space } = useAppTheme();
  const { isOwner } = useAuth();
  const { connected, alarm, clearAlarm } = useLive();
  const queryClient = useQueryClient();
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();

  const deviceQuery = useQuery({ queryKey: ["device"], queryFn: api.device });
  const recentQuery = useQuery({
    queryKey: ["events", "recent"],
    queryFn: () => api.events(5, 0),
  });
  const resultsQuery = useQuery({
    queryKey: ["test-results", 200],
    queryFn: () => api.testResults(200),
  });

  const command = useMutation({
    mutationFn: api.sendCommand,
    onSuccess: async (_data, name) => {
      if (name === "SILENCE") clearAlarm();
      await queryClient.invalidateQueries({ queryKey: ["device"] });
    },
  });

  const refresh = () => {
    void deviceQuery.refetch();
    void recentQuery.refetch();
    void resultsQuery.refetch();
  };

  const device = deviceQuery.data;
  const results = resultsQuery.data;
  const recent = recentQuery.data ?? [];
  const refreshing = deviceQuery.isRefetching || recentQuery.isRefetching;

  const send = (name: CommandName) => command.mutate(name);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space(8) }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.teal} />
        }
      >
        <PageHeader
          title="Overview"
          description="Live state of the unit and the latest verification results."
          action={connected ? <OnlinePill online /> : <OnlinePill online={false} />}
        />

        {alarm ? (
          <View
            style={{
              marginHorizontal: space(4),
              marginBottom: space(3),
              padding: space(4),
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.alarm,
              backgroundColor: `${colors.alarm}18`,
              gap: space(2),
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="warning" size={20} color={colors.alarm} />
              <Text style={{ color: colors.alarm, fontSize: 15, fontWeight: "700" }}>
                Unknown person detected
              </Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 13 }}>
              No enrolled face matched. Captured {relativeTime(alarm.at)}.
            </Text>
            <View style={{ flexDirection: "row", gap: space(2), marginTop: space(1) }}>
              {isOwner ? (
                <Button
                  label="Silence"
                  variant="danger"
                  small
                  icon="volume-mute"
                  loading={command.isPending && command.variables === "SILENCE"}
                  onPress={() => send("SILENCE")}
                />
              ) : null}
              <Button label="Dismiss" variant="secondary" small onPress={clearAlarm} />
            </View>
          </View>
        ) : null}

        {deviceQuery.isError ? (
          <ErrorNote message="Device status unavailable." onRetry={() => void deviceQuery.refetch()} />
        ) : (
          <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
            <CardHeader
              title="Device"
              hint={device?.device_id ?? "Connecting…"}
              action={
                device ? (
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <OnlinePill online={device.online} />
                    <ArmedPill armed={device.armed} />
                  </View>
                ) : null
              }
            />
            <Divider />
            {deviceQuery.isLoading || !device ? (
              <View style={{ padding: space(4), gap: space(3) }}>
                <Skeleton height={18} />
                <Skeleton height={18} />
              </View>
            ) : (
              <View style={{ padding: space(4), gap: space(4) }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(4) }}>
                  <Metric label="Last seen" value={device.last_seen ? relativeTime(device.last_seen) : "Never"} />
                  <Metric label="Firmware" value={device.firmware ?? "Unknown"} mono />
                  <Metric label="Wi-Fi signal" value={device.rssi === null ? "—" : `${device.rssi} dBm`} mono />
                  <Metric label="Free heap" value={formatHeap(device.free_heap)} mono />
                  <Metric label="Uptime" value={formatUptime(device.uptime_s)} />
                  <Metric label="Enrolled faces" value={String(device.enrolled_count)} mono />
                </View>

                {isOwner ? (
                  <View style={{ flexDirection: "row", gap: space(2) }}>
                    <Button
                      label="Arm"
                      variant="primary"
                      icon="shield-checkmark"
                      disabled={device.armed || command.isPending}
                      loading={command.isPending && command.variables === "ARM"}
                      onPress={() => send("ARM")}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Disarm"
                      variant="secondary"
                      icon="shield-outline"
                      disabled={!device.armed || command.isPending}
                      loading={command.isPending && command.variables === "DISARM"}
                      onPress={() => send("DISARM")}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Silence"
                      variant="secondary"
                      icon="volume-mute"
                      disabled={command.isPending}
                      loading={command.isPending && command.variables === "SILENCE"}
                      onPress={() => send("SILENCE")}
                    />
                  </View>
                ) : null}
                {isOwner ? (
                  <Button
                    label="Capture now"
                    variant="secondary"
                    icon="camera"
                    disabled={command.isPending}
                    loading={command.isPending && command.variables === "SNAP"}
                    onPress={() => send("SNAP")}
                  />
                ) : null}
                {command.isError ? (
                  <Text style={{ color: colors.alarm, fontSize: 12 }}>
                    {command.error instanceof Error ? command.error.message : "Command failed."}
                  </Text>
                ) : null}
              </View>
            )}
          </Card>
        )}

        <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
          <CardHeader
            title="Live camera"
            hint={device?.local_ip ? `Camera at ${device.local_ip}` : "Camera address not reported yet"}
          />
          <Divider />
          <View style={{ padding: space(4), gap: space(3) }}>
            {device?.local_ip ? (
              <>
                <Body muted style={{ fontSize: 13 }}>
                  Opens the camera page on this phone (same Wi-Fi) to watch the live stream and
                  adjust brightness, contrast, and saturation.
                </Body>
                <Button
                  label="Watch live camera"
                  variant="primary"
                  icon="videocam"
                  onPress={() => void Linking.openURL(`http://${device.local_ip}/`)}
                />
              </>
            ) : (
              <Body muted style={{ fontSize: 13 }}>
                The camera reports its address every 30 seconds. If it never appears, the ESP32
                needs the updated firmware.
              </Body>
            )}
          </View>
        </Card>

        <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
          <CardHeader
            title="Verification accuracy"
            hint="Labelled events in the last 200 checks"
            action={
              <Button
                label="Report"
                variant="ghost"
                small
                onPress={() => navigation.navigate("Accuracy")}
              />
            }
          />
          <Divider />
          <View style={{ padding: space(4), gap: space(4) }}>
            {resultsQuery.isLoading ? (
              <Skeleton height={40} />
            ) : resultsQuery.isError || !results ? (
              <Body muted>Accuracy is unavailable right now.</Body>
            ) : results.labelled === 0 ? (
              <Body muted>Label a few events to start measuring accuracy.</Body>
            ) : (
              <>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(4) }}>
                  <Metric label="Accuracy" value={formatPercent(results.accuracy)} />
                  <Metric label="Correct" value={`${results.correct}/${results.labelled}`} mono />
                  <Metric label="False accepts" value={String(results.false_accepts)} mono />
                  <Metric label="False rejects" value={String(results.false_rejects)} mono />
                </View>
                <Body muted style={{ fontSize: 12 }}>
                  Average decision time {results.avg_latency_ms.toFixed(0)} ms.
                </Body>
              </>
            )}
          </View>
        </Card>

        <Card style={{ marginHorizontal: space(4) }}>
          <CardHeader
            title="Recent events"
            hint="Newest face checks first"
            action={
              <Button
                label="All events"
                variant="ghost"
                small
                onPress={() => navigation.navigate("Events")}
              />
            }
          />
          <Divider />
          {recentQuery.isLoading ? (
            <View style={{ padding: space(4), gap: space(2) }}>
              <Skeleton height={56} />
              <Skeleton height={56} />
            </View>
          ) : recentQuery.isError ? (
            <ErrorNote message="Could not load events." onRetry={() => void recentQuery.refetch()} />
          ) : recent.length === 0 ? (
            <View style={{ padding: space(5), alignItems: "center", gap: space(1) }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>No events yet.</Text>
              <Text style={{ color: colors.subtle, fontSize: 12 }}>
                Trigger a capture to record the first face check.
              </Text>
            </View>
          ) : (
            recent.map((event, index) => (
              <View key={event.id}>
                {index > 0 ? <Divider /> : null}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: space(3),
                    paddingHorizontal: space(4),
                    paddingVertical: space(3),
                  }}
                >
                  <AuthImage
                    uri={photoUrl(event.id)}
                    label={`Captured frame for event ${event.id}`}
                    style={{ width: 48, height: 48 }}
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <ResultPill result={event.result} />
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {formatPktShort(event.created_at)}
                      </Text>
                    </View>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 13, fontWeight: "500" }}>
                      {event.name ?? (event.result === "UNKNOWN" ? "Unknown person" : "No face in frame")}
                    </Text>
                  </View>
                  <Button
                    label="Open"
                    variant="ghost"
                    small
                    onPress={() => rootNavigation?.navigate("EventDetail", { id: event.id })}
                  />
                </View>
              </View>
            ))
          )}
        </Card>

        <View style={{ paddingHorizontal: space(4), marginTop: space(4) }}>
          <Label>Sentinel mobile</Label>
          <Mono>{connected ? "Realtime link active" : "Reconnecting to realtime link"}</Mono>
        </View>
      </ScrollView>
    </Screen>
  );
}
