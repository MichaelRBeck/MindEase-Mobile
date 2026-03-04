import React, { useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, View } from "react-native";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { Screen, Text, Card, Input, PrimaryButton, DangerButton, SecondaryButton } from "../ui/components";
import { tokens } from "../ui/tokens";
import { usePrefs } from "../ui/preferences";
import { getProfileMain, saveProfileMerge, UserProfile } from "../services/profile";

export default function ProfileScreen() {
    const { prefs, patchPrefs, hydrated } = usePrefs();

    // Dados do perfil (Firebase/Firestore) separados das prefs locais -> evita acoplamento indevido.
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [profileLoading, setProfileLoading] = useState(true);

    // Modal de edição mantém o fluxo na mesma tela (menos navegação, mais previsível).
    const [editOpen, setEditOpen] = useState(false);
    const [busy, setBusy] = useState(false);

    // Form em estado local (strings) por compatibilidade com inputs e validação progressiva.
    const [displayName, setDisplayName] = useState("");
    const [focusMin, setFocusMin] = useState("25");
    const [shortBreakMin, setShortBreakMin] = useState("5");
    const [longBreakMin, setLongBreakMin] = useState("15");

    useEffect(() => {
        // Carrega perfil uma vez e inicializa o formulário com valores persistidos.
        (async () => {
            try {
                const p = await getProfileMain();
                setProfile(p);

                // Defaults coerentes com Pomodoro “gentil” e valores esperados do app.
                const dn = p?.displayName ?? "";
                const fm = p?.routine?.preferredFocusMinutes ?? 25;
                const sb = p?.routine?.preferredShortBreakMinutes ?? 5;
                const lb = p?.routine?.preferredLongBreakMinutes ?? 15;

                setDisplayName(dn);
                setFocusMin(String(fm));
                setShortBreakMin(String(sb));
                setLongBreakMin(String(lb));
            } catch (e: any) {
                // Falha do perfil não impede uso das prefs locais (tela continua funcional).
                console.log("getProfileMain error", e?.message ?? e);
            } finally {
                setProfileLoading(false);
            }
        })();
    }, []);

    async function saveProfile() {
        try {
            // Normaliza displayName e converte campos numéricos antes de persistir.
            const dn = displayName.trim();

            const fm = Number(focusMin);
            const sb = Number(shortBreakMin);
            const lb = Number(longBreakMin);

            // Validações com limites claros: evita configurações inválidas e reduz tentativa/erro do usuário.
            if (!Number.isFinite(fm) || fm < 5 || fm > 180) {
                Alert.alert("Valor inválido", "Foco deve ficar entre 5 e 180 minutos.");
                return;
            }
            if (!Number.isFinite(sb) || sb < 1 || sb > 60) {
                Alert.alert("Valor inválido", "Pausa curta deve ficar entre 1 e 60 minutos.");
                return;
            }
            if (!Number.isFinite(lb) || lb < 5 || lb > 120) {
                Alert.alert("Valor inválido", "Pausa longa deve ficar entre 5 e 120 minutos.");
                return;
            }

            setBusy(true);

            // Patch parcial: atualiza apenas os campos editáveis sem sobrescrever o resto do perfil.
            const patch: Partial<UserProfile> = {
                displayName: dn,
                routine: {
                    preferredFocusMinutes: fm,
                    preferredShortBreakMinutes: sb,
                    preferredLongBreakMinutes: lb,
                },
            };

            // Merge evita substituir documento inteiro (mais seguro para evolução do schema).
            await saveProfileMerge(patch);

            // Atualização local otimista mantém a UI consistente após salvar.
            setProfile((prev) => ({ ...(prev ?? {}), ...patch }));

            setEditOpen(false);
        } catch (e: any) {
            // Mensagem direta e curta reduz frustração e mantém previsibilidade.
            Alert.alert("Erro", e?.message ?? "Não foi possível salvar o perfil.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <Screen scroll>
            <Text variant="title">Perfil</Text>

            <Card>
                <Text variant="h2">Conta</Text>

                {/* Mostra identidade atual sem expor informações além do necessário. */}
                <Text>{auth.currentUser?.email}</Text>
            </Card>

            <Card>
                <Text variant="h2">Seu perfil</Text>

                {/* Estado de loading explícito -> feedback honesto do sistema. */}
                <Text variant="muted">
                    {profileLoading ? "Carregando…" : "Preferências de rotina para o Pomodoro."}
                </Text>

                <View style={{ height: 12 }} />

                {/* DisplayName opcional: UI lida bem com ausência (“—”). */}
                <Text>Nome: {profile?.displayName?.trim() ? profile?.displayName : "—"}</Text>

                {/* Resumo de rotina em uma linha -> alta densidade informativa, mas controlada. */}
                <Text variant="muted">
                    Foco: {profile?.routine?.preferredFocusMinutes ?? 25} min • Pausa curta:{" "}
                    {profile?.routine?.preferredShortBreakMinutes ?? 5} min • Pausa longa:{" "}
                    {profile?.routine?.preferredLongBreakMinutes ?? 15} min
                </Text>

                <View style={{ height: 12 }} />

                {/* Ação clara e única para editar rotina (evita múltiplas entradas de edição). */}
                <SecondaryButton title="Editar rotina" onPress={() => setEditOpen(true)} />
            </Card>

            <Card>
                <Text variant="h2">Preferências cognitivas</Text>

                {/* hydrated comunica persistência: bom para confiança do usuário. */}
                <Text variant="muted">{hydrated ? "Salvas automaticamente." : "Carregando preferências…"}</Text>

                <View style={{ height: 12 }} />

                {/* Linhas clicáveis reduzem complexidade visual vs. switches e sliders em excesso. */}
                <Row label="Modo foco" value={prefs.focusMode ? "Ativo" : "Desativado"} onPress={() => patchPrefs({ focusMode: !prefs.focusMode })} />
                <Row
                    label="Detalhamento"
                    value={prefs.detailMode === "summary" ? "Resumo" : "Detalhado"}
                    onPress={() => patchPrefs({ detailMode: prefs.detailMode === "summary" ? "detailed" : "summary" })}
                />
                <Row
                    label="Contraste"
                    value={prefs.contrastLevel === "normal" ? "Normal" : "Alto"}
                    onPress={() => patchPrefs({ contrastLevel: prefs.contrastLevel === "normal" ? "high" : "normal" })}
                />
                <Row
                    label="Animações"
                    value={prefs.animationsEnabled ? "Ativas" : "Desligadas"}
                    onPress={() => patchPrefs({ animationsEnabled: !prefs.animationsEnabled })}
                />

                <View style={{ gap: 8 }}>
                    <Text>Complexidade</Text>

                    {/* Pills como controle discreto (boa previsibilidade e baixo ruído). */}
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {(["simple", "medium", "detailed"] as const).map((level) => {
                            const active = prefs.complexityLevel === level;
                            const label =
                                level === "simple"
                                    ? "Simples"
                                    : level === "medium"
                                        ? "Média"
                                        : "Detalhada";

                            return (
                                <Pressable
                                    key={level}
                                    onPress={() => patchPrefs({ complexityLevel: level })}
                                    style={[
                                        styles.pill,
                                        // Realce só no ativo mantém feedback visual sem exagero.
                                        active && { borderColor: tokens.color.brandPrimary },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                >
                                    <Text>{label}</Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    {/* Explicação contextual curta ajuda o usuário a decidir sem “adivinhar”. */}
                    <Text variant="muted">
                        {prefs.complexityLevel === "simple"
                            ? "Mostra apenas o essencial."
                            : prefs.complexityLevel === "medium"
                                ? "Equilíbrio entre simplicidade e detalhes."
                                : "Mostra todas as informações disponíveis."}
                    </Text>
                </View>

                {/* Em foco, esconde ajustes finos (reduz estímulo e decisão extra). */}
                {!prefs.focusMode && (
                    <>
                        <View style={{ height: 12 }} />

                        {/* Ajustes incrementais (±) são mais previsíveis do que sliders. */}
                        <Adjust
                            label="Fonte"
                            value={prefs.fontSizeMultiplier.toFixed(1)}
                            onMinus={() => patchPrefs({ fontSizeMultiplier: +(prefs.fontSizeMultiplier - 0.1).toFixed(1) })}
                            onPlus={() => patchPrefs({ fontSizeMultiplier: +(prefs.fontSizeMultiplier + 0.1).toFixed(1) })}
                        />
                        <Adjust
                            label="Espaçamento"
                            value={prefs.spacingMultiplier.toFixed(1)}
                            onMinus={() => patchPrefs({ spacingMultiplier: +(prefs.spacingMultiplier - 0.1).toFixed(1) })}
                            onPlus={() => patchPrefs({ spacingMultiplier: +(prefs.spacingMultiplier + 0.1).toFixed(1) })}
                        />
                        <Adjust
                            label="Linha"
                            value={prefs.lineSpacing.toFixed(1)}
                            onMinus={() => patchPrefs({ lineSpacing: +(prefs.lineSpacing - 0.1).toFixed(1) })}
                            onPlus={() => patchPrefs({ lineSpacing: +(prefs.lineSpacing + 0.1).toFixed(1) })}
                        />
                    </>
                )}
            </Card>

            {/* Sair como ação de risco: componente “Danger” torna a intenção explícita. */}
            <DangerButton title="Sair" onPress={() => signOut(auth)} />

            {/* Modal editar rotina */}
            <Modal visible={editOpen} animationType="slide" transparent onRequestClose={() => setEditOpen(false)}>
                {/* Backdrop reduz distração e foca na tarefa atual (edição). */}
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalSheet}>
                        <Text variant="h2">Editar rotina</Text>
                        <View style={{ height: 12 }} />

                        {/* Form minimalista: poucos campos, labels diretas. */}
                        <Text variant="muted">Nome (opcional)</Text>
                        <Input value={displayName} onChangeText={setDisplayName} placeholder="Ex: Ana" />

                        <View style={{ height: 12 }} />

                        <Text variant="muted">Minutos</Text>
                        <Input value={focusMin} onChangeText={setFocusMin} placeholder="Foco (ex: 25)" />
                        <View style={{ height: 10 }} />
                        <Input value={shortBreakMin} onChangeText={setShortBreakMin} placeholder="Pausa curta (ex: 5)" />
                        <View style={{ height: 10 }} />
                        <Input value={longBreakMin} onChangeText={setLongBreakMin} placeholder="Pausa longa (ex: 15)" />

                        <View style={{ height: 14 }} />
                        <PrimaryButton title={busy ? "Salvando..." : "Salvar"} onPress={saveProfile} disabled={busy} />

                        <View style={{ height: 10 }} />

                        {/* Cancelar como “danger” reforça saída do modo edição (decisão explícita). */}
                        <DangerButton title="Cancelar" onPress={() => setEditOpen(false)} />
                    </View>
                </View>
            </Modal>
        </Screen>
    );
}

function Row({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
    // Linha clicável com affordance “Trocar”: reduz necessidade de switches e mantém UI uniforme.
    return (
        <Pressable onPress={onPress} style={styles.row} accessibilityRole="button">
            <View style={{ flex: 1 }}>
                <Text>{label}</Text>
                <Text variant="muted">{value}</Text>
            </View>
            <View style={styles.pill}>
                <Text>Trocar</Text>
            </View>
        </Pressable>
    );
}

function Adjust({
    label,
    value,
    onMinus,
    onPlus,
}: {
    label: string;
    value: string;
    onMinus: () => void;
    onPlus: () => void;
}) {
    // Controles incrementais favorecem previsibilidade (evita “pular” valores como em sliders).
    return (
        <View style={styles.adjust}>
            <View style={{ flex: 1 }}>
                <Text>{label}</Text>
                <Text variant="muted">{value}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable onPress={onMinus} style={styles.smallBtn} accessibilityRole="button">
                    <Text>−</Text>
                </Pressable>
                <Pressable onPress={onPlus} style={styles.smallBtn} accessibilityRole="button">
                    <Text>+</Text>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        gap: 12,
        paddingVertical: 10,
        alignItems: "center",
    },
    pill: {
        borderWidth: 1,
        borderColor: tokens.color.border,
        borderRadius: 999,
        paddingVertical: 10,
        paddingHorizontal: 14,
        backgroundColor: "#FFFFFF",
    },
    adjust: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 8,
    },
    smallBtn: {
        borderWidth: 1,
        borderColor: tokens.color.border,
        borderRadius: 999,
        paddingVertical: 10,
        paddingHorizontal: 14,
        backgroundColor: "#FFFFFF",
    },
    modalBackdrop: {
        // Transparência suficiente para foco sem “sumir” o contexto completamente.
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.25)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        // Bottom-sheet com cantos arredondados: padrão mobile familiar e previsível.
        backgroundColor: tokens.color.bgMain,
        padding: 16,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 1,
        borderColor: tokens.color.border,
    },
});