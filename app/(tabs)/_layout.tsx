import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, StyleSheet, View, Text } from "react-native";
import { COLORS } from "@/constants/theme";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const iconMap: Record<string, { icon: string; iconOutline: string; label: string }> = {
  index: { icon: "home", iconOutline: "home-outline", label: "Feed" },
  search: { icon: "search", iconOutline: "search-outline", label: "Search" },
  saved: { icon: "bookmark", iconOutline: "bookmark-outline", label: "Saved" },
  profile: { icon: "person", iconOutline: "person-outline", label: "Profile" },
};

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const visibleRoutes = state.routes.filter((r) => r.name !== "edit-profile" && r.name !== "notifications");

  return (
    <View style={styles.tabBarContainer}>
      <View style={styles.tabBarBackground} />
      <View style={styles.tabBarInner}>
        {visibleRoutes.map((route) => {
          const isFocused = state.routes[state.index].name === route.name;
          const color = isFocused ? COLORS.primaryLight : COLORS.textMuted;
          const { icon, iconOutline, label } = iconMap[route.name] ?? {};

          return (
            <Pressable
              key={route.name}
              style={styles.tabItem}
              onPress={() => navigation.navigate(route.name)}
            >
              <Ionicons
                name={(isFocused ? icon : iconOutline) as any}
                size={22}
                color={color}
              />
              <Text style={[styles.tabLabel, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={styles.fab}
        onPress={() => navigation.navigate("create")}
      >
        <View style={styles.fabInner}>
          <Ionicons name="add" size={30} color="#fff" />
        </View>
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Feed" }} />
      <Tabs.Screen name="search" options={{ title: "Search" }} />
      <Tabs.Screen name="create" options={{ title: "Create" }} />
      <Tabs.Screen name="saved" options={{ title: "Saved" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="edit-profile" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 20 : 12,
    left: 16,
    right: 16,
    height: Platform.OS === "ios" ? 56 : 52,
    borderRadius: 20,
  },
  tabBarBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  tabBarInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "600",
  },
  fab: {
    position: "absolute",
    left: "50%",
    marginLeft: -32,
    top: -22,
  },
  fabInner: {
    width: 66,
    height: 66,
    borderRadius: 34,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
});
