import React from "react";
import {
    Pressable,
    StyleSheet,
    Text as RNText,
    TextInput,
    View,
    ViewProps,
    ScrollView,
    ScrollViewProps,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { tokens } from "./tokens";
import { usePrefs } from "./preferences";

type ScreenProps = ViewProps & {
    /** quando true, a tela vira scrollável */
    scroll?: boolean;
    /** props extras do ScrollView (opcional) */
    scrollProps?: Omit<ScrollViewProps, "contentContainerStyle">;
    /** se quiser desativar o padding automático */
    noPadding?: boolean;
};

export function Screen({ children, scroll, scrollProps, noPadding, style }: ScreenProps) {
    const { prefs } = usePrefs();

    // padding adaptado às preferências de espaçamento do usuário
    const pad = noPadding ? 0 : tokens.space.md * prefs.spacingMultiplier;

    // estilo base da tela
    const containerStyle = [styles.screen, { padding: pad }, style];

    // modo simples (sem scroll)
    if (!scroll) {
        return <View style={containerStyle}>{children}</View>;
    }

    // modo scrollável
    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                {...scrollProps}
                style={{ flex: 1, backgroundColor: tokens.color.bgMain }}
                contentContainerStyle={[
                    { padding: pad, flexGrow: 1, gap: tokens.space.md },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                {children}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

export function Card({ children }: ViewProps) {
    const { prefs } = usePrefs();

    // padding do card também respeita o multiplicador de espaçamento
    const pad = 24 * prefs.spacingMultiplier;

    return <View style={[styles.card, { padding: pad }]}>{children}</View>;
}

export function Text({
    children,
    variant = "body",
}: {
    children: React.ReactNode;
    variant?: "title" | "h2" | "body" | "muted";
}) {
    const { prefs } = usePrefs();

    // tamanho base ajustado pelas preferências
    const base = tokens.font.base * prefs.fontSizeMultiplier;

    const lineHeight = base * prefs.lineSpacing;

    const isHigh = prefs.contrastLevel === "high";

    // define cor conforme variante e contraste
    const color =
        variant === "muted"
            ? (isHigh ? "#243240" : tokens.color.textMuted)
            : variant === "body"
                ? (isHigh ? "#243240" : tokens.color.textSecondary)
                : (isHigh ? "#0F1B2A" : tokens.color.textPrimary);

    const fontFamily =
        variant === "title" || variant === "h2"
            ? "Nunito_700Bold"
            : "Nunito_500Medium";

    const size =
        variant === "title" ? base * 1.5 :
            variant === "h2" ? base * 1.15 :
                base * 0.95;

    return (
        <RNText style={{ color, fontFamily, fontSize: size, lineHeight }}>
            {children}
        </RNText>
    );
}

export function PrimaryButton({
    title,
    onPress,
    disabled,
    fullWidth = true,
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    fullWidth?: boolean;
}) {
    const { prefs } = usePrefs();

    // padding adaptado às preferências
    const py = 12 * prefs.spacingMultiplier;
    const px = 32 * prefs.spacingMultiplier;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={({ pressed }) => [
                styles.btnPrimary,
                { paddingVertical: py, paddingHorizontal: px },
                fullWidth && { width: "100%" },
                disabled && { opacity: 0.6 },
                pressed && !disabled && { transform: [{ scale: 0.97 }] },
            ]}
            accessibilityRole="button"
        >
            <RNText style={styles.btnPrimaryText}>{title}</RNText>
        </Pressable>
    );
}

export function SecondaryButton({
    title,
    onPress,
    disabled,
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
}) {
    const { prefs } = usePrefs();

    const py = 12 * prefs.spacingMultiplier;
    const px = 32 * prefs.spacingMultiplier;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={({ pressed }) => [
                styles.btnSecondary,
                { paddingVertical: py, paddingHorizontal: px },
                disabled && { opacity: 0.6 },
                pressed && !disabled && { transform: [{ scale: 0.97 }] },
            ]}
            accessibilityRole="button"
        >
            <RNText style={styles.btnSecondaryText}>{title}</RNText>
        </Pressable>
    );
}

export function DangerButton({
    title,
    onPress,
    disabled,
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
}) {
    const { prefs } = usePrefs();

    const py = 12 * prefs.spacingMultiplier;
    const px = 32 * prefs.spacingMultiplier;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={({ pressed }) => [
                styles.btnDanger,
                { paddingVertical: py, paddingHorizontal: px },
                disabled && { opacity: 0.6 },
                pressed && !disabled && { transform: [{ scale: 0.97 }] },
            ]}
            accessibilityRole="button"
        >
            <RNText style={styles.btnDangerText}>{title}</RNText>
        </Pressable>
    );
}

export function Input({
    value,
    onChangeText,
    placeholder,
    secureTextEntry,
    autoFocus,
    keyboardType,
}: {
    value: string;
    onChangeText: (t: string) => void;
    placeholder: string;
    secureTextEntry?: boolean;
    autoFocus?: boolean;
    keyboardType?: "default" | "email-address" | "numeric";
}) {
    const { prefs } = usePrefs();

    // padding e tamanho da fonte adaptados às preferências
    const py = 12 * prefs.spacingMultiplier;
    const px = 16 * prefs.spacingMultiplier;
    const fontSize = tokens.font.base * prefs.fontSizeMultiplier;

    return (
        <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={tokens.color.textMuted}
            secureTextEntry={secureTextEntry}
            autoFocus={autoFocus}
            keyboardType={keyboardType}
            style={[styles.input, { paddingVertical: py, paddingHorizontal: px, fontSize }]}
        />
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: tokens.color.bgMain,
        gap: tokens.space.md,
    },
    card: {
        backgroundColor: tokens.color.card,
        borderRadius: tokens.radius.xl,
        borderWidth: 1,
        borderColor: tokens.color.border,
        shadowColor: "#000",
        shadowOpacity: 0.04,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
    },
    btnPrimary: {
        backgroundColor: tokens.color.brandPrimary,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        shadowOpacity: 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
    },
    btnSecondary: {
        width: "100%",
        backgroundColor: "#FFFFFF",
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: tokens.color.border,
    },
    btnSecondaryText: {
        color: tokens.color.textPrimary,
        fontFamily: "Nunito_700Bold",
    },
    btnDanger: {
        width: "100%",
        backgroundColor: "#D92D20",
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        shadowOpacity: 0.10,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
    },
    btnDangerText: {
        color: "#FFFFFF",
        fontFamily: "Nunito_700Bold",
    },
    btnPrimaryText: {
        color: "#FFFFFF",
        fontFamily: "Nunito_700Bold",
    },
    input: {
        backgroundColor: tokens.color.card,
        borderWidth: 2,
        borderColor: tokens.color.border,
        borderRadius: tokens.radius.md,
        color: tokens.color.textPrimary,
        fontFamily: "Nunito_500Medium",
    },
});