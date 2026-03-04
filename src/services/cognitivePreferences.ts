import { auth, db } from "../lib/firebase";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import type { CognitivePreferences } from "../ui/preferences";

export function prefsDocRef(uid: string) {
    // Documento único (“main”) por usuário: simplifica leitura/escrita e evita múltiplas versões.
    return doc(db, "users", uid, "cognitivePreferences", "main");
}

export function subscribePrefs(uid: string, cb: (prefs: Partial<CognitivePreferences> | null) => void) {
    // Subscription em tempo real: mantém UI consistente com o firestore
    return onSnapshot(prefsDocRef(uid), (snap) => {
        if (!snap.exists()) return cb(null);
        cb(snap.data() as Partial<CognitivePreferences>);
    });
}

export async function savePrefsMerge(uid: string, patch: Partial<CognitivePreferences>) {
    // Atualiza incrementalmente sem sobrescrever o documento todo.
    await setDoc(prefsDocRef(uid), patch, { merge: true });
}

export function getUidOrThrow() {
    // Padroniza erro de autenticação e evita duplicação de verificação em cada chamada.
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Usuário não autenticado.");
    return uid;
}