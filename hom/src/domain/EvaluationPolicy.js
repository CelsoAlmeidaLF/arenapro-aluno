"use strict";
// @ts-nocheck
/**
 * ArenaPro Domain — EvaluationPolicy (Avaliação Técnica + Gráfico Radar SVG + Atestado Médico)
 */
(function (global) {
    'use strict';
    var SKILLS = [
        { key: 'passe', label: 'Passe' },
        { key: 'drible', label: 'Drible' },
        { key: 'finalizacao', label: 'Chute' },
        { key: 'fisico', label: 'Físico' },
        { key: 'disciplina', label: 'Disciplina' }
    ];
    function clamp(v) {
        var n = Number(v);
        if (!isFinite(n))
            return 0;
        return Math.max(0, Math.min(10, Math.round(n * 10) / 10));
    }
    function average(ev) {
        if (!ev)
            return 0;
        var sum = 0;
        for (var i = 0; i < SKILLS.length; i++)
            sum += clamp(ev[SKILLS[i].key]);
        return Math.round((sum / SKILLS.length) * 10) / 10;
    }
    function medicalStatus(validUntil, todayYmd) {
        if (!validUntil)
            return { status: 'pendente', label: 'Atestado pendente' };
        var t = todayYmd || new Date().toISOString().slice(0, 10);
        if (validUntil < t)
            return { status: 'vencido', label: 'Atestado vencido' };
        var d1 = new Date(t + 'T00:00:00'), d2 = new Date(validUntil + 'T00:00:00');
        var days = Math.round((d2 - d1) / 86400000);
        if (days <= 30)
            return { status: 'alerta', label: 'Vence em ' + days + 'd' };
        return { status: 'ok', label: 'Atestado em dia' };
    }
    function radarSvg(ev, size) {
        var sz = size || 220, cx = sz / 2, cy = sz / 2, r = sz * 0.34;
        var rings = [0.25, 0.5, 0.75, 1].map(function (k) {
            var pts = SKILLS.map(function (_, i) {
                var ang = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
                return (cx + Math.cos(ang) * r * k).toFixed(1) + ',' + (cy + Math.sin(ang) * r * k).toFixed(1);
            }).join(' ');
            return '<polygon points="' + pts + '" fill="none" stroke="var(--border)" stroke-width="1"/>';
        }).join('');
        var axes = SKILLS.map(function (s, i) {
            var ang = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
            var x2 = (cx + Math.cos(ang) * r).toFixed(1);
            var y2 = (cy + Math.sin(ang) * r).toFixed(1);
            var lx = (cx + Math.cos(ang) * (r + 22)).toFixed(1);
            var ly = (cy + Math.sin(ang) * (r + 16)).toFixed(1);
            return '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--border)" stroke-width="1"/>' +
                '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" dominant-baseline="middle" fill="var(--text-2)" font-size="11" font-weight="600">' + s.label + '</text>';
        }).join('');
        var dataPts = SKILLS.map(function (s, i) {
            var val = clamp(ev && ev[s.key]) / 10;
            var ang = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
            return (cx + Math.cos(ang) * r * val).toFixed(1) + ',' + (cy + Math.sin(ang) * r * val).toFixed(1);
        }).join(' ');
        return '<svg viewBox="0 0 ' + sz + ' ' + sz + '" width="' + sz + '" height="' + sz + '" style="display:block;margin:0 auto;max-width:100%" aria-label="Gráfico de evolução técnica">' +
            rings + axes +
            '<polygon points="' + dataPts + '" fill="color-mix(in srgb,var(--brand) 28%,transparent)" stroke="var(--brand)" stroke-width="2.2" stroke-linejoin="round"/>' +
            '</svg>';
    }
    var api = { SKILLS: SKILLS, clamp: clamp, average: average, medicalStatus: medicalStatus, radarSvg: radarSvg };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        global.APEval = api;
})(typeof window !== 'undefined' ? window : globalThis);
