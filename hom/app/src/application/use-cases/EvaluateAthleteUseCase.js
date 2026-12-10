// @ts-nocheck
/**
 * Use Case: Avaliação Técnica do Atleta + Validação de Atestado Médico
 */
export class EvaluateAthleteUseCase {
    constructor(evalPolicy) {
        this.evalPolicy = evalPolicy;
    }
    execute({ passe, drible, finalizacao, fisico, disciplina, atestadoVal, todayYmd }) {
        const scores = {
            passe: this.evalPolicy.clamp(passe),
            drible: this.evalPolicy.clamp(drible),
            finalizacao: this.evalPolicy.clamp(finalizacao),
            fisico: this.evalPolicy.clamp(fisico),
            disciplina: this.evalPolicy.clamp(disciplina)
        };
        return {
            scores,
            average: this.evalPolicy.average(scores),
            medical: this.evalPolicy.medicalStatus(atestadoVal, todayYmd),
            radarSvg: this.evalPolicy.radarSvg(scores, 200)
        };
    }
}
