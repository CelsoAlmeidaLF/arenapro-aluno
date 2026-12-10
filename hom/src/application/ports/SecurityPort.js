// @ts-nocheck
/**
 * Port de Segurança & Cofre Local (Arquitetura Hexagonal — Padrão Systekna)
 */
export class SecurityPort {
    async seal(_pin, _payload) { throw new Error('SecurityPort.seal() não implementado'); }
    async open(_pin) { throw new Error('SecurityPort.open() não implementado'); }
    hasVault() { throw new Error('SecurityPort.hasVault() não implementado'); }
    clearVault() { throw new Error('SecurityPort.clearVault() não implementado'); }
}
