import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { collection, onSnapshot } from "firebase/firestore";

import { uiCaps } from "../ui/complexity";
import { auth, db } from "../lib/firebase";
import { Card, PrimaryButton, SecondaryButton, Screen, Text } from "../ui/components";
import { usePrefs } from "../ui/preferences";
import { getProfileMain, UserProfile } from "../services/profile";
import type { TaskPriority, TaskStatus } from "../services/tasks";

type TaskLite = {
    // Modelo “lite” para o dashboard: evita carregar/depender do shape completo da task na Home.
    title: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    createdAt?: any; // intencionalmente permissivo por variar entre Timestamp/number.
};

function toMillis(v: any): number {
    // Normaliza Timestamp do Firestore e também aceita number (fallback pragmático).
    if (v && typeof v.toMillis === "function") return v.toMillis();
    if (typeof v === "number") return v;
    return 0;
}

export default function HomeScreen() {
    // Navegação tipada como any por conveniência: reduz atrito no app, mas perde safety de rotas.
    const nav = useNavigation<any>();

    // Preferências direcionam complexidade, detalhes e foco -> alinhado com acessibilidade cognitiva.
    const { prefs } = usePrefs();
    const caps = uiCaps(prefs);

    // Estado local de dados do dashboard (perfil + tarefas recentes + contagens agregadas).
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [recentTasks, setRecentTasks] = useState<TaskLite[]>([]);
    const [counts, setCounts] = useState({ todo: 0, doing: 0, done: 0 });
    const [highCount, setHighCount] = useState(0);
    const [loading, setLoading] = useState(true);

    const name = useMemo(() => {
        // Estratégia de saudação: prioriza displayName e cai para “prefixo do email”.
        const dn = profile?.displayName?.trim();
        if (dn) return dn;

        const email = auth.currentUser?.email ?? "";
        return email ? email.split("@")[0] : "você";
    }, [profile?.displayName]);

    const focusMinutes = useMemo(() => {
        // A Home reflete a rotina do perfil (ponte entre “perfil” e “pomodoro”).
        return profile?.routine?.preferredFocusMinutes ?? 25;
    }, [profile?.routine?.preferredFocusMinutes]);

    // Profile
    useEffect(() => {
        // IIFE assíncrona para manter o effect simples e sem dependências adicionais.
        (async () => {
            try {
                const p = await getProfileMain();
                setProfile(p);
            } catch (e: any) {
                // Logging suficiente para depuração; falha de perfil não bloqueia o dashboard.
                console.log("getProfileMain error", e?.message ?? e);
            }
        })();
    }, []);

    // Tasks dashboard
    useEffect(() => {
        const uid = auth.currentUser?.uid;

        // Guard clause: evita assinar snapshot sem uid (primeiro render / auth delay).
        if (!uid) {
            setLoading(true);
            return;
        }

        setLoading(true);

        // Coleção por usuário: bom isolamento de dados e modelagem simples.
        const ref = collection(db, "users", uid, "tasks");

        const unsub = onSnapshot(
            ref,
            (snap) => {
                // Agregações locais para manter a Home rápida e previsível.
                let todo = 0;
                let doing = 0;
                let done = 0;
                let highPending = 0;

                const all: TaskLite[] = snap.docs.map((d) => d.data() as TaskLite);

                for (const t of all) {
                    // Defaults conservadores mantêm robustez caso docs antigos não tenham campos.
                    const st = (t.status ?? "todo") as TaskStatus;
                    if (st === "todo") todo++;
                    else if (st === "doing") doing++;
                    else if (st === "done") done++;

                    // Métrica “alta prioridade pendente” para card de atenção sem gerar ansiedade excessiva.
                    const pr = (t.priority ?? "medium") as TaskPriority;
                    if (pr === "high" && st !== "done") highPending++;
                }

                // Recência baseada em createdAt (com fallback), evitando depender de query/índice extra.
                const recent = [...all]
                    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
                    .slice(0, 5);

                setCounts({ todo, doing, done });
                setHighCount(highPending);
                setRecentTasks(recent);
                setLoading(false);
            },
            (err) => {
                // Tratamento de erro do snapshot: mantém UI utilizável mesmo sem realtime.
                console.log("Home tasks snapshot error", err);
                setLoading(false);
            }
        );

        // Cleanup do listener (importante em navegação/stack).
        return unsub;
    }, [db]); // db é importado (estável); dependência aqui é mais “documental” do que funcional.

    return (
        <Screen scroll>
            <View style={{ gap: 6 }}>
                {/* Saudação curta e previsível (boa para leitura rápida). */}
                <Text variant="title">Olá, {name}</Text>

                {/* Hints condicionais via caps -> progressive disclosure por complexidade. */}
                {caps.showHints && <Text variant="muted">Seu painel com o essencial.</Text>}
            </View>

            {/* RESUMO */}
            <Card>
                <Text variant="h2">Resumo</Text>

                {/* Mensagem direta: evita overload e mostra status do sistema (“Carregando…”) */}
                <Text variant="muted">
                    {loading
                        ? "Carregando…"
                        : `A fazer: ${counts.todo} • Fazendo: ${counts.doing} • Feito: ${counts.done}`}
                </Text>

                {/* Detalhe extra só quando faz sentido (modo detalhado + não-simple). */}
                {prefs.detailMode === "detailed" &&
                    prefs.complexityLevel !== "simple" &&
                    !loading && (
                        <Text variant="muted">
                            Alta prioridade pendente: {highCount}
                        </Text>
                    )}

                <View style={{ height: 12 }} />
                <View style={{ gap: 10 }}>
                    {/* CTA primário orienta o fluxo principal (tarefas). */}
                    <PrimaryButton title="Abrir tarefas" onPress={() => nav.navigate("Tasks")} />

                    {/* No foco, reduz estímulo: remove ação secundária “Nova tarefa”. */}
                    {!prefs.focusMode && (
                        <SecondaryButton title="Nova tarefa" onPress={() => nav.navigate("Tasks", { openCreate: true })} />
                    )}
                </View>
            </Card>

            {/* POMODORO */}
            {prefs.complexityLevel !== "simple" && (
                <Card>
                    <Text variant="h2">Pomodoro</Text>

                    {/* Exibe parâmetro do perfil (rotina), reforçando personalização sem poluir UI. */}
                    <Text variant="muted">
                        Foco padrão: {focusMinutes} min
                    </Text>

                    <View style={{ height: 12 }} />
                    <PrimaryButton title="Abrir Pomodoro" onPress={() => nav.navigate("Pomodoro")} />
                </Card>
            )}

            {/* RECENTES */}
            {caps.showRecentTasks && (
                <Card>
                    <Text variant="h2">Tarefas recentes</Text>

                    {/* Estados vazios tratados explicitamente (previsibilidade). */}
                    {loading ? (
                        <Text variant="muted">
                            Carregando…
                        </Text>
                    ) : recentTasks.length === 0 ? (
                        <Text variant="muted">
                            Nenhuma tarefa ainda.
                        </Text>
                    ) : (
                        <View style={{ marginTop: 8, gap: 8 }}>
                            {recentTasks.map((t, idx) => (
                                // Key com índice é aceitável aqui porque lista é curta e sem reordenação “interativa”.
                                <Text key={`${t.title}-${idx}`}>
                                    • {t.title}
                                    {/* Exibe prioridade apenas no nível máximo de detalhe -> evita ruído em modos simples. */}
                                    {prefs.detailMode === "detailed" && prefs.complexityLevel === "detailed" && t.priority
                                        ? ` (${t.priority})`
                                        : ""}
                                </Text>
                            ))}
                        </View>
                    )}
                </Card>
            )}

            {caps.showSecondaryCards && prefs.complexityLevel === "detailed" && !loading && highCount > 0 && (
                <Card>
                    <Text variant="h2">Atenção agora</Text>

                    <Text variant="muted">
                        Você tem {highCount} tarefa(s) de alta prioridade.
                    </Text>

                    <View style={{ height: 12 }} />
                    <PrimaryButton title="Ver alta prioridade" onPress={() => nav.navigate("Tasks")} />
                </Card>
            )}
        </Screen>
    );
}