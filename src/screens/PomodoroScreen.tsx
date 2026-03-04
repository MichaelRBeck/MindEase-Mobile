import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Card, PrimaryButton, Screen, Text } from "../ui/components";
import { tokens } from "../ui/tokens";
import { getProfileMain } from "../services/profile";
import { formatMMSS, usePomodoro } from "../hooks/usePomodoro";
import { usePrefs } from "../ui/preferences";
import { uiCaps } from "../ui/complexity";

type Phase = "focus" | "shortBreak" | "longBreak";

// Mapeamento explícito de labels: melhora consistência e evita strings duplicadas na UI.
const PHASE_LABEL: Record<Phase, string> = {
    focus: "Foco",
    shortBreak: "Pausa curta",
    longBreak: "Pausa longa",
};

export default function PomodoroScreen() {
    // Preferências controlam densidade de informação e redução de estímulos.
    const { prefs } = usePrefs();
    const [loading, setLoading] = useState(true);

    // Caps centraliza a lógica de “o que aparece em cada nível de complexidade”.
    const caps = uiCaps(prefs);

    // Hook de Pomodoro inicializa com defaults seguros e depois recebe overrides do perfil.
    const pomodoro = usePomodoro({
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakEvery: 4,
    });

    useEffect(() => {
        // Carrega perfil e aplica preferências de rotina no timer.
        // IIFE mantém o effect simples sem criar função externa.
        (async () => {
            try {
                const profile = await getProfileMain();

                const fm = profile?.routine?.preferredFocusMinutes;
                const sb = profile?.routine?.preferredShortBreakMinutes;
                const lb = profile?.routine?.preferredLongBreakMinutes;

                // Aplica apenas valores válidos: evita “quebrar” o timer com configs incompletas.
                pomodoro.updateConfig({
                    focusMinutes: typeof fm === "number" && fm > 0 ? fm : pomodoro.config.focusMinutes,
                    shortBreakMinutes: typeof sb === "number" && sb > 0 ? sb : pomodoro.config.shortBreakMinutes,
                    longBreakMinutes: typeof lb === "number" && lb > 0 ? lb : pomodoro.config.longBreakMinutes,
                });
            } catch (e: any) {
                // Falha de perfil não impede uso do Pomodoro (fallback para defaults).
                console.log("profile load", e?.message ?? e);
            } finally {
                // Loading aqui representa “preferências carregadas”, não “tela carregando”.
                setLoading(false);
            }
        })();
    }, []);

    const phaseColor = useMemo(() => {
        // Cor como feedback de estado (sem depender de animações).
        if (pomodoro.phase === "focus") return tokens.color.brandPrimaryLight;
        if (pomodoro.phase === "shortBreak") return tokens.color.successBg;
        return tokens.color.warningBg;
    }, [pomodoro.phase]);

    // Detalhes aparecem só quando o usuário pediu mais informação e não está em foco.
    const showDetails = prefs.detailMode === "detailed" && !prefs.focusMode;

    function setPhase(p: Phase) {
        // Encapsula setPhase para manter chamada semântica na UI.
        pomodoro.setPhase(p);
    }

    function safeUpdateMinutes(kind: "focus" | "short" | "long", delta: number) {
        // Ajuste rápido com limites mínimos: evita valores inviáveis (ex: pausa 0).
        const c = pomodoro.config;
        const next =
            kind === "focus"
                ? Math.max(5, c.focusMinutes + delta)
                : kind === "short"
                    ? Math.max(1, c.shortBreakMinutes + delta)
                    : Math.max(5, c.longBreakMinutes + delta);

        // Patch seletivo mantém os outros campos intactos (evita “efeito colateral”).
        pomodoro.updateConfig({
            focusMinutes: kind === "focus" ? next : c.focusMinutes,
            shortBreakMinutes: kind === "short" ? next : c.shortBreakMinutes,
            longBreakMinutes: kind === "long" ? next : c.longBreakMinutes,
        });
    }

    return (
        <Screen scroll>
            <View style={{ gap: 6 }}>
                <Text variant="title">Pomodoro</Text>

                {/* Microcopy curto e “gentil”: orienta sem pressionar. */}
                {caps.showHints && <Text variant="muted">Um passo por vez, sem pressa.</Text>}
            </View>

            <Card>
                {/* “Pill” da fase: feedback visual claro com baixa carga cognitiva. */}
                <View style={[styles.phasePill, { backgroundColor: phaseColor }]}>
                    <Text>{PHASE_LABEL[pomodoro.phase]}</Text>
                </View>

                <View style={{ height: 10 }} />

                {/* Formato MM:SS é padrão e facilita leitura rápida. */}
                <Text variant="title">{formatMMSS(pomodoro.secondsLeft)}</Text>

                {/* Copy muda conforme carregamento de preferências (evita ambiguidade). */}
                <Text variant="muted">
                    {loading ? "Carregando preferências…" : "Toque em iniciar quando estiver pronto."}
                </Text>

                <View style={{ height: 14 }} />

                {/* CTA único e direto: alterna iniciar/pausar para reduzir decisões. */}
                {!pomodoro.isRunning ? (
                    <PrimaryButton title="Iniciar" onPress={pomodoro.start} />
                ) : (
                    <PrimaryButton title="Pausar" onPress={pomodoro.pause} />
                )}

                <View style={{ height: 10 }} />

                <View style={styles.row}>
                    {/* Ações secundárias pequenas: “reset” e “skip” ficam visíveis, mas sem dominar a tela. */}
                    <SmallAction label="Reset" onPress={pomodoro.reset} />
                    <SmallAction label="Pular fase" onPress={pomodoro.skip} />
                </View>

                {showDetails && (
                    <>
                        <View style={{ height: 14 }} />
                        {/* Métrica adicional só em modo detalhado -> evita ruído em uso comum. */}
                        <Text variant="muted">Sessões de foco concluídas: {pomodoro.completedFocusSessions}</Text>
                    </>
                )}
            </Card>

            {/* SIMPLE: esconde fases */}
            {caps.showPomodoroPhases && (
                <Card>
                    <Text variant="h2">Fases</Text>
                    <Text variant="muted">Você pode escolher uma fase manualmente.</Text>

                    <View style={{ height: 10 }} />
                    <View style={styles.row}>
                        <SmallAction label="Foco" onPress={() => setPhase("focus")} />
                        <SmallAction label="Pausa curta" onPress={() => setPhase("shortBreak")} />
                        <SmallAction label="Pausa longa" onPress={() => setPhase("longBreak")} />
                    </View>
                </Card>
            )}

            {/* SIMPLE: esconde ajustes */}
            {caps.showPomodoroAdjustments && (
                <Card>
                    <Text variant="h2">Ajustes rápidos</Text>
                    <Text variant="muted">Só o necessário.</Text>

                    <View style={{ height: 10 }} />

                    {/* Ajustes incrementais padronizados: melhora previsibilidade e reduz erro do usuário. */}
                    <AdjustRow
                        label="Foco"
                        value={`${pomodoro.config.focusMinutes} min`}
                        onMinus={() => safeUpdateMinutes("focus", -5)}
                        onPlus={() => safeUpdateMinutes("focus", +5)}
                    />
                    <AdjustRow
                        label="Pausa curta"
                        value={`${pomodoro.config.shortBreakMinutes} min`}
                        onMinus={() => safeUpdateMinutes("short", -1)}
                        onPlus={() => safeUpdateMinutes("short", +1)}
                    />
                    <AdjustRow
                        label="Pausa longa"
                        value={`${pomodoro.config.longBreakMinutes} min`}
                        onMinus={() => safeUpdateMinutes("long", -5)}
                        onPlus={() => safeUpdateMinutes("long", +5)}
                    />
                </Card>
            )}
        </Screen>
    );
}

function SmallAction({ label, onPress }: { label: string; onPress: () => void }) {
    // Botão secundário minimalista: ações rápidas sem competir com CTA primário.
    return (
        <Pressable onPress={onPress} style={styles.smallAction} accessibilityRole="button">
            <Text>{label}</Text>
        </Pressable>
    );
}

function AdjustRow({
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
    // Linha de ajuste: label + valor + controles, com layout consistente.
    return (
        <View style={styles.adjustRow}>
            <View style={{ flex: 1 }}>
                <Text>{label}</Text>
                <Text variant="muted">{value}</Text>
            </View>
            <View style={styles.row}>
                <SmallAction label="−" onPress={onMinus} />
                <SmallAction label="+" onPress={onPlus} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    phasePill: {
        alignSelf: "flex-start",
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 999,
    },
    row: {
        flexDirection: "row",
        gap: 10,
        flexWrap: "wrap",
    },
    smallAction: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: tokens.color.border,
        borderRadius: 999,
        paddingVertical: 10,
        paddingHorizontal: 14,
    },
    adjustRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 8,
    },
});