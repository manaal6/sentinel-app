import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { ComponentProps } from "react";

import type { RootStackParamList, TabParamList } from "./lib/nav";
import AccuracyScreen from "./screens/AccuracyScreen";
import AccountScreen from "./screens/AccountScreen";
import EventDetailScreen from "./screens/EventDetailScreen";
import EventsScreen from "./screens/EventsScreen";
import FacesScreen from "./screens/FacesScreen";
import OverviewScreen from "./screens/OverviewScreen";
import { useAppTheme } from "./theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TABS: { name: keyof TabParamList; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: "Overview", title: "Overview", icon: "pulse-outline", activeIcon: "pulse" },
  { name: "Events", title: "Events", icon: "images-outline", activeIcon: "images" },
  { name: "Faces", title: "Faces", icon: "scan-circle-outline", activeIcon: "scan-circle" },
  { name: "Accuracy", title: "Accuracy", icon: "analytics-outline", activeIcon: "analytics" },
  { name: "Account", title: "Account", icon: "person-circle-outline", activeIcon: "person-circle" },
];

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function Tabs() {
  const { colors } = useAppTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const meta = TABS.find((tab) => tab.name === route.name);
        return {
          headerShown: false,
          tabBarActiveTintColor: colors.teal,
          tabBarInactiveTintColor: colors.subtle,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
          tabBarHideOnKeyboard: true,
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons
              name={focused ? (meta?.activeIcon ?? "ellipse") : (meta?.icon ?? "ellipse-outline")}
              size={size}
              color={color as string}
            />
          ),
        };
      }}
    >
      <Tab.Screen name="Overview" component={OverviewScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Faces" component={FacesScreen} />
      <Tab.Screen name="Accuracy" component={AccuracyScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { colors, dark } = useAppTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    dark,
    colors: {
      ...base.colors,
      primary: colors.teal,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.line,
      notification: colors.alarm,
    },
  };

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen
          name="EventDetail"
          component={EventDetailScreen}
          options={{ animation: "slide_from_right" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
