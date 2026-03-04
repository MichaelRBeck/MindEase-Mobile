import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { tokens } from "../ui/tokens";
import { usePrefs } from "../ui/preferences";

import HomeScreen from "../screens/HomeScreen";
import TasksScreen from "../screens/TasksScreen";
import PomodoroScreen from "../screens/PomodoroScreen";
import ProfileScreen from "../screens/ProfileScreen";

export type AppTabsParamList = {
    Home: undefined;
    Tasks: { openCreate?: boolean } | undefined;
    Pomodoro: undefined;
    Profile: undefined;
};

const Tab = createBottomTabNavigator<AppTabsParamList>();

export default function AppTabs() {
    const { prefs } = usePrefs();

    // Preferência de animações usada para controlar comportamento de renderização.
    const animationsEnabled = !!prefs.animationsEnabled;

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: true,
                tabBarShowLabel: true,
                tabBarHideOnKeyboard: true,

                // Uso de design tokens mantém consistência visual entre telas.
                headerStyle: { backgroundColor: tokens.color.bgMain },
                headerTitleStyle: { fontFamily: "Nunito_700Bold" },
                headerShadowVisible: false,

                tabBarLabelPosition: "below-icon",

                // Estilização focada em legibilidade e toque confortável.
                tabBarStyle: {
                    backgroundColor: tokens.color.bgMain,
                    borderTopColor: tokens.color.border,
                    borderTopWidth: 1,
                    paddingVertical: 6,
                    height: 72,
                    paddingTop: 8,
                    paddingBottom: 10,
                },

                // Tipografia consistente com o restante da interface.
                tabBarLabelStyle: {
                    fontFamily: "Nunito_700Bold",
                    fontSize: 12,
                    marginTop: 2,
                },

                // Ajuste fino de espaçamento do ícone para melhor alinhamento visual.
                tabBarIconStyle: {
                    marginTop: 2,
                },

                tabBarActiveTintColor: tokens.color.brandPrimary,
                tabBarInactiveTintColor: tokens.color.textMuted,

                // Área de toque mais confortável e feedback visual suave.
                tabBarItemStyle: {
                    borderRadius: 16,
                    marginHorizontal: 8,
                },

                // Destaque leve no item ativo, evitando estímulos visuais agressivos.
                tabBarActiveBackgroundColor: prefs.contrastLevel === "high"
                    ? "rgba(15, 27, 42, 0.08)"
                    : "rgba(0, 0, 0, 0.04)",

                // Seleção dinâmica do ícone com base na rota atual.
                tabBarIcon: ({ color, size, focused }) => {
                    const icon =
                        route.name === "Home"
                            ? focused ? "home" : "home-outline"
                            : route.name === "Tasks"
                                ? focused ? "checkbox" : "checkbox-outline"
                                : route.name === "Pomodoro"
                                    ? focused ? "timer" : "timer-outline"
                                    : focused ? "person" : "person-outline";

                    return <Ionicons name={icon as any} size={size} color={color} />;
                },

                // Lazy loading reduz custo de renderização inicial.
                lazy: true,

                // freezeOnBlur evita re-render desnecessário em telas inativas.
                freezeOnBlur: !prefs.animationsEnabled,
            })}
        >
            <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Início" }} />
            <Tab.Screen name="Tasks" component={TasksScreen} options={{ title: "Tarefas" }} />
            <Tab.Screen name="Pomodoro" component={PomodoroScreen} options={{ title: "Pomodoro" }} />
            <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: "Perfil" }} />
        </Tab.Navigator>
    );
}