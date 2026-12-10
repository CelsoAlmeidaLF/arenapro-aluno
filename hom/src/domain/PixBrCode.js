"use strict";
// @ts-nocheck
/**
 * ArenaPro Domain — PixBrCode (Padrão EMV-QRCPS-MPM / Banco Central do Brasil)
 * Gera payload Pix Copia e Cola real com CRC16-CCITT (0x1021), 100% client-side.
 */
(function (global) {
    'use strict';
    function tlv(id, val) {
        var s = String(val || '');
        return id + String(s.length).padStart(2, '0') + s;
    }
    function cleanText(s, max) {
        return String(s || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^A-Za-z0-9 \-./]/g, '')
            .trim()
            .slice(0, max);
    }
    function crc16(str) {
        var crc = 0xFFFF;
        for (var i = 0; i < str.length; i++) {
            crc ^= str.charCodeAt(i) << 8;
            for (var j = 0; j < 8; j++) {
                crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
            }
        }
        return crc.toString(16).toUpperCase().padStart(4, '0');
    }
    function generate(opts) {
        var key = String((opts && opts.key) || '').trim();
        if (!key)
            return '';
        var name = cleanText((opts && opts.name) || 'ARENAPRO ESCOLINHA', 25) || 'ARENAPRO';
        var city = cleanText((opts && opts.city) || 'SAO PAULO', 15) || 'SAO PAULO';
        var txid = cleanText((opts && opts.txid) || '***', 25).replace(/\s+/g, '') || '***';
        var amount = Number(opts && opts.amount);
        var mai = tlv('00', 'br.gov.bcb.pix') + tlv('01', key);
        var payload = tlv('00', '01') +
            tlv('26', mai) +
            tlv('52', '0000') +
            tlv('53', '986') +
            (amount > 0 ? tlv('54', amount.toFixed(2)) : '') +
            tlv('58', 'BR') +
            tlv('59', name) +
            tlv('60', city) +
            tlv('62', tlv('05', txid)) +
            '6304';
        return payload + crc16(payload);
    }
    var api = { generate: generate, crc16: crc16, cleanText: cleanText };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        global.APPix = api;
})(typeof window !== 'undefined' ? window : globalThis);
