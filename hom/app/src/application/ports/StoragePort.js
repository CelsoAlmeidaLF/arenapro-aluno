// @ts-nocheck
/**
 * Port de Armazenamento & Sincronização (Arquitetura Hexagonal — Padrão Systekna)
 */
export class StoragePort {
    start(_opts) { throw new Error('StoragePort.start() não implementado'); }
    push(_state) { throw new Error('StoragePort.push() não implementado'); }
    mode() { throw new Error('StoragePort.mode() não implementado'); }
    ready() { throw new Error('StoragePort.ready() não implementado'); }
}
