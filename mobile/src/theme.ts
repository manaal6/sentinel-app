import { useColorScheme } from "react-native";

export type Scheme = "light" | "dark";

const light = {
  bg: "#F6F8FB",
  surface: "#FFFFFF",
  raised: "#EEF2F7",
  line: "#DCE3EC",
  text: "#0B1220",
  muted: "#46536B",
  subtle: "#7C8AA3",
  teal: "#19C3B1",
  tealDark: "#0E8C80",
  onAccent: "#062420",
  ok: "#1F9D55",
  warn: "#B87700",
  alarm: "#D32F23",
};

const dark = {
  bg: "#0F1B2D",
  surface: "#16263D",
  raised: "#1E3350",
  line: "#2A4260",
  text: "#E6EDF6",
  muted: "#A9B7C9",
  subtle: "#7C8AA3",
  teal: "#19C3B1",
  tealDark: "#12A093",
  onAccent: "#062420",
  ok: "#34C47C",
  warn: "#E5A21B",
  alarm: "#F0594D",
};

export const space = (n: number) => n * 4;
export const radius = { sm: 6, md: 8, lg: 12 };

export function useAppTheme() {
  const scheme: Scheme = useColorScheme() === "light" ? "light" : "dark";
  return {
    scheme,
    dark: scheme === "dark",
    colors: scheme === "dark" ? dark : light,
    space,
    radius,
  };
}

export type Theme = ReturnType<typeof useAppTheme>;
export type Colors = typeof light;
