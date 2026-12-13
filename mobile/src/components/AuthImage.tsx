import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Platform, View, type StyleProp, type ImageStyle } from "react-native";

import { authImageHeaders } from "../lib/api";
import { useAppTheme } from "../theme";

export function AuthImage({
  uri,
  style,
  label,
}: {
  uri: string;
  style?: StyleProp<ImageStyle>;
  label?: string;
}) {
  const { colors, radius } = useAppTheme();
  const isWeb = Platform.OS === "web";
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [webUri, setWebUri] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    setWebUri(null);
    setObjectUrl(null);
  }, [uri]);

  useEffect(() => {
    if (!isWeb || failed) return;
    let cancelled = false;
    let url: string | null = null;
    (async () => {
      try {
        const headers = authImageHeaders();
        const response = await fetch(uri, { headers });
        if (!response.ok) {
          if (!cancelled) setFailed(true);
          return;
        }
        const blob = await response.blob();
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        if (!cancelled) setObjectUrl(url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [uri, isWeb, failed]);

  if (failed) {
    return (
      <View
        style={[
          {
            backgroundColor: colors.raised,
            borderRadius: radius.sm,
            alignItems: "center",
            justifyContent: "center",
          },
          style,
        ]}
      >
        <Ionicons name="image-outline" size={22} color={colors.subtle} />
      </View>
    );
  }

  if (isWeb && !objectUrl) {
    return (
      <View style={[{ backgroundColor: colors.raised, borderRadius: radius.sm }, style]}>
        <View style={{ alignItems: "center", justifyContent: "center", height: "100%" }}>
          <Ionicons name="image-outline" size={22} color={colors.subtle} />
        </View>
      </View>
    );
  }

  return (
    <View style={[{ backgroundColor: colors.raised, borderRadius: radius.sm, overflow: "hidden" }, style]}>
      {!loaded ? (
        <View style={{ ...({ position: "absolute", inset: 0 } as object), alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="image-outline" size={22} color={colors.subtle} />
        </View>
      ) : null}
      <Image
        accessibilityLabel={label}
        source={
          isWeb
            ? { uri: objectUrl as string }
            : { uri, headers: authImageHeaders() }
        }
        style={{ width: "100%", height: "100%" }}
        resizeMode="cover"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
