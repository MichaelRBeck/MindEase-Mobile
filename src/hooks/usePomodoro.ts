import { useEffect, useMemo, useRef, useState } from "react";

type Phase = "focus" | "shortBreak" | "longBreak";

type Config = {
    focusMinutes: number;
    shortBreakMinutes: number;
    longBreakMinutes: number;
    longBreakEvery: number; // ex.: 4
};

function clamp(n: number, min: number, max: number) {
    // Clamp simples para evitar configurações inválidas/fora de faixa.
    return Math.max(min, Math.min(max, n));
}

export function usePomodoro(initial: Config) {
    // Mantém config em estado interno para permitir ajustes em runtime sem depender de props.
    const [config, setConfig] = useState<Config>(initial);

    // Modela as fases como union type -> reduz bugs por strings “soltas”.
    const [phase, setPhase] = useState<Phase>("focus");

    // Estado explícito de execução facilita UI “gentil” (start/pause sem efeitos colaterais).
    const [isRunning, setIsRunning] = useState(false);

    // Contador de sessões de foco concluídas: base para lógica de pausa longa.
    const [completedFocusSessions, setCompletedFocusSessions] = useState(0);

    const totalSeconds = useMemo(() => {
        // Deriva o tempo total da fase atual (fonte única de verdade para duração).
        const mins =
            phase === "focus"
                ? config.focusMinutes
                : phase === "shortBreak"
                    ? config.shortBreakMinutes
                    : config.longBreakMinutes;

        // Clamp para segurança (evita 0/negativo e tempos absurdos).
        return clamp(Math.round(mins * 60), 10, 60 * 180); // 10s a 3h (seguro)
    }, [config, phase]);

    // secondsLeft começa sincronizado com totalSeconds.
    const [secondsLeft, setSecondsLeft] = useState(totalSeconds);

    // useRef guarda o id do interval sem forçar rerender; padrão comum em timers.
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Ao mudar config/fase: reseta o contador e pausa para evitar “mudança silenciosa” durante execução.
    useEffect(() => {
        setSecondsLeft(totalSeconds);
        setIsRunning(false);
    }, [totalSeconds]);

    useEffect(() => {
        // Se não estiver rodando, garante que não existe interval pendente.
        if (!isRunning) {
            if (tickRef.current) {
                clearInterval(tickRef.current);
                tickRef.current = null;
            }
            return;
        }

        // Interval com tick de 1s: suficiente para Pomodoro (não precisa precisão de cronômetro).
        tickRef.current = setInterval(() => {
            // Atualização funcional evita depender do valor fechado (closure) do state.
            setSecondsLeft((s) => s - 1);
        }, 1000);

        // Cleanup garante que não acumula intervals em remount/pausa.
        return () => {
            if (tickRef.current) {
                clearInterval(tickRef.current);
                tickRef.current = null;
            }
        };
    }, [isRunning]);

    useEffect(() => {
        // Transição de fase é dirigida por secondsLeft chegando em 0.
        if (secondsLeft > 0) return;

        // Ao final da fase, pausa (evita “troca automática” já rodando).
        setIsRunning(false);

        if (phase === "focus") {
            // Conta sessões para decidir pausa longa de forma determinística.
            const nextCount = completedFocusSessions + 1;
            setCompletedFocusSessions(nextCount);

            const shouldLongBreak = nextCount % config.longBreakEvery === 0;
            setPhase(shouldLongBreak ? "longBreak" : "shortBreak");
        } else {
            // Qualquer break retorna para foco.
            setPhase("focus");
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
        // Observação: deps reduzidas aqui evitam re-transições; aceitar trade-off por simplicidade.
    }, [secondsLeft]);

    // API do hook: funções pequenas e previsíveis (boa para UI e testes).
    function start() {
        setIsRunning(true);
    }
    function pause() {
        setIsRunning(false);
    }
    function reset() {
        setIsRunning(false);
        setSecondsLeft(totalSeconds);
    }
    function skip() {
        // Skip força secondsLeft=0 para acionar a mesma lógica de transição de fase.
        setIsRunning(false);
        setSecondsLeft(0);
    }

    function updateConfig(patch: Partial<Config>) {
        // Patch parcial facilita telas de configuração (inputs independentes).
        setConfig((c) => ({
            ...c,
            ...patch,
        }));
    }

    return {
        phase,
        isRunning,
        secondsLeft,
        totalSeconds,
        completedFocusSessions,
        config,
        setPhase, // Exposto para controle externo (útil em UI), mas requer disciplina para não “furar” fluxo.
        start,
        pause,
        reset,
        skip,
        updateConfig,
    };
}

export function formatMMSS(totalSeconds: number) {
    // Formatação simples para display; mantém UI estável e previsível.
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    const ss = s < 10 ? `0${s}` : `${s}`;
    return `${m}:${ss}`;
}