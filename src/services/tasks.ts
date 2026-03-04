import { auth, db } from "../lib/firebase";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    serverTimestamp,
    updateDoc,
} from "firebase/firestore";

export type TaskStatus = "todo" | "doing" | "done";
export type TaskPriority = "low" | "medium" | "high";

export type Task = {
    id: string;

    title: string;
    description?: string;
    status: TaskStatus;

    // Campo opcional permite tasks antigas sem prioridade.
    priority?: 'low' | 'medium' | 'high';

    // Checklist embutido como array
    checklist?: { id: string; text: string; done: boolean }[];

    // createdAt/updatedAt são opcionais por conta de serverTimestamp (resolvido no backend).
    createdAt?: number;
    updatedAt?: number;
    order?: number;
};

export type ChecklistItem = {
    // Item com id próprio permite toggle/remoção sem depender do índice.
    id: string;
    text: string;
    done: boolean;
};

function tasksCol(uid: string) {
    // Coleção por usuário isola dados e mantém regra de segurança simples.
    return collection(db, "users", uid, "tasks");
}

export async function createTask(input: {
    title: string;
    description?: string;
    status: TaskStatus;
    priority: TaskPriority;
}) {
    // Verificação de auth no service reduz duplicação de guard clauses na UI.
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");

    // serverTimestamp delega consistência temporal ao servidor (boa prática no Firestore).
    await addDoc(tasksCol(uid), {
        title: input.title,
        description: input.description ?? "",
        status: input.status,
        priority: input.priority,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
}

export async function updateTask(taskId: string, patch: Partial<Omit<Task, "id">>) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");

    // Patch + updatedAt padroniza “auditoria mínima” de alterações.
    await updateDoc(doc(db, "users", uid, "tasks", taskId), {
        ...patch,
        updatedAt: serverTimestamp(),
    });
}

export async function removeTask(taskId: string) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");

    // Delete direto por doc ref: simples e determinístico.
    await deleteDoc(doc(db, "users", uid, "tasks", taskId));
}

function getUidOrThrow() {
    // Helper local para consistência de erro e redução de boilerplate.
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");
    return uid;
}

export async function addChecklistItem(taskId: string, text: string) {
    // Função utilitária para construir item (não persiste sozinha).
    const uid = getUidOrThrow();
    const t = text.trim();
    if (!t) return;

    // ID local baseado em tempo + random é suficiente para unicidade prática no contexto do usuário.
    const item: ChecklistItem = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        text: t,
        done: false,
    };

    return item;
}

export async function saveChecklist(taskId: string, checklist: ChecklistItem[]) {
    // Persistência do checklist como atualização de documento: mantém modelo de dados simples.
    const uid = getUidOrThrow();
    await updateDoc(doc(db, "users", uid, "tasks", taskId), {
        checklist,
        updatedAt: serverTimestamp(),
    });
}