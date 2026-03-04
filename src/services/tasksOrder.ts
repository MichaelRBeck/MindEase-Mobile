import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    runTransaction,
    updateDoc,
    where,
    writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { Task, TaskStatus } from "./tasks";

const STATUS_RANK: Record<TaskStatus, number> = { todo: 0, doing: 1, done: 2 };

export function sortTasksStable(a: Task, b: Task) {
    const sa = STATUS_RANK[a.status] ?? 99;
    const sb = STATUS_RANK[b.status] ?? 99;
    if (sa !== sb) return sa - sb;

    const oa = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
    const ob = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;

    return a.id.localeCompare(b.id);
}

export async function ensureOrders(uid: string) {
    // Lê todas as tasks do usuário: migração simples, pensada para rodar raramente.
    const colRef = collection(db, `users/${uid}/tasks`);
    const snap = await getDocs(colRef);

    // Seleciona apenas documentos sem `order`, preservando o que já está ordenado.
    const missing = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .filter((t) => typeof t.order !== "number");

    if (missing.length === 0) return;

    const byStatus: Record<TaskStatus, { id: string; createdAt?: number }[]> = {
        todo: [],
        doing: [],
        done: [],
    };

    for (const t of missing) {
        const status = (t.status ?? "todo") as TaskStatus;
        byStatus[status].push({
            id: t.id,
            createdAt: typeof t.createdAt === "number" ? t.createdAt : undefined,
        });
    }

    const batch = writeBatch(db);

    (Object.keys(byStatus) as TaskStatus[]).forEach((status) => {
        const arr = byStatus[status];

        arr.sort(
            (a, b) =>
                (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.id.localeCompare(b.id)
        );

        arr.forEach((it, idx) => {
            batch.update(doc(db, `users/${uid}/tasks/${it.id}`), {
                order: idx,
                updatedAt: Date.now(),
            });
        });
    });

    await batch.commit();
}

export async function getNextOrder(uid: string, status: TaskStatus) {
    const colRef = collection(db, `users/${uid}/tasks`);

    const q = query(
        colRef,
        where("status", "==", status),
        orderBy("order", "desc"),
        limit(1)
    );
    const snap = await getDocs(q);

    const last = snap.docs[0]?.data() as any | undefined;
    const lastOrder = last?.order;
    return typeof lastOrder === "number" ? lastOrder + 1 : 0;
}

export async function moveTaskStatusWithOrder(
    uid: string,
    taskId: string,
    newStatus: TaskStatus
) {
    // Estratégia “move to end” evita reordenar toda a coluna e mantém UX previsível.
    const nextOrder = await getNextOrder(uid, newStatus);
    await updateDoc(doc(db, `users/${uid}/tasks/${taskId}`), {
        status: newStatus,
        order: nextOrder,
        updatedAt: Date.now(),
    });
}

export async function swapTaskOrder(
    uid: string,
    taskId: string,
    direction: "up" | "down"
) {
    const taskRef = doc(db, `users/${uid}/tasks/${taskId}`);
    const colRef = collection(db, `users/${uid}/tasks`);

    // Lê a task pra saber o status
    const taskSnap = await getDoc(taskRef);
    if (!taskSnap.exists()) return;

    const task = taskSnap.data() as any;
    const status = (task.status ?? "todo") as TaskStatus;

    // Busca lista do mesmo status ordenada
    const listQ = query(colRef, where("status", "==", status), orderBy("order", "asc"));
    const listSnap = await getDocs(listQ);

    const items = listSnap.docs.map((d) => ({
        id: d.id,
        order: (d.data() as any).order as number | undefined,
    }));

    const idx = items.findIndex((i) => i.id === taskId);
    if (idx < 0) return;

    // Calcula alvo localmente: evita chamadas extras e mantém comportamento determinístico.
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;

    const other = items[targetIdx];

    // Fallback para casos com order undefined: usa índice como aproximação segura.
    const currentOrder = typeof items[idx].order === "number" ? items[idx].order! : idx;
    const otherOrder = typeof other.order === "number" ? other.order! : targetIdx;

    const otherRef = doc(db, `users/${uid}/tasks/${other.id}`);

    // Transaction só pra fazer o swap atômico
    await runTransaction(db, async (tx) => {
        tx.update(taskRef, { order: otherOrder, updatedAt: Date.now() });
        tx.update(otherRef, { order: currentOrder, updatedAt: Date.now() });
    });
}

export async function normalizeOrdersForStatus(uid: string, status: TaskStatus) {
    const colRef = collection(db, `users/${uid}/tasks`);
    const q = query(colRef, where("status", "==", status), orderBy("order", "asc"));
    const snap = await getDocs(q);

    const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));

    // Ordenação com fallback garante estabilidade antes de reatribuir 0..n-1.
    docs.sort(
        (a, b) =>
            (typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER) -
            (typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER) ||
            (a.createdAt ?? 0) - (b.createdAt ?? 0) ||
            String(a.id).localeCompare(String(b.id))
    );

    // Batch renumera em lote: operação de “manutenção” rápida e direta.
    const batch = writeBatch(db);
    docs.forEach((t, idx) => {
        batch.update(doc(db, `users/${uid}/tasks/${t.id}`), {
            order: idx,
            updatedAt: Date.now(),
        });
    });
    await batch.commit();
}