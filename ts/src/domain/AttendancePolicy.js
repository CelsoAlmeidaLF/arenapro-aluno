// @ts-nocheck
/**
 * Domínio: Regras de frequência, justificativa de falta (até 1h antes) e validade do QR dinâmico.
 */
export class AttendancePolicy {
    static QR_ROTATION_MS = 30_000;
    static QR_VALIDITY_MS = 10 * 60_000;
    static JUSTIFY_MIN_LEAD_MS = 60 * 60_000;
    static calculateRate(records = []) {
        const list = Array.isArray(records) ? records : [];
        if (!list.length)
            return { present: 0, absent: 0, excused: 0, total: 0, percent: 0 };
        let present = 0, absent = 0, excused = 0;
        for (const r of list) {
            const s = String((r && r.status) || r || '').toLowerCase();
            if (s === 'p' || s === 'presente' || s === 'present')
                present++;
            else if (s === 'j' || s === 'justificada' || s === 'excused')
                excused++;
            else
                absent++;
        }
        const total = present + absent + excused;
        const percent = total ? Math.round((present / total) * 100) : 0;
        return { present, absent, excused, total, percent };
    }
    static canJustifyAbsence(sessionTimestampMs, nowMs = Date.now()) {
        const ts = Number(sessionTimestampMs);
        if (!Number.isFinite(ts))
            return false;
        return (ts - nowMs) >= this.JUSTIFY_MIN_LEAD_MS;
    }
    static isQrTokenValid(issuedAtMs, nowMs = Date.now()) {
        const ts = Number(issuedAtMs);
        if (!Number.isFinite(ts))
            return false;
        const diff = nowMs - ts;
        return diff >= -5000 && diff <= this.QR_VALIDITY_MS;
    }
}
