// @ts-nocheck
/**
 * Domínio: Utilitários puros de sanitização e formatação do ArenaPro.
 */
export class FormatUtils {
    static escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    static normalizeCardCode(raw) {
        const clean = String(raw ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
        return clean;
    }
    static formatBrl(value) {
        const n = Number(value) || 0;
        return 'R$ ' + n.toFixed(2).replace('.', ',');
    }
    static formatDateBr(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
        return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
    }
}
