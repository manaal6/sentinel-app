import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

import { AuthImage } from "../components/AuthImage";
import {
  Body,
  Button,
  Card,
  CardHeader,
  Divider,
  ErrorNote,
  Label,
  Metric,
  Mono,
  ResultPill,
  Screen,
  Skeleton,
} from "../components/ui";
import { api, photoUrl } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatPkt, formatPercent, relativeTime } from "../lib/format";
import type { RootStackParamList } from "../lib/nav";
import type { EventResult } from "../lib/types";
import { useAppTheme } from "../theme";

const LABEL_OPTIONS: { value: "" | EventResult; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "KNOWN", label: "Known" },
  { value: "UNKNOWN", label: "Unknown" },
  { value: "NOFACE", label: "No face" },
];

type Props = NativeStackScreenProps<RootStackParamList, "EventDetail">;

export default function EventDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, space } = useAppTheme();
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["events", "one", id],
    queryFn: () => api.event(id),
  });
  const event = query.data;

  const [expected, setExpected] = useState<"" | EventResult>("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (event) setExpected((event.expected_label as EventResult | null) ?? "");
  }, [event?.id, event?.expected_label, event]);

  const label = useMutation({
    mutationFn: () => api.labelEvent(id, expected === "" ? null : expected),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      await queryClient.invalidateQueries({ queryKey: ["test-results"] });
      setMessage({ tone: "ok", text: "Expected outcome saved." });
    },
    onError: (error) => {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not save the label.",
      });
    },
  });

  const remove = useMutation({
    mutationFn: () => api.deleteEvent(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      await queryClient.invalidateQueries({ queryKey: ["test-results"] });
      navigation.goBack();
    },
    onError: (error) => {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not delete the event.",
      });
    },
  });

  const confirmDelete = () => {
    Alert.alert(
      "Delete this event?",
      "The event row and its captured photo are removed permanently.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => remove.mutate() },
      ],
    );
  };

  const matches =
    event?.expected_label != null ? event.result === event.expected_label : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: space(8) }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space(2),
            paddingHorizontal: space(3),
            paddingTop: space(2),
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to events"
            onPress={() => navigation.goBack()}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>Event #{id}</Text>
        </View>

        {query.isLoading ? (
          <View style={{ padding: space(4), gap: space(3) }}>
            <Skeleton height={240} />
            <Skeleton height={18} />
            <Skeleton height={90} />
          </View>
        ) : query.isError || !event ? (
          <ErrorNote message="Could not load this event." onRetry={() => void query.refetch()} />
        ) : (
          <>
            <View style={{ paddingHorizontal: space(4), paddingTop: space(2) }}>
              <AuthImage
                uri={photoUrl(event.id)}
                label={`Captured frame for event ${event.id}`}
                style={{ width: "100%", aspectRatio: 4 / 3 }}
              />
            </View>

            <View style={{ paddingHorizontal: space(4), paddingTop: space(4) }}>
              <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space(2) }}>
                <ResultPill result={event.result} />
                {event.expected_label ? (
                  <>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Expected</Text>
                    <ResultPill result={event.expected_label} />
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Ionicons
                        name={matches ? "checkmark-circle" : "alert-circle"}
                        size={14}
                        color={matches ? colors.ok : colors.alarm}
                      />
                      <Text style={{ color: matches ? colors.ok : colors.alarm, fontSize: 12, fontWeight: "600" }}>
                        {matches ? "Matches" : "Differs"}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>
            </View>

            <Card style={{ margin: space(4) }}>
              <CardHeader title="Details" hint={`Received ${relativeTime(event.created_at)}`} />
              <Divider />
              <View style={{ padding: space(4), flexDirection: "row", flexWrap: "wrap", gap: space(4) }}>
                <Metric label="Captured" value={formatPkt(event.created_at)} />
                <Metric label="Detected" value={event.name ?? "—"} />
                <Metric
                  label="Confidence"
                  value={event.confidence === null ? "—" : formatPercent(event.confidence)}
                  mono
                />
                <Metric label="Latency" value={event.latency_ms === null ? "—" : `${event.latency_ms} ms`} mono />
                <View style={{ flexBasis: "100%", gap: 2 }}>
                  <Label>Device</Label>
                  <Mono>{event.device_id}</Mono>
                </View>
                <View style={{ flexBasis: "100%", gap: 2 }}>
                  <Label>Photo</Label>
                  <Mono numberOfLines={1}>{event.photo_path ?? "Not stored"}</Mono>
                </View>
              </View>
            </Card>

            {isOwner ? (
              <Card style={{ marginHorizontal: space(4) }}>
                <CardHeader
                  title="Labelling"
                  hint="Labelled events feed the accuracy report."
                />
                <Divider />
                <View style={{ padding: space(4), gap: space(3) }}>
                  <Label>Expected outcome</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {LABEL_OPTIONS.map((option) => {
                      const active = expected === option.value;
                      return (
                        <Pressable
                          key={option.value || "none"}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => setExpected(option.value)}
                          style={{
                            minHeight: 38,
                            paddingHorizontal: 12,
                            borderRadius: 6,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: active ? colors.teal : "transparent",
                            borderWidth: active ? 0 : 1,
                            borderColor: colors.line,
                          }}
                        >
                          <Text
                            style={{
                              color: active ? colors.onAccent : colors.muted,
                              fontSize: 12,
                              fontWeight: "600",
                            }}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Button
                    label="Save label"
                    variant="primary"
                    loading={label.isPending}
                    onPress={() => label.mutate()}
                  />
                  {message ? (
                    <Text style={{ color: message.tone === "ok" ? colors.ok : colors.alarm, fontSize: 12 }}>
                      {message.text}
                    </Text>
                  ) : null}
                </View>
                <Divider />
                <View style={{ padding: space(4) }}>
                  <Button
                    label="Delete event"
                    variant="danger"
                    icon="trash"
                    loading={remove.isPending}
                    onPress={confirmDelete}
                  />
                  <Body muted style={{ fontSize: 11, marginTop: space(2) }}>
                    This removes the record and photo permanently.
                  </Body>
                </View>
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
