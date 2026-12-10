// @ts-nocheck
/**
 * Aplicação: Gestão de temas white-label de clube (Gramado, Volt, Royal, Crimson) e modo Claro/Escuro.
 */
export class ThemeService {
    static CLUBS = Object.freeze(['gramado', 'volt', 'royal', 'crimson']);
    static normalizeClub(id) {
        return this.CLUBS.includes(id) ? id : 'gramado';
    }
    static resolveMode(mode, prefersDark = false) {
        if (mode === 'dark' || mode === 'light')
            return mode;
        return prefersDark ? 'dark' : 'light';
    }
}
