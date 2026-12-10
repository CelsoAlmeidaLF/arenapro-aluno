// @ts-nocheck
/**
 * Use Case: Desbloqueio de Sessão (PIN -> Cofre Local -> Acesso ao BD)
 */
export class UnlockSessionUseCase {
    constructor(securityPort) {
        this.securityPort = securityPort;
    }
    async execute(pin) {
        if (!/^\d{6}$/.test(String(pin || ''))) {
            throw new Error('O PIN deve conter exatamente 6 dígitos.');
        }
        return this.securityPort.open(pin);
    }
}
