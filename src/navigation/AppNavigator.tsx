import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "../lib/firebase";
import AppTabs from "./AppTabs";
import LoginScreen from "../screens/LoginScreen";
import { usePrefs } from "../ui/preferences";

export type RootStackParamList = {
    Login: undefined;
    App: undefined;
};

// Stack tipado melhora segurança de navegação e evita rotas inválidas.
const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
    // Preferências do usuário usadas para adaptar comportamento da interface.
    const { prefs } = usePrefs();

    // Permite reduzir estímulos visuais quando animações estão desativadas.
    const animationsEnabled = !!prefs.animationsEnabled;

    // Estado do usuário autenticado.
    const [user, setUser] = useState<User | null>(null);

    // Estado de carregamento enquanto o Firebase verifica a sessão.
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Listener reativo do Firebase Auth para mudanças de sessão.
        const unsub = onAuthStateChanged(auth, (u) => {
            setUser(u);
            setLoading(false);
        });

        // Cleanup do listener ao desmontar o componente.
        return unsub;
    }, []);

    // Tela de loading simples enquanto a autenticação inicial é resolvida.
    if (loading) {
        return (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator />
            </View>
        );
    }

    return (
        <NavigationContainer>
            <Stack.Navigator
                screenOptions={{
                    headerShown: false,

                    // Transição controlada por preferência do usuário.
                    animation: animationsEnabled ? "fade" : "none",
                }}
            >
                {user ? (
                    // Usuário autenticado entra na aplicação principal.
                    <Stack.Screen name="App" component={AppTabs} />
                ) : (
                    // Caso contrário, permanece na tela de login.
                    <Stack.Screen name="Login" component={LoginScreen} />
                )}
            </Stack.Navigator>
        </NavigationContainer>
    );
}