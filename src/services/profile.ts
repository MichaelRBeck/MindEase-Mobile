import { auth, db } from "../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

export type UserProfile = {
    displayName?: string;
    needs?: string[];
    routine?: {
        // Preferências de rotina modeladas de forma explícita para o Pomodoro
        preferredFocusMinutes?: number;
        preferredShortBreakMinutes?: number;
        preferredLongBreakMinutes?: number;
    };
};

function profileRef(uid: string) {
    // Documento único de perfil (“main”) por usuário
    return doc(db, "users", uid, "profile", "main");
}

export async function getProfileMain(): Promise<UserProfile | null> {
    // Exige autenticação para garantir escopo correto de leitura
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");

    const snap = await getDoc(profileRef(uid));

    // Retorna null quando não existe -> facilita fallback na UI sem tratar erro como exceção.
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
}

export async function saveProfileMerge(patch: Partial<UserProfile>) {
    // Patch parcial reduz risco de sobrescrever campos fora do escopo da tela.
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");

    // Merge mantém compatibilidade com evolução do schema do perfil.
    await setDoc(profileRef(uid), patch, { merge: true });
}