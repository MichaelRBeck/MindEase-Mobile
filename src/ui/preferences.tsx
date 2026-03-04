import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";
import { savePrefsMerge, subscribePrefs } from "../services/cognitivePreferences";

// Tipos básicos de configuração cognitiva
export type ContrastLevel = "normal" | "high";
export type ComplexityLevel = "simple" | "medium" | "detailed";
export type DetailMode = "summary" | "detailed";

export type CognitivePreferences = {
    complexityLevel: ComplexityLevel;
    focusMode: boolean;
    detailMode: DetailMode;

    // ajustes de leitura/acessibilidade
    fontSizeMultiplier: number; // 0.8 - 1.5
    lineSpacing: number;        // 1.2 - 2.0
    spacingMultiplier: number;  // 0.8 - 1.5
    contrastLevel: ContrastLevel;

    animationsEnabled: boolean;
};

// valores padrão usados quando o usuário ainda não tem preferências salvas
export const DEFAULT_PREFS: CognitivePreferences = {
    complexityLevel: "medium",
    focusMode: false,
    detailMode: "summary",
    fontSizeMultiplier: 1,
    lineSpacing: 1.5,
    spacingMultiplier: 1,
    contrastLevel: "normal",
    animationsEnabled: true,
};

type Ctx = {
    prefs: CognitivePreferences;
    setPrefs: (next: CognitivePreferences) => void;
    patchPrefs: (patch: Partial<CognitivePreferences>) => void;
    hydrated: boolean; // indica se as prefs já foram carregadas
};

// contexto global das preferências
const PreferencesContext = createContext<Ctx | null>(null);

// garante que os valores ficam dentro de limites seguros
function clampPrefs(p: CognitivePreferences): CognitivePreferences {
    return {
        ...p,
        fontSizeMultiplier: Math.max(0.8, Math.min(1.5, p.fontSizeMultiplier)),
        spacingMultiplier: Math.max(0.8, Math.min(1.5, p.spacingMultiplier)),
        lineSpacing: Math.max(1.2, Math.min(2.0, p.lineSpacing)),
    };
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
    const [prefs, setPrefsState] = useState<CognitivePreferences>(DEFAULT_PREFS);
    const [hydrated, setHydrated] = useState(false);

    // refs usadas para controlar estado entre renders
    const uidRef = useRef<string | null>(null);
    const ignoreNextRemoteRef = useRef(false);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // substitui todas as prefs
    function setPrefs(next: CognitivePreferences) {
        setPrefsState(clampPrefs(next));
    }

    // atualiza apenas alguns campos
    function patchPrefs(patch: Partial<CognitivePreferences>) {
        setPrefsState((prev) => clampPrefs({ ...prev, ...patch }));
    }

    // observa autenticação e conecta com as prefs do usuário
    useEffect(() => {
        const unsubAuth = onAuthStateChanged(auth, (user) => {
            uidRef.current = user?.uid ?? null;
            setHydrated(false);

            // se deslogar, volta para os defaults
            if (!user?.uid) {
                setPrefsState(DEFAULT_PREFS);
                setHydrated(true);
                return;
            }

            // subscribe em tempo real nas prefs
            const unsubPrefs = subscribePrefs(user.uid, (remote) => {
                // evita loop quando a mudança veio do próprio save local
                if (ignoreNextRemoteRef.current) {
                    ignoreNextRemoteRef.current = false;
                    return;
                }

                // se ainda não existe documento
                if (!remote) {
                    setPrefsState(DEFAULT_PREFS);
                    setHydrated(true);
                    return;
                }

                // mescla prefs remotas com estado atual
                setPrefsState((prev) => clampPrefs({ ...prev, ...remote }));
                setHydrated(true);
            });

            // cleanup ao trocar de usuário
            return () => unsubPrefs();
        });

        return () => unsubAuth();
    }, []);

    // salva automaticamente quando prefs mudam (com debounce)
    useEffect(() => {
        const uid = uidRef.current;
        if (!uid || !hydrated) return;

        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

        saveTimerRef.current = setTimeout(async () => {
            try {
                ignoreNextRemoteRef.current = true;
                await savePrefsMerge(uid, prefs);
            } catch (e) {
                // erro não bloqueia a UI
                console.log("savePrefsMerge error", e);
                ignoreNextRemoteRef.current = false;
            }
        }, 500);

        return () => {
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        };
    }, [prefs, hydrated]);

    // valor do contexto
    const value = useMemo<Ctx>(
        () => ({ prefs, setPrefs, patchPrefs, hydrated }),
        [prefs, hydrated]
    );

    return (
        <PreferencesContext.Provider value={value}>
            {children}
        </PreferencesContext.Provider>
    );
}

// hook para acessar as preferências
export function usePrefs() {
    const ctx = useContext(PreferencesContext);
    if (!ctx) throw new Error("usePrefs must be used within PreferencesProvider");
    return ctx;
}