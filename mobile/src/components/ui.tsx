import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "../theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export function Screen({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[{ flex: 1, backgroundColor: colors.bg }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function Heading({ children, size = "h1" }: { children: ReactNode; size?: "h1" | "h2" | "h3" }) {
  const { colors } = useAppTheme();
  const fontSize = size === "h1" ? 28 : size === "h2" ? 20 : 16;
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: colors.text,
        fontSize,
        fontWeight: size === "h3" ? "600" : "700",
        letterSpacing: size === "h1" ? -0.6 : -0.2,
        lineHeight: fontSize * 1.25,
      }}
    >
      {children}
    </Text>
  );
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  const { colors } = useAppTheme();
  return (
    <Text style={[{ color: muted ? colors.muted : colors.text, fontSize: 14, lineHeight: 20 }, style]}>
      {children}
    </Text>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: object }) {
  const { colors } = useAppTheme();
  return (
    <Text
      style={[
        {
          color: colors.muted,
          fontSize: 11,
          fontWeight: "700",
          letterSpacing: 0.6,
          textTransform: "uppercase",
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Mono({
  children,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  style?: object;
  numberOfLines?: number;
}) {
  const { colors } = useAppTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: colors.muted, fontSize: 12, fontVariant: ["tabular-nums"] }, style]}>
      {children}
    </Text>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const { colors, space } = useAppTheme();
  return (
    <View style={{ paddingHorizontal: space(4), paddingTop: space(4), paddingBottom: space(3) }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Heading>{title}</Heading>
          {description ? (
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: space(1) }}>
              {description}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useAppTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.md,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.line,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function CardHeader({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  const { colors, space } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: space(3),
        paddingHorizontal: space(4),
        paddingTop: space(3.5),
        paddingBottom: space(2),
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{title}</Text>
        {hint ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{hint}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Divider() {
  const { colors } = useAppTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  label,
  onPress,
  variant = "secondary",
  icon,
  loading,
  disabled,
  small,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius } = useAppTheme();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.teal, fg: colors.onAccent },
    secondary: { bg: colors.raised, fg: colors.text, border: colors.line },
    ghost: { bg: "transparent", fg: colors.text },
    danger: { bg: `${colors.alarm}18`, fg: colors.alarm },
  };
  const p = palette[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={inactive ? undefined : onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 36 : 44,
          paddingHorizontal: small ? 12 : 16,
          borderRadius: radius.md,
          backgroundColor: p.bg,
          borderWidth: p.border ? StyleSheet.hairlineWidth : 0,
          borderColor: p.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: inactive ? 0.55 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={p.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={small ? 16 : 18} color={p.fg} />
      ) : null}
      <Text style={{ color: p.fg, fontSize: small ? 13 : 14, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function Pill({
  label,
  tone,
  icon,
}: {
  label: string;
  tone: "ok" | "warn" | "alarm" | "offline" | "teal";
  icon?: IconName;
}) {
  const { colors, radius } = useAppTheme();
  const color = {
    ok: colors.ok,
    warn: colors.warn,
    alarm: colors.alarm,
    offline: colors.subtle,
    teal: colors.teal,
  }[tone];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: radius.sm,
        backgroundColor: `${color}1F`,
      }}
    >
      {icon ? <Ionicons name={icon} size={13} color={color} /> : null}
      <Text style={{ color, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function ResultPill({ result }: { result: string }) {
  if (result === "KNOWN") return <Pill label="Known" tone="ok" icon="checkmark-circle" />;
  if (result === "UNKNOWN") return <Pill label="Unknown" tone="alarm" icon="alert-circle" />;
  return <Pill label="No face" tone="warn" icon="scan-circle" />;
}

export function OnlinePill({ online }: { online: boolean }) {
  return online ? (
    <Pill label="Online" tone="ok" icon="wifi" />
  ) : (
    <Pill label="Offline" tone="offline" icon="cloud-offline" />
  );
}

export function ArmedPill({ armed }: { armed: boolean }) {
  return armed ? (
    <Pill label="Armed" tone="teal" icon="shield-checkmark" />
  ) : (
    <Pill label="Disarmed" tone="offline" icon="shield-outline" />
  );
}

export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label: string; style?: StyleProp<TextStyle> }) {
  const { colors, radius, space } = useAppTheme();
  return (
    <View style={{ gap: space(1.5) }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={colors.subtle}
        {...props}
        style={[
          {
            minHeight: 46,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            color: colors.text,
            paddingHorizontal: 12,
            fontSize: 15,
          },
          style,
        ]}
      />
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const { colors, space, radius } = useAppTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: space(10), paddingHorizontal: space(6) }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: radius.lg,
          backgroundColor: colors.raised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={24} color={colors.subtle} />
      </View>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginTop: space(4) }}>{title}</Text>
      <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: space(1.5) }}>
        {description}
      </Text>
      {action ? <View style={{ marginTop: space(4) }}>{action}</View> : null}
    </View>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors, space, radius } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space(2.5),
        marginHorizontal: space(4),
        marginVertical: space(2),
        padding: space(3),
        borderRadius: radius.md,
        backgroundColor: `${colors.alarm}14`,
      }}
    >
      <Ionicons name="alert-circle" size={18} color={colors.alarm} />
      <Text style={{ color: colors.alarm, fontSize: 13, flex: 1 }}>{message}</Text>
      {onRetry ? <Button label="Retry" variant="ghost" small onPress={onRetry} /> : null}
    </View>
  );
}

export function Metric({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexBasis: "48%", flexGrow: 1, gap: 2 }}>
      <Label>{label}</Label>
      <Text
        style={{
          color: colors.text,
          fontSize: 15,
          fontWeight: "600",
          fontVariant: mono ? ["tabular-nums"] : undefined,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function Skeleton({ height = 80 }: { height?: number }) {
  const { colors, radius } = useAppTheme();
  return <View style={{ height, borderRadius: radius.md, backgroundColor: colors.raised }} />;
}
