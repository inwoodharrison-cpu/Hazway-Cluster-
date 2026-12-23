'use strict';
/**
 * words.js - when each word of a line is sung. Some songs come with that (NetEase's word timing, word stamps in the LRC);
 * most lyrics only say when a line starts. For those it is worked out: a line's words share the time to the next line by
 * their syllables, at the pace this song is sung at, so a fast verse runs fast and a line before a break doesn't crawl.
 */
/** About how many syllables a word has. */
function syllables(word) {
    const w = String(word).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    if (!w) return 0;
    if (/^\d+$/.test(w)) return Math.max(1, Math.ceil(w.length * 1.3));
    let n = (w.match(/[aeiouy]+/g) || []).length;
    if (n > 1 && /[^aeiouyl]e$/.test(w)) n--;                         // "time", not "ti-me" ("little" keeps it)
    if (n > 1 && /[^aeiouytd]ed$/.test(w)) n--;                       // "turned"
    return Math.max(1, n);
}
const split = (text) => String(text || '').split(/\s+/).filter(Boolean);
function weigh(ws) {
    return ws.map((w, i) => ({ sung: Math.max(0.6, syllables(w)) + (i === ws.length - 1 ? 0.6 : 0.15), rest: /[,;:.!?)]$/.test(w) && i < ws.length - 1 ? 0.6 : 0 }));
}
/** lines [{ t, text, words? }] -> the same with words [{ t, d, text }] on every line that has text. */
function timed(lines) {
    const ws = lines.map((l) => split(l.text)), wt = ws.map(weigh);
    const sum = wt.map((a) => a.reduce((s, x) => s + x.sung + x.rest, 0));
    const gap = lines.map((l, i) => (i + 1 < lines.length ? lines[i + 1].t - l.t : 6));
    // the pace: the quicker lines have no pause at their end, so they show how long a syllable takes in this song
    const pace = gap.map((g, i) => (sum[i] >= 4 && g > 0.4 && g < 12 ? g / sum[i] : 0)).filter(Boolean).sort((a, b) => a - b);
    const per = Math.max(0.12, Math.min(0.42, pace.length ? pace[Math.floor(pace.length * 0.35)] : 0.26));
    return lines.map((l, i) => {
        if ((l.words && l.words.length) || !ws[i].length) return l;
        const dur = Math.max(0.15, Math.min(gap[i] * 0.96, sum[i] * per * 1.08)), k = dur / sum[i];
        let t = l.t;
        const words = ws[i].map((w, j) => { const o = { t, d: wt[i][j].sung * k, text: w + ' ' }; t += (wt[i][j].sung + wt[i][j].rest) * k; return o; });
        return { t: l.t, text: l.text, words, worked: true };
    });
}
module.exports = { timed, syllables };
