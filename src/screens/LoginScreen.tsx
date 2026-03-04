import React, { useMemo, useState } from "react";
import { Alert, Pressable, View, ActivityIndicator, Keyboard, TouchableWithoutFeedback } from "react-native";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../lib/firebase";
import { Card, Input, PrimaryButton, Screen, SecondaryButton, Text } from "../ui/components";
import { usePrefs } from "../ui/preferences";

type Step = "welcome" | "form";
type Mode = "login" | "register";

export default function LoginScreen() {
    // Preferências do usuário influenciam espaçamento e, indiretamente, carga cognitiva na tela.
    const { prefs } = usePrefs();

    // Step separa “boas-vindas” de “formulário”, reduzindo densidade inicial (progressive disclosure).
    const [step, setStep] = useState<Step>("welcome");

    // Mode controla fluxo de autenticação sem múltiplas telas (menos navegação, mais previsível).
    const [mode, setMode] = useState<Mode>("login");

    // Controle explícito de visibilidade de senha favorece usabilidade e reduz erros de digitação.
    const [showPassword, setShowPassword] = useState(false);

    // Estado controlado para inputs (facilita validação e feedback).
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    // Busy evita múltiplos submits e dá feedback “gentil” com indicador.
    const [busy, setBusy] = useState(false);

    const subtitle = useMemo(() => {
        // Texto curto e contextual: reforça propósito sem poluir a UI.
        if (step === "welcome") return "Organize tarefas e foco com menos esforço.";
        return mode === "login" ? "Entre para acessar seu painel." : "Crie sua conta para salvar preferências.";
    }, [mode, step]);

    async function handleSubmit() {
        try {
            setBusy(true);

            // Trim reduz falhas comuns (ex: espaço no email).
            const e = email.trim();
            if (!e || !password) {
                Alert.alert("Falta informação", "Preencha email e senha.");
                return; // retorno antecipado mantém fluxo simples e legível
            }

            if (mode === "login") {
                // Login direto no Firebase Auth.
                await signInWithEmailAndPassword(auth, e, password);
            } else {
                // Cadastro e retorno ao modo login: fluxo explícito e previsível.
                await createUserWithEmailAndPassword(auth, e, password);

                Alert.alert("Conta criada", "Agora é só entrar com seu email e senha.");
                setMode("login");
            }
        } catch (err: any) {
            // Mapeamento de erros por code: melhora comunicação e reduz ansiedade.
            const code = err?.code ?? "";

            let message = "Não foi possível continuar.";

            if (code.includes("invalid-email")) {
                message = "Email inválido.";
            } else if (code.includes("user-not-found")) {
                message = "Usuário não encontrado.";
            } else if (code.includes("wrong-password")) {
                message = "Senha incorreta.";
            } else if (code.includes("email-already-in-use")) {
                message = "Este email já está cadastrado.";
            } else if (code.includes("weak-password")) {
                message = "A senha deve ter pelo menos 6 caracteres.";
            }

            Alert.alert("Atenção", message);
        } finally {
            // finally garante reset do busy inclusive em retornos/erros.
            setBusy(false);
        }
    }

    return (
        // Dismiss do teclado ao tocar fora reduz fricção em mobile.
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <View style={{ flex: 1 }}>
                <Screen scroll>
                    <View style={{ gap: 8, marginTop: 48 }}>
                        <Text variant="title">MindEase</Text>
                        <Text variant="muted">{subtitle}</Text>
                    </View>

                    {step === "welcome" ? (
                        <>
                            <Card>
                                <View style={{ gap: 10 }}>
                                    <Text variant="h2">Como ajuda</Text>

                                    {/* Bullets curtos: comunicação rápida, sem blocos longos de texto. */}
                                    <Bullet text="Complexidade ajustável (simples → detalhado)." />
                                    <Bullet text="Modo foco para reduzir distrações." />
                                    <Bullet text="Pomodoro gentil com pausas." />

                                    <View style={{ height: 6 }} />

                                    <View style={{ gap: 10 }}>
                                        <PrimaryButton
                                            title="Começar"
                                            onPress={() => {
                                                // Define intenção (cadastro) antes de abrir o form.
                                                setMode("register");
                                                setStep("form");
                                            }}
                                        />

                                        <SecondaryButton
                                            title="Já tenho conta"
                                            onPress={() => {
                                                setMode("login");
                                                setStep("form");
                                            }}
                                        />
                                    </View>
                                </View>
                            </Card>

                            {/* Microcopy orienta onde ajustar preferências depois (reduz dúvida do usuário). */}
                            <Text variant="muted">
                                Dica: depois você pode ajustar fonte, espaçamento e modo foco no Perfil.
                            </Text>
                        </>
                    ) : (
                        <Card>
                            {busy && (
                                // Feedback de processamento: simples e não intrusivo.
                                <View style={{ alignItems: "center", marginTop: 8 }}>
                                    <ActivityIndicator />
                                    <View style={{ height: 6 }} />
                                    <Text variant="muted">Processando…</Text>
                                </View>
                            )}

                            <View style={{ gap: 12 }}>
                                <Text variant="h2">{mode === "login" ? "Entrar" : "Criar conta"}</Text>

                                {/* Toggle quereduz navegação e mantém estado visível. */}
                                <View style={{ flexDirection: "row", gap: 10 }}>
                                    <Pressable
                                        accessibilityRole="button"
                                        // selected ajuda leitores de tela a entenderem o estado do toggle.
                                        accessibilityState={{ selected: mode === "login" }}
                                        onPress={() => setMode("login")}
                                        style={{
                                            flex: 1,
                                            // Espaçamento escalado por prefs -> coerente com acessibilidade cognitiva.
                                            paddingVertical: 12 * prefs.spacingMultiplier,
                                            borderRadius: 999,
                                            borderWidth: 2,
                                            borderColor: mode === "login" ? "#00000022" : "#00000012",
                                            backgroundColor: mode === "login" ? "#00000008" : "#FFFFFF",
                                            alignItems: "center",
                                        }}
                                    >
                                        <Text>Entrar</Text>
                                    </Pressable>

                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: mode === "register" }}
                                        onPress={() => setMode("register")}
                                        style={{
                                            flex: 1,
                                            paddingVertical: 12 * prefs.spacingMultiplier,
                                            borderRadius: 999,
                                            borderWidth: 2,
                                            borderColor: mode === "register" ? "#00000022" : "#00000012",
                                            backgroundColor: mode === "register" ? "#00000008" : "#FFFFFF",
                                            alignItems: "center",
                                        }}
                                    >
                                        <Text>Criar</Text>
                                    </Pressable>
                                </View>

                                {/* Input controlado facilita validação */}
                                <Input value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoFocus />

                                <View style={{ position: "relative" }}>
                                    <Input
                                        value={password}
                                        onChangeText={setPassword}
                                        placeholder="Senha"
                                        secureTextEntry={!showPassword}
                                    />

                                    <Pressable
                                        onPress={() => setShowPassword((v) => !v)}
                                        accessibilityRole="button"
                                        style={{
                                            position: "absolute",
                                            right: 16,
                                            top: "50%",
                                            marginTop: -10,
                                        }}
                                    >
                                        <Text variant="muted">
                                            {showPassword ? "Ocultar" : "Mostrar"}
                                        </Text>
                                    </Pressable>
                                </View>

                                <View style={{ gap: 10 }}>
                                    <PrimaryButton
                                        // Label muda com busy para reduzir dúvida (“clicou e nada aconteceu?”).
                                        title={busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
                                        onPress={handleSubmit}
                                        disabled={busy}
                                    />

                                    <SecondaryButton
                                        title="Voltar"
                                        onPress={() => setStep("welcome")}
                                        disabled={busy}
                                    />
                                </View>
                            </View>
                        </Card>
                    )}
                </Screen>
            </View>
        </TouchableWithoutFeedback>
    );
}

function Bullet({ text }: { text: string }) {
    // Componente auxiliar para bullets com alinhamento consistente e boa leitura em telas pequenas.
    return (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
            <Text>•</Text>
            <View style={{ flex: 1 }}>
                <Text>{text}</Text>
            </View>
        </View>
    );
}