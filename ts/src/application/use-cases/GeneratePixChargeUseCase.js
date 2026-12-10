// @ts-nocheck
/**
 * Use Case: Geração de Cobrança Pix Real (BR Code EMV / CRC16-CCITT)
 */
export class GeneratePixChargeUseCase {
    constructor(pixEngine) {
        this.pixEngine = pixEngine;
    }
    execute({ key, name, city, amount, txid }) {
        const cleanKey = String(key || '').trim();
        if (!cleanKey)
            return '';
        return this.pixEngine.generate({
            key: cleanKey,
            name: name || 'ARENAPRO ESCOLINHA',
            city: city || 'SAO PAULO',
            amount: Number(amount) || 0,
            txid: String(txid || '***').replace(/\W/g, '') || '***'
        });
    }
}
