"use strict";
// @ts-nocheck
/**
 * ArenaPro Theme Controller (Club White-Label + Light/Dark Mode)
 * Integrado diretamente na tela de Configurações (sem FAB flutuante).
 */
(function (global) {
    'use strict';
    var CLUB_KEY = 'arenapro_club_theme';
    var MODE_KEY = 'arenapro_theme';
    var CLUBS = [
        { id: 'gramado', name: 'Gramado', desc: 'Verde clássico de campo', color: '#0F6B3B', accent: '#10B981' },
        { id: 'volt', name: 'Estádio Volt', desc: 'Esmeralda & volt esportivo', color: '#0B6E4F', accent: '#B6F500' },
        { id: 'royal', name: 'Royal Match', desc: 'Azul royal de campeonato', color: '#1D4ED8', accent: '#3B82F6' },
        { id: 'crimson', name: 'Arena Crimson', desc: 'Vermelho rubro de arena', color: '#B91C1C', accent: '#EF4444' }
    ];
    function getClub() {
        try {
            var v = localStorage.getItem(CLUB_KEY);
            if (CLUBS.some(function (c) { return c.id === v; }))
                return v;
        }
        catch (e) { }
        return 'gramado';
    }
    function setClub(id) {
        if (!CLUBS.some(function (c) { return c.id === id; }))
            return;
        document.documentElement.dataset.club = id;
        try {
            localStorage.setItem(CLUB_KEY, id);
        }
        catch (e) { }
        window.dispatchEvent(new CustomEvent('arenapro:themechange', { detail: { club: id, mode: getMode() } }));
    }
    function getMode() {
        var d = document.documentElement.dataset.theme;
        if (d === 'dark' || d === 'light')
            return d;
        return matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light';
    }
    function setMode(mode) {
        if (mode !== 'dark' && mode !== 'light')
            return;
        document.documentElement.dataset.theme = mode;
        try {
            localStorage.setItem(MODE_KEY, mode);
        }
        catch (e) { }
        window.dispatchEvent(new CustomEvent('arenapro:themechange', { detail: { club: getClub(), mode: mode } }));
    }
    function toggleMode() {
        setMode(getMode() === 'dark' ? 'light' : 'dark');
    }
    document.documentElement.dataset.club = getClub();
    global.APTheme = { CLUBS: CLUBS, getClub: getClub, setClub: setClub, getMode: getMode, setMode: setMode, toggleMode: toggleMode };
})(window);
