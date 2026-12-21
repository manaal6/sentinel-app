import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Alert, Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { AuthImage } from "../components/AuthImage";
import {
  Body,
  Button,
  Card,
  CardHeader,
  Divider,
  EmptyState,
  ErrorNote,
  Field,
  Label,
  PageHeader,
  Screen,
  Skeleton,
} from "../components/ui";
import { api, facePhotoUrl } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatPktShort } from "../lib/format";
import { useAppTheme } from "../theme";

type Picked = { uri: string; mimeType: string; base64: string | null };

export default function FacesScreen() {
  const { colors, space, radius } = useAppTheme();
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const facesQuery = useQuery({ queryKey: ["faces"], queryFn: api.faces });
  const faces = facesQuery.data ?? [];

  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const pickPhoto = async () => {
    setMessage(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage({ tone: "error", text: "Photo access is required to enroll a face." });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const mimeType =
        asset.mimeType ?? (asset.uri.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg");
      setPicked({ uri: asset.uri, mimeType, base64: asset.base64 ?? null });
    }
  };

  const enroll = useMutation({
    mutationFn: () => {
      if (!picked) throw new Error("Choose a photo first.");
      return api.uploadFace(name.trim(), picked);
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
      setMessage({ tone: "ok", text: `${data.name} enrolled.` });
      setName("");
      setPicked(null);
    },
    onError: (error) => {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Enrollment failed.",
      });
    },
  });

  const removeFace = useMutation({
    mutationFn: (id: number) => api.deleteFace(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
    },
    onError: (error) => {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not remove the face.",
      });
    },
  });

  const clearFaces = useMutation({
    mutationFn: api.clearFaces,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
    },
    onError: (error) => {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not clear the gallery.",
      });
    },
  });

  const confirmDelete = (id: number, faceName: string) => {
    Alert.alert(`Remove ${faceName}?`, "This face will no longer match at the door.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeFace.mutate(id) },
    ]);
  };

  const confirmClear = () => {
    Alert.alert("Clear all faces?", "Every enrolled face is removed. The unit will treat everyone as unknown.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear all", style: "destructive", onPress: () => clearFaces.mutate() },
    ]);
  };

  const canEnroll = isOwner && name.trim().length > 0 && picked !== null;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space(8) }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={facesQuery.isRefetching}
            onRefresh={() => void facesQuery.refetch()}
            tintColor={colors.teal}
          />
        }
      >
        <PageHeader
          title="Faces"
          description="Enrolled faces the backend matches against. Enroll 2–3 samples per person."
          action={
            isOwner && faces.length > 0 ? (
              <Button
                label="Clear all"
                variant="danger"
                small
                loading={clearFaces.isPending}
                onPress={confirmClear}
              />
            ) : undefined
          }
        />

        {!isOwner ? (
          <View style={{ paddingHorizontal: space(4), marginBottom: space(3) }}>
            <Body muted>Only owners can enroll or remove faces.</Body>
          </View>
        ) : (
          <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
            <CardHeader title="Enroll a face" hint="Use a straight-on, well-lit square photo." />
            <Divider />
            <View style={{ padding: space(4), gap: space(3) }}>
              <Field
                label="Name"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Ayesha"
                autoCapitalize="words"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose a face photo"
                onPress={() => void pickPhoto()}
                style={{
                  height: 132,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderStyle: picked ? "solid" : "dashed",
                  borderColor: colors.line,
                  backgroundColor: colors.raised,
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {picked ? (
                  <Image source={{ uri: picked.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                ) : (
                  <View style={{ alignItems: "center", gap: 6 }}>
                    <Ionicons name="camera-outline" size={26} color={colors.subtle} />
                    <Text style={{ color: colors.muted, fontSize: 13 }}>Choose photo</Text>
                  </View>
                )}
              </Pressable>
              <Button
                label="Enroll face"
                variant="primary"
                icon="person-add"
                disabled={!canEnroll}
                loading={enroll.isPending}
                onPress={() => enroll.mutate()}
              />
              {message ? (
                <Text style={{ color: message.tone === "ok" ? colors.ok : colors.alarm, fontSize: 12 }}>
                  {message.text}
                </Text>
              ) : null}
            </View>
          </Card>
        )}

        {facesQuery.isError ? (
          <ErrorNote message="Could not load enrolled faces." onRetry={() => void facesQuery.refetch()} />
        ) : facesQuery.isLoading ? (
          <View style={{ paddingHorizontal: space(4), gap: space(2) }}>
            <Skeleton height={72} />
            <Skeleton height={72} />
          </View>
        ) : faces.length === 0 ? (
          <Card style={{ marginHorizontal: space(4) }}>
            <EmptyState
              icon="scan-circle-outline"
              title="No faces enrolled"
              description="Every capture will be marked unknown until the first face is enrolled."
            />
          </Card>
        ) : (
          <View style={{ paddingHorizontal: space(4) }}>
            <Label style={{ marginBottom: space(2) }}>
              {faces.length} {faces.length === 1 ? "sample" : "samples"}
            </Label>
            <Card>
              {faces.map((face, index) => (
                <View key={face.id}>
                  {index > 0 ? <Divider /> : null}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), padding: space(3) }}>
                    <AuthImage
                      uri={facePhotoUrl(face.id)}
                      label={`Enrolled photo of ${face.name}`}
                      style={{ width: 52, height: 52 }}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>{face.name}</Text>
                      <Text style={{ color: colors.subtle, fontSize: 11 }}>
                        Added {formatPktShort(face.created_at)}
                        {face.created_by ? ` by ${face.created_by}` : ""}
                      </Text>
                    </View>
                    {isOwner ? (
                      <Button
                        label="Remove"
                        variant="danger"
                        small
                        loading={removeFace.isPending && removeFace.variables === face.id}
                        onPress={() => confirmDelete(face.id, face.name)}
                      />
                    ) : null}
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
