// @ts-nocheck
/**
 * Domínio: Regras de classificação de mensalidades e inadimplência da escolinha.
 */
export class BillingPolicy {
    static classifyChargeStatus(charge, todayIso) {
        if (!charge)
            return 'pending';
        if (charge.pago || charge.status === 'pago' || charge.status === 'paid')
            return 'paid';
        if (charge.venc && todayIso && String(charge.venc) < String(todayIso))
            return 'overdue';
        return 'pending';
    }
    static summarizeBilling(charges = [], todayIso = '') {
        const out = { paid: 0, pending: 0, overdue: 0, totalPaidBrl: 0, totalOpenBrl: 0 };
        for (const c of (Array.isArray(charges) ? charges : [])) {
            const st = this.classifyChargeStatus(c, todayIso);
            const val = Number(c && c.valor) || 0;
            out[st]++;
            if (st === 'paid')
                out.totalPaidBrl += val;
            else
                out.totalOpenBrl += val;
        }
        out.totalPaidBrl = Math.round(out.totalPaidBrl * 100) / 100;
        out.totalOpenBrl = Math.round(out.totalOpenBrl * 100) / 100;
        return out;
    }
}
