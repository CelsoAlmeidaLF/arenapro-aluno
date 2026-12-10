"use strict";
// @ts-nocheck
(function () {
    var K = 'arenapro_mode', r = document.documentElement;
    function sv() { try {
        return localStorage.getItem(K);
    }
    catch (e) {
        return null;
    } }
    function ap(m) { r.setAttribute('data-mode', m); document.querySelectorAll('meta[name=theme-color]').forEach(function (x) { x.setAttribute('content', m === 'dark' ? '#0B1A13' : '#EAF3E6'); x.removeAttribute('media'); }); }
    var m = sv() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    ap(m);
    window.apToggleTema = function () { m = r.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'; ap(m); try {
        localStorage.setItem(K, m);
    }
    catch (e) { } };
    document.addEventListener('click', function (e) { if (e.target.closest('#btema,.btema'))
        apToggleTema(); });
})();
