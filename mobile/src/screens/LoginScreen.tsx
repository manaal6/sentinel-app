import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_BASE } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useAppTheme } from "../theme";
import { Button, Field, Heading } from "../components/ui";

export default function LoginScreen() {
  const { colors, scheme, space, radius } = useAppTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space(6) }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: space(8) }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: radius.lg,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="shield-checkmark" size={34} color={colors.teal} />
          </View>
          <Heading>Sentinel</Heading>
          <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
            AI face-verified security
          </Text>
        </View>

        <View style={{ gap: space(4) }}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="owner@example.com"
          />
          <View>
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              placeholder="Password"
              onSubmitEditing={() => void submit()}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              onPress={() => setShowPassword((value) => !value)}
              style={{ position: "absolute", right: 4, bottom: 2, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name={showPassword ? "eye-off" : "eye"} size={18} color={colors.subtle} />
            </Pressable>
          </View>

          {error ? (
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "flex-start",
                padding: space(3),
                borderRadius: radius.md,
                backgroundColor: `${colors.alarm}14`,
              }}
            >
              <Ionicons name="alert-circle" size={18} color={colors.alarm} />
              <Text style={{ color: colors.alarm, fontSize: 13, flex: 1 }}>{error}</Text>
            </View>
          ) : null}

          <Button label="Sign in" variant="primary" onPress={() => void submit()} loading={busy} />

          <Text style={{ color: colors.subtle, fontSize: 11, textAlign: "center" }}>
            Server: {API_BASE} · {scheme === "dark" ? "Dark" : "Light"} theme
          </Text>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
