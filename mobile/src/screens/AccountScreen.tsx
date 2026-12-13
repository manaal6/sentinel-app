import { useQuery } from "@tanstack/react-query";
import { Alert, ScrollView, Text, View } from "react-native";

import {
  Body,
  Button,
  Card,
  CardHeader,
  Divider,
  Label,
  Mono,
  PageHeader,
  Pill,
  Screen,
} from "../components/ui";
import { API_BASE, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatPkt } from "../lib/format";
import { useAppTheme } from "../theme";

export default function AccountScreen() {
  const { colors, space, scheme } = useAppTheme();
  const { session, isOwner, logout } = useAuth();
  const meQuery = useQuery({ queryKey: ["me"], queryFn: api.me });

  const confirmSignOut = () => {
    Alert.alert("Sign out?", "You will need your password to sign back in.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void logout() },
    ]);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: space(10) }}>
        <PageHeader title="Account" description="Your session and this build." />

        <Card style={{ marginHorizontal: space(4), marginBottom: space(3) }}>
          <CardHeader
            title={session?.email ?? "Signed in"}
            hint={meQuery.data ? `Member since ${formatPkt(meQuery.data.created_at)}` : undefined}
            action={<Pill label={isOwner ? "Owner" : "Viewer"} tone={isOwner ? "teal" : "offline"} icon="person" />}
          />
          <Divider />
          <View style={{ padding: space(4), gap: space(3) }}>
            <View style={{ gap: 2 }}>
              <Label>Access</Label>
              <Body>
                {isOwner
                  ? "Owners can arm and disarm the unit, enroll faces, label events, and delete records."
                  : "Viewers can watch events and reports. Arming, labelling, and enrollment are owner-only."}
              </Body>
            </View>
            <View style={{ gap: 2 }}>
              <Label>Server</Label>
              <Mono>{API_BASE}</Mono>
            </View>
            <View style={{ gap: 2 }}>
              <Label>Appearance</Label>
              <Mono>{scheme === "dark" ? "Dark (follows system)" : "Light (follows system)"}</Mono>
            </View>
          </View>
          <Divider />
          <View style={{ padding: space(4) }}>
            <Button label="Sign out" variant="secondary" icon="log-out-outline" onPress={confirmSignOut} />
          </View>
        </Card>

        <Card style={{ marginHorizontal: space(4) }}>
          <CardHeader title="About Sentinel" hint="AI face-verified smart security" />
          <Divider />
          <View style={{ padding: space(4), gap: space(2) }}>
            <Body muted>
              The ESP32-CAM detects capture events; face matching runs on the Sentinel backend. This
              app is a companion console, not an on-device recognizer.
            </Body>
            <Text style={{ color: colors.subtle, fontSize: 11 }}>Mobile build 0.1.0 · Expo</Text>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
