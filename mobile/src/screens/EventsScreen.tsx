import { Ionicons } from "@expo/vector-icons";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";

import { AuthImage } from "../components/AuthImage";
import {
  Body,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  PageHeader,
  ResultPill,
  Screen,
  Skeleton,
} from "../components/ui";
import { api, photoUrl } from "../lib/api";
import { formatPktShort } from "../lib/format";
import type { RootStackParamList, TabParamList } from "../lib/nav";
import type { EventResult } from "../lib/types";
import { useAppTheme } from "../theme";

const LIMIT = 25;
const RESULT_OPTIONS: { value: "" | EventResult; label: string }[] = [
  { value: "", label: "All" },
  { value: "UNKNOWN", label: "Unknown" },
  { value: "KNOWN", label: "Known" },
  { value: "NOFACE", label: "No face" },
];

export default function EventsScreen() {
  const { colors, space, radius } = useAppTheme();
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const [result, setResult] = useState<"" | EventResult>("");
  const [nameInput, setNameInput] = useState("");
  const [queryName, setQueryName] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQueryName(nameInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [nameInput]);

  const listQuery = useQuery({
    queryKey: ["events", "list", { result, name: queryName, page }],
    queryFn: () => api.events(LIMIT, page * LIMIT, result || undefined),
    placeholderData: keepPreviousData,
  });

  const events = listQuery.data ?? [];
  const filtered = Boolean(result) || Boolean(queryName);
  const reset = () => {
    setResult("");
    setNameInput("");
    setQueryName("");
    setPage(0);
  };

  return (
    <Screen>
      <PageHeader title="Events" description="Every face check the unit reports." />

      <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
        <View style={{ padding: space(3), gap: space(3) }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {RESULT_OPTIONS.map((option) => {
              const active = result === option.value;
              return (
                <Pressable
                  key={option.value || "all"}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setResult(option.value);
                    setPage(0);
                  }}
                  style={{
                    minHeight: 36,
                    paddingHorizontal: 12,
                    borderRadius: radius.sm,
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

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingHorizontal: 10,
                minHeight: 42,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.surface,
              }}
            >
              <Ionicons name="search" size={16} color={colors.subtle} />
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Search person"
                placeholderTextColor={colors.subtle}
                autoCapitalize="none"
                style={{ flex: 1, color: colors.text, fontSize: 14, paddingVertical: 0 }}
              />
            </View>
            {filtered ? <Button label="Reset" variant="ghost" small onPress={reset} /> : null}
          </View>
        </View>
      </Card>

      {listQuery.isError ? (
        <ErrorNote message="Could not load events." onRetry={() => void listQuery.refetch()} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(6) }}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
              tintColor={colors.teal}
            />
          }
          ListEmptyComponent={
            listQuery.isLoading ? (
              <View style={{ gap: space(2) }}>
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} height={64} />
                ))}
              </View>
            ) : (
              <Card>
                <EmptyState
                  icon={filtered ? "search" : "pulse"}
                  title={filtered ? "No events match these filters" : "No events yet"}
                  description={
                    filtered
                      ? "Try another result or clear the search."
                      : "Events appear when the PIR sensor triggers a capture."
                  }
                  action={filtered ? <Button label="Clear filters" onPress={reset} /> : undefined}
                />
              </Card>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open event ${item.id}, ${item.result}`}
              onPress={() => rootNavigation?.navigate("EventDetail", { id: item.id })}
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
            >
              <Card style={{ marginBottom: space(2) }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), padding: space(3) }}>
                  <AuthImage
                    uri={photoUrl(item.id)}
                    label={`Captured frame for event ${item.id}`}
                    style={{ width: 56, height: 56 }}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <ResultPill result={item.result} />
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {formatPktShort(item.created_at)}
                      </Text>
                    </View>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                      {item.name ?? (item.result === "UNKNOWN" ? "Unknown person" : "No face in frame")}
                    </Text>
                    <Text style={{ color: colors.subtle, fontSize: 11 }}>
                      {item.confidence === null ? "No score" : `${Math.round(item.confidence * 100)}% match`}
                      {item.latency_ms === null ? "" : ` · ${item.latency_ms} ms`}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
                </View>
              </Card>
            </Pressable>
          )}
          ListFooterComponent={
            events.length > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2), paddingTop: space(2) }}>
                <Body muted style={{ fontSize: 12 }}>
                  Page {page + 1} · {events.length} shown
                </Body>
                <View style={{ flexDirection: "row", gap: space(2) }}>
                  <Button
                    label="Previous"
                    small
                    disabled={page === 0 || listQuery.isFetching}
                    onPress={() => setPage((value) => Math.max(0, value - 1))}
                  />
                  <Button
                    label="Next"
                    small
                    disabled={events.length < LIMIT || listQuery.isFetching}
                    onPress={() => setPage((value) => value + 1)}
                  />
                </View>
              </View>
            ) : undefined
          }
        />
      )}
    </Screen>
  );
}
