import React, { useMemo, useState, useEffect, useCallback } from "react";
import {
    Alert,
    Modal,
    Pressable,
    StyleSheet,
    View,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { onSnapshot, query, collection } from "firebase/firestore";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import type { AppTabsParamList } from "../navigation/AppTabs";

import { auth, db } from "../lib/firebase";
import { Card, Input, PrimaryButton, Screen, Text, DangerButton } from "../ui/components";
import { tokens } from "../ui/tokens";
import { usePrefs } from "../ui/preferences";
import { uiCaps } from "../ui/complexity";

import {
    createTask,
    removeTask,
    Task,
    TaskPriority,
    TaskStatus,
    updateTask,
    saveChecklist,
    ChecklistItem,
} from "../services/tasks";

const STATUS_LABEL: Record<TaskStatus, string> = {
    // Labels centralizados evitam inconsistência textual e facilitam i18n depois.
    todo: "A fazer",
    doing: "Fazendo",
    done: "Feito",
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
    low: "Baixa",
    medium: "Média",
    high: "Alta",
};

function toMillis(v: any): number {
    // Normalizador pragmático de createdAt (Timestamp/number/string) para ordenação consistente.
    if (v && typeof v.toMillis === "function") return v.toMillis();
    if (typeof v === "number") return v;
    if (typeof v === "string") {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    }
    return 0;
}

export default function TasksScreen() {
    // uid como referência do “escopo do usuário” para leitura/gravação no Firestore.
    const uid = auth.currentUser?.uid;

    // Preferências e caps direcionam densidade da UI (progressive disclosure).
    const { prefs } = usePrefs();
    const caps = uiCaps(prefs);

    // Filtro de status substitui Kanban completo: reduz complexidade visual no mobile.
    const [statusFilter, setStatusFilter] = useState<TaskStatus>("todo");

    // Fonte única de verdade local para render: tasks vem do snapshot do Firestore.
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);

    // Modal de criação/edição evita navegação extra e mantém contexto.
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Task | null>(null);

    // Form (task) em estado local para permitir edição incremental.
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [priority, setPriority] = useState<TaskPriority>("medium");
    const [busy, setBusy] = useState(false);

    // Checklist modal separado do modal de tarefa: reduz overload no fluxo principal.
    const [checklistModal, setChecklistModal] = useState<{ open: boolean; task: Task | null }>({
        open: false,
        task: null,
    });
    const [newChecklistText, setNewChecklistText] = useState("");
    const [checklistBusy, setChecklistBusy] = useState(false);

    // Route param “openCreate” permite deep-link interno (Home -> abrir criação).
    const route = useRoute<RouteProp<AppTabsParamList, "Tasks">>();

    // Navegação em any por simplicidade (trade-off de tipagem vs. agilidade).
    const navigation = useNavigation<any>();

    const openCreate = useCallback(() => {
        // Reset explícito do form evita “herdar” estado de edições anteriores.
        setEditing(null);
        setTitle("");
        setDescription("");
        setPriority("medium");
        setModalOpen(true);
    }, []);

    const openEdit = useCallback((t: Task) => {
        // Preenche o form a partir da task selecionada, mantendo edição previsível.
        setEditing(t);
        setTitle(t.title);
        setDescription(t.description ?? "");
        setPriority((t.priority ?? "medium") as TaskPriority);
        setModalOpen(true);
    }, []);

    // Abre modal de criação vindo da Home
    useEffect(() => {
        // Param “one-shot”: abre e limpa para não reabrir em re-render.
        const shouldOpen = route.params?.openCreate;
        if (!shouldOpen) return;

        openCreate();
        navigation.setParams({ openCreate: undefined });
        // eslint-disable-next-line react-hooks/exhaustive-deps
        // Dependência omitida intencionalmente para comportamento “evento único”.
    }, [route.params?.openCreate]);

    // Snapshot (sem orderBy, e ordena no client por createdAt desc)
    useEffect(() => {
        // Guard clause: sem uid, não assina snapshot.
        if (!uid) return;

        // Query simples (sem índices extras): suficiente para MVP e baixo risco de configuração.
        const q = query(collection(db, "users", uid, "tasks"));

        const unsub = onSnapshot(
            q,
            (snap) => {
                // Normalização do documento Firestore -> Task do app.
                const next: Task[] = snap.docs.map((d) => {
                    const data = d.data() as Omit<Task, "id">;

                    return {
                        id: d.id,
                        title: data.title ?? "",
                        description: data.description ?? "",
                        status: (data.status ?? "todo") as TaskStatus,
                        priority: (data.priority ?? "medium") as TaskPriority,
                        createdAt: (data as any).createdAt,
                        updatedAt: (data as any).updatedAt,
                        // Checklist tratado defensivamente para manter estabilidade caso o campo não exista.
                        checklist: Array.isArray((data as any).checklist)
                            ? ((data as any).checklist as ChecklistItem[])
                            : [],
                    };
                });

                setTasks(next);
                setLoading(false);
            },
            (err) => {
                // Feedback curto e direto: mantém previsibilidade em falhas de rede/perm.
                console.log("onSnapshot error", err);
                setLoading(false);
                Alert.alert("Erro", "Não foi possível carregar as tarefas.");
            }
        );

        // Cleanup evita listeners “pendurados” ao trocar de tela.
        return unsub;
    }, [uid]);

    // Ordenação simples: createdAt desc, fallback por title
    const tasksSorted = useMemo(() => {
        // Ordena no client por simplicidade e por não depender de índices/queries mais complexas.
        const copy = [...tasks];
        copy.sort((a, b) => {
            const am = toMillis((a as any).createdAt);
            const bm = toMillis((b as any).createdAt);
            if (am !== bm) return bm - am;
            return (a.title ?? "").localeCompare(b.title ?? "");
        });
        return copy;
    }, [tasks]);

    // Filtro por status implementa “kanban simplificado” com baixa carga cognitiva.
    const filtered = useMemo(() => tasksSorted.filter((t) => t.status === statusFilter), [tasksSorted, statusFilter]);

    async function submit() {
        try {
            // Confere autenticação antes de gravar: evita erro silencioso.
            if (!uid) {
                Alert.alert("Erro", "Usuário não autenticado.");
                return;
            }

            // Validação minimalista: título curto é suficiente para o fluxo de tarefas.
            const trimmed = title.trim();
            if (!trimmed) {
                Alert.alert("Título obrigatório", "Dê um nome curto para a tarefa.");
                return;
            }

            setBusy(true);

            // Mesmo formulário atende criação e edição (reduz duplicação de UI).
            if (editing) {
                await updateTask(editing.id, { title: trimmed, description, priority });
            } else {
                await createTask({
                    title: trimmed,
                    description,
                    priority,
                    status: "todo",
                });
            }

            // Fechar modal após sucesso mantém fluxo “terminou -> volta pra lista”.
            setModalOpen(false);
        } catch (e: any) {
            Alert.alert("Ops", e?.message ?? "Não foi possível salvar.");
        } finally {
            setBusy(false);
        }
    }

    function confirmDelete(t: Task) {
        // Confirmação explícita para ação destrutiva: reduz erros acidentais.
        Alert.alert("Excluir tarefa", `Tem certeza que deseja excluir "${t.title}"?`, [
            { text: "Cancelar", style: "cancel" },
            {
                text: "Excluir",
                style: "destructive",
                onPress: async () => {
                    try {
                        await removeTask(t.id);
                    } catch (e: any) {
                        Alert.alert("Erro", e?.message ?? "Não foi possível excluir.");
                    }
                },
            },
        ]);
    }

    async function moveStatus(t: Task, next: TaskStatus) {
        // Mudança de status como operação atômica: aproxima o “arrastar e soltar” no mobile.
        try {
            await updateTask(t.id, { status: next });
        } catch (e: any) {
            Alert.alert("Erro", e?.message ?? "Não foi possível mover.");
        }
    }

    async function quickDone(t: Task) {
        // Atalho de conclusão reduz passos e apoia “finalizar rápido”.
        await moveStatus(t, "done");
    }

    function openAddChecklist(t: Task) {
        // Checklist como suporte cognitivo: quebra tarefa em etapas menores.
        setChecklistModal({ open: true, task: t });
        setNewChecklistText("");
    }

    async function toggleChecklistItem(task: Task, itemId: string) {
        // Toggle local + persistência: mantém modelo simples (lista de itens no doc).
        const checklist = (task.checklist ?? []) as ChecklistItem[];
        const next = checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));

        try {
            await saveChecklist(task.id, next);
        } catch (e: any) {
            Alert.alert("Erro", e?.message ?? "Não foi possível atualizar o checklist.");
        }
    }

    async function removeChecklistItem(task: Task, itemId: string) {
        // Remove item por filtro: operação direta e previsível.
        const checklist = (task.checklist ?? []) as ChecklistItem[];
        const next = checklist.filter((c) => c.id !== itemId);

        try {
            await saveChecklist(task.id, next);
        } catch (e: any) {
            Alert.alert("Erro", e?.message ?? "Não foi possível remover o item.");
        }
    }

    return (
        <Screen
            scroll
            scrollProps={{
                // Permite interações no modal/lista sem “brigar” com o teclado.
                keyboardShouldPersistTaps: "handled",
            }}
        >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text variant="title">Tarefas</Text>

                {/* CTA curto e direto: reduz ambiguidade (“Nova” = criar tarefa). */}
                <PrimaryButton title="Nova" onPress={openCreate} fullWidth={false} />
            </View>

            <Card>
                <Text variant="h2">Status</Text>

                {/* Segment control substitui colunas: simples, previsível e “kanban friendly” no mobile. */}
                <View style={styles.segment}>
                    <SegmentButton label="A fazer" active={statusFilter === "todo"} onPress={() => setStatusFilter("todo")} />
                    <SegmentButton label="Fazendo" active={statusFilter === "doing"} onPress={() => setStatusFilter("doing")} />
                    <SegmentButton label="Feito" active={statusFilter === "done"} onPress={() => setStatusFilter("done")} />
                </View>

                {/* Copy de contagem reforça orientação (“quantas aqui”). */}
                <Text variant="muted">
                    {loading ? "Carregando…" : `${filtered.length} tarefa(s) em “${STATUS_LABEL[statusFilter]}”.`}
                </Text>
            </Card>

            <View style={{ gap: 12, paddingBottom: 40 }}>
                {loading ? (
                    <Card>
                        <Text variant="muted">Carregando…</Text>
                    </Card>
                ) : filtered.length === 0 ? (
                    // Empty state explícito: reduz fricção e sugere próxima ação.
                    <Card>
                        <Text variant="h2">Nada aqui</Text>
                        <Text variant="muted">Crie uma tarefa ou troque o status acima.</Text>
                        <View style={{ height: 12 }} />
                        <PrimaryButton title="Criar tarefa" onPress={openCreate} />
                    </Card>
                ) : (
                    // Lista de cards: cada card concentra ações essenciais e esconde extras por caps.
                    filtered.map((t) => (
                        <TaskCard
                            key={t.id}
                            task={t}
                            onEdit={() => openEdit(t)}
                            onDelete={() => confirmDelete(t)}
                            onDone={() => quickDone(t)}
                            onMove={(next) => moveStatus(t, next)}
                            onAddChecklist={() => openAddChecklist(t)}
                            onToggleChecklist={(itemId) => toggleChecklistItem(t, itemId)}
                            onRemoveChecklist={(itemId) => removeChecklistItem(t, itemId)}
                            caps={caps}
                        />
                    ))
                )}
            </View>

            {/* Modal: Criar/Editar tarefa */}
            <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    {/* KeyboardAvoidingView melhora UX de input (especialmente iOS). */}
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={styles.modalSheet}>
                            <Text variant="h2">{editing ? "Editar tarefa" : "Nova tarefa"}</Text>

                            <View style={{ height: 12 }} />

                            {/* Inputs minimalistas: título obrigatório e descrição opcional. */}
                            <Input value={title} onChangeText={setTitle} placeholder="Título" autoFocus />
                            <View style={{ height: 10 }} />
                            <Input value={description} onChangeText={setDescription} placeholder="Descrição (opcional)" />

                            {/* Prioridade só quando faz sentido (caps): reduz ruído em modo simples. */}
                            {caps.showPriorityBadge && (
                                <>
                                    <View style={{ height: 12 }} />
                                    <Text variant="muted">Prioridade</Text>
                                    <View style={styles.segment}>
                                        <SegmentButton label="Baixa" active={priority === "low"} onPress={() => setPriority("low")} />
                                        <SegmentButton label="Média" active={priority === "medium"} onPress={() => setPriority("medium")} />
                                        <SegmentButton label="Alta" active={priority === "high"} onPress={() => setPriority("high")} />
                                    </View>
                                </>
                            )}

                            <View style={{ height: 14 }} />
                            <PrimaryButton title={busy ? "Salvando..." : "Salvar"} onPress={submit} disabled={busy} />

                            <View style={{ height: 10 }} />
                            <DangerButton title="Cancelar" onPress={() => setModalOpen(false)} />
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* Modal: Adicionar checklist item */}
            <Modal
                visible={checklistModal.open}
                animationType="slide"
                transparent
                onRequestClose={() => setChecklistModal({ open: false, task: null })}
            >
                <View style={styles.modalBackdrop}>
                    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                        <View style={styles.modalSheet}>
                            <Text variant="h2">Novo item</Text>
                            <View style={{ height: 12 }} />

                            {/* Input dedicado ao item: reduz complexidade do checklist. */}
                            <Input
                                value={newChecklistText}
                                onChangeText={setNewChecklistText}
                                placeholder="Ex: Separar materiais"
                                autoFocus
                            />

                            <View style={{ height: 14 }} />
                            <PrimaryButton
                                title={checklistBusy ? "Adicionando..." : "Adicionar"}
                                disabled={checklistBusy}
                                onPress={async () => {
                                    const task = checklistModal.task;
                                    const text = newChecklistText.trim();
                                    if (!task || !text) return;

                                    const checklist = (task.checklist ?? []) as ChecklistItem[];

                                    // ID local simples (suficiente para MVP e sincronização por lista).
                                    const item: ChecklistItem = {
                                        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                                        text,
                                        done: false,
                                    };

                                    try {
                                        setChecklistBusy(true);
                                        await saveChecklist(task.id, [...checklist, item]);
                                        setChecklistModal({ open: false, task: null });
                                    } catch (e: any) {
                                        Alert.alert("Erro", e?.message ?? "Não foi possível adicionar.");
                                    } finally {
                                        setChecklistBusy(false);
                                    }
                                }}
                            />

                            <View style={{ height: 10 }} />
                            <Pressable onPress={() => setChecklistModal({ open: false, task: null })} accessibilityRole="button">
                                <Text variant="muted">Cancelar</Text>
                            </Pressable>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </Screen>
    );
}

function SegmentButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    // Segmento acessível: selected comunica estado para leitores de tela.
    return (
        <Pressable
            onPress={onPress}
            style={[
                styles.segBtn,
                active && { backgroundColor: tokens.color.brandPrimaryLight, borderColor: tokens.color.brandPrimary },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
        >
            <Text>{label}</Text>
        </Pressable>
    );
}

function TaskCard({
    task,
    onEdit,
    onDelete,
    onDone,
    onMove,
    onAddChecklist,
    onToggleChecklist,
    onRemoveChecklist,
    caps,
}: {
    task: Task;
    onEdit: () => void;
    onDelete: () => void;
    onDone: () => void;
    onMove: (next: TaskStatus) => void;
    onAddChecklist: () => void;
    onToggleChecklist: (itemId: string) => void;
    onRemoveChecklist: (itemId: string) => void;
    caps: ReturnType<typeof uiCaps>;
}) {
    // Checklist como ferramenta de decomposição cognitiva (etapas menores).
    const checklist: ChecklistItem[] = (task.checklist ?? []) as ChecklistItem[];
    const doneCount = checklist.filter((c) => c.done).length;
    const totalCount = checklist.length;

    // Fallback de prioridade garante badge consistente mesmo com docs antigos.
    const safePriority = (task.priority ?? "medium") as TaskPriority;

    const badgeBg =
        safePriority === "high"
            ? tokens.color.errorBg
            : safePriority === "medium"
                ? tokens.color.warningBg
                : tokens.color.successBg;

    const showChecklistItems = caps.showChecklistItems;
    const showChecklistProgress = caps.showChecklistProgress;

    return (
        <Card>
            <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text variant="h2">{task.title}</Text>
                </View>

                {caps.showPriorityBadge && (
                    // Badge de prioridade é mostrado apenas quando o nível de complexidade permite.
                    <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                        <Text>{PRIORITY_LABEL[safePriority]}</Text>
                    </View>
                )}

                {caps.showDescription && !!task.description && (
                    // Descrição opcional evita poluição visual quando vazia.
                    <View>
                        <Text variant="muted">{task.description}</Text>
                    </View>
                )}

                {showChecklistProgress && totalCount > 0 && (
                    <View style={{ marginTop: 6 }}>
                        <Text variant="muted">
                            Checklist: {doneCount}/{totalCount}
                        </Text>

                        {showChecklistItems && (
                            <View style={{ gap: 8, marginTop: 8 }}>
                                {checklist.map((c) => (
                                    // Itens com ações diretas (toggle/remover) para reduzir passos.
                                    <View key={c.id} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                                        <Pressable onPress={() => onToggleChecklist(c.id)} accessibilityRole="button">
                                            <Text>{c.done ? "✅" : "⬜️"}</Text>
                                        </Pressable>

                                        <View style={{ flex: 1 }}>
                                            <Text>{c.text}</Text>
                                        </View>

                                        <Pressable onPress={() => onRemoveChecklist(c.id)} accessibilityRole="button">
                                            <Text>✖</Text>
                                        </Pressable>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                )}

                {showChecklistItems && (
                    <View style={{ marginTop: 6 }}>
                        <Pressable onPress={onAddChecklist} accessibilityRole="button">
                            <Text>+ Adicionar item</Text>
                        </Pressable>
                    </View>
                )}

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 }}>
                    {/* Ações essenciais sempre visíveis; extras condicionadas por caps. */}
                    <Pressable onPress={onEdit} accessibilityRole="button">
                        <Text>Editar</Text>
                    </Pressable>

                    {task.status !== "done" && (
                        <Pressable onPress={onDone} accessibilityRole="button">
                            <Text>Concluir</Text>
                        </Pressable>
                    )}

                    {caps.showExtraActions && (
                        <>
                            <Pressable onPress={onDelete} accessibilityRole="button">
                                <Text>Excluir</Text>
                            </Pressable>

                            {/* “Mover” implementa transição de status sem drag-and-drop, mas com previsibilidade. */}
                            {task.status !== "todo" && (
                                <Pressable onPress={() => onMove("todo")} accessibilityRole="button">
                                    <Text>A fazer</Text>
                                </Pressable>
                            )}
                            {task.status !== "doing" && (
                                <Pressable onPress={() => onMove("doing")} accessibilityRole="button">
                                    <Text>Fazendo</Text>
                                </Pressable>
                            )}
                            {task.status !== "done" && (
                                <Pressable onPress={() => onMove("done")} accessibilityRole="button">
                                    <Text>Feito</Text>
                                </Pressable>
                            )}
                        </>
                    )}
                </View>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    segment: {
        // Segmento com botões iguais reduz indecisão e facilita “scan” visual.
        flexDirection: "row",
        gap: 8,
        marginTop: 10,
    },
    segBtn: {
        flex: 1,
        borderWidth: 1,
        borderColor: tokens.color.border,
        borderRadius: 999,
        paddingVertical: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
    },
    badge: {
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 999,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.25)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        backgroundColor: tokens.color.bgMain,
        padding: 16,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 1,
        borderColor: tokens.color.border,
    },
});