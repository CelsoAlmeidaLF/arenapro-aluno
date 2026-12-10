// @ts-nocheck
/**
 * ArenaPro Aluno — Composition Root (Padrão Systekna Hexagonal ES Modules)
 */
import { StoragePort } from './application/ports/StoragePort.js';
import { SecurityPort } from './application/ports/SecurityPort.js';
import { UnlockSessionUseCase } from './application/use-cases/UnlockSessionUseCase.js';
import { GeneratePixChargeUseCase } from './application/use-cases/GeneratePixChargeUseCase.js';
import { EvaluateAthleteUseCase } from './application/use-cases/EvaluateAthleteUseCase.js';
const VERSION = '3.1.0';
const PIPELINE = [
    'src/domain/PixBrCode.js',
    'src/domain/EvaluationPolicy.js',
    'src/ui/Icons.js',
    'src/ui/ThemeSwitcher.js',
    'src/infrastructure/CryptoVault.js',
    'src/ui/AuthGate.js',
    'src/infrastructure/QrVendorAdapter.js',
    'config.js',
    'src/infrastructure/DataLayerAdapter.js',
    'src/ui/AppShell.js'
];
function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = `${src}?v=${VERSION}`;
        s.async = false;
        s.onload = resolve;
        s.onerror = () => reject(new Error(`Falha ao carregar módulo: ${src}`));
        document.body.appendChild(s);
    });
}
export async function start() {
    for (const mod of PIPELINE) {
        await loadScript(mod);
    }
    window.APContainer = {
        version: VERSION,
        ports: { StoragePort, SecurityPort },
        useCases: {
            unlockSession: new UnlockSessionUseCase(window.APVault),
            generatePix: new GeneratePixChargeUseCase(window.APPix),
            evaluateAthlete: new EvaluateAthleteUseCase(window.APEval)
        }
    };
}
start();
