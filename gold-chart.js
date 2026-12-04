// 金价 K 线图共用脚本（gold-price.html / gold-price-en.html）
// 渲染算法与开源组件 steel-kline-react 一致；文案按 body[data-lang] 切换中英

(function () {
    'use strict';
    var LANG = document.body.getAttribute('data-lang') === 'en' ? 'en' : 'zh';
    var T = {
        zh: {
            loading: 'K线加载中…', wait: '等待行情数据…',
            updated: '更新于 ', refreshHint: '（每次打开页面自动刷新）',
            real: 'K线全部来自本浏览器逐日缓存的真实报价，打开页面即自动累积。',
            sim: '近期走势为基于实时金价的推算参考；页面每天会把你打开时的真实报价存入浏览器，累积约两周后即为真实K线。',
            fail: '行情接口暂不可达，请稍后刷新重试。',
            trend: '走势', day: '日K', week: '周K', month: '月K',
            cornerCandle: '蜡烛=开~收 · 影线=高~低', cornerTrend: '走势=每日收盘连线',
            open: '开', close: '收', high: '高', low: '低', chg: '涨跌',
            vsPrev: '较上一交易日', aria: '黄金价格K线图', ariaTrend: '黄金价格走势', locale: 'zh-CN'
        },
        en: {
            loading: 'Loading chart…', wait: 'Waiting for quotes…',
            updated: 'Updated at ', refreshHint: ' (refreshed on every visit)',
            real: 'All candles come from real quotes cached daily in this browser — just keep the page open to accumulate history.',
            sim: 'The recent trend is an estimate anchored to the live price; the page stores each day\'s real quote in your browser, and a genuine candle series builds up within about two weeks.',
            fail: 'Quote API unreachable right now — please refresh later.',
            trend: 'Trend', day: 'Daily', week: 'Weekly', month: 'Monthly',
            cornerCandle: 'body = open~close · wick = high~low', cornerTrend: 'trend = daily closes',
            open: 'O', close: 'C', high: 'H', low: 'L', chg: 'Chg',
            vsPrev: 'vs prev. session', aria: 'Gold price candlestick chart', ariaTrend: 'Gold price trend', locale: 'en-US'
        }
    }[LANG];

    var $ = function (id) { return document.getElementById(id) };
    var GRAM = 31.1035, CACHE = 'wahlink-xau-daily';
    var MA_DEFS = [{ w: 5, label: 'MA5', color: '#e8a33d' }, { w: 10, label: 'MA10', color: '#4a7fd4' }, { w: 20, label: 'MA20', color: '#9b59d0' }];
    var dayCandles = [], period = 'day';

    function isNum(v) { return typeof v === 'number' && !isNaN(v) }
    function fmt(v, d) { return isNum(v) ? v.toLocaleString(T.locale, { minimumFractionDigits: d, maximumFractionDigits: d }) : '--' }
    function fmtDate(v) { return v ? String(v).slice(0, 10) : '' }
    function movingAvg(vals, size) { return vals.map(function (_, i) { if (i < size - 1) return null; var s = 0; for (var j = i - size + 1; j <= i; j++)s += vals[j]; return s / size }) }
    function periodStamp(date, p) { var s = String(date || '').slice(0, 10); if (!s) return ''; var a = s.split('-'); var y = +a[0], m = +a[1], d = +a[2]; if (!y || !m || !d) return ''; if (p === 'month') return a[0] + '-' + a[1]; var day = new Date(y, m - 1, d); var sh = (day.getDay() + 6) % 7; day.setDate(day.getDate() - sh); return day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0') }
    function aggregate(candles, p) { if (p === 'day') return candles; var out = [], idx = {}; candles.forEach(function (c) { var k = periodStamp(c.date, p); if (!k) return; var g = idx[k]; if (!g) { g = { date: c.date, open: c.open, close: c.close, high: c.high, low: c.low, chg: null, chgPct: null }; idx[k] = g; out.push(g); return } g.date = c.date; g.close = c.close; g.high = Math.max(g.high, c.high); g.low = Math.min(g.low, c.low) }); out.forEach(function (g) { g.chg = g.close - g.open; g.chgPct = g.open ? ((g.close - g.open) / g.open) * 100 : null }); return out }
    function fromValues(values, dates) { var out = []; for (var i = 0; i < values.length; i++) { var open = i > 0 ? values[i - 1] : values[i]; out.push({ date: dates && dates[i] ? fmtDate(dates[i]) : '', open: open, close: values[i], high: Math.max(open, values[i]), low: Math.min(open, values[i]), chg: values[i] - open, chgPct: open ? ((values[i] - open) / open) * 100 : null }) } return out }

    function loadCache() { try { return JSON.parse(localStorage.getItem(CACHE)) || [] } catch (e) { return [] } }
    function upsertToday(price) { var list = loadCache(), today = new Date().toISOString().slice(0, 10), hit = null; list.forEach(function (x) { if (x.date === today) hit = x }); if (hit) hit.price = price; else list.push({ date: today, price }); list.sort(function (a, b) { return a.date < b.date ? -1 : 1 }); while (list.length > 200) list.shift(); try { localStorage.setItem(CACHE, JSON.stringify(list)) } catch (e) { } return list }
    function seeded(anchor) { var seed = Math.floor(anchor), vals = [], dates = [], p = anchor * 0.92; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 } var cur = new Date(); cur.setDate(cur.getDate() - 80); for (var i = 0; i < 80; i++) { cur.setDate(cur.getDate() + 1); if (cur.getDay() !== 0 && cur.getDay() !== 6) { p = p * (1 + (rnd() - 0.46) * 0.012); vals.push(p); dates.push(cur.toISOString().slice(0, 10)) } } var sc = anchor / vals[vals.length - 1]; return { dates: dates, values: vals.map(function (v) { return v * sc }) } }
    function buildSeries(price) { var cache = upsertToday(price); if (cache.length >= 10) return { dates: cache.map(function (c) { return c.date }), values: cache.map(function (c) { return c.price }), real: true }; return seeded(price) }

    var PERIODS = [['trend', T.trend], ['day', T.day], ['week', T.week], ['month', T.month]];
    function renderToolbar() { var t = $('toolbar'); if (!t) return; t.innerHTML = ''; PERIODS.forEach(function (p) { var b = document.createElement('button'); b.textContent = p[1]; if (p[0] === period) b.className = 'on'; b.onclick = function () { period = p[0]; renderToolbar(); render() }; t.appendChild(b) }) }

    function render() {
        if (!dayCandles.length) { $('chart').innerHTML = '<div class="note">' + T.wait + '</div>'; return }
        if (period === 'trend') { renderTrend(); return }
        var candles = aggregate(dayCandles, period);
        var W = 720, H = 292, padX = 12, padR = 52, padT = 16, padB = 248;
        var max = -Infinity, min = Infinity, i;
        for (i = 0; i < candles.length; i++) { if (candles[i].high > max) max = candles[i].high; if (candles[i].low < min) min = candles[i].low }
        var span = max - min || Math.abs(max) * 0.02 || 1;
        var stepX = (W - padX - padR) / candles.length;
        function x(idx) { return padX + stepX * (idx + 0.5) }
        function y(v) { return padT + (padB - padT) * (1 - (v - min) / span) }
        var bodyW = Math.max(1.5, Math.min(stepX * 0.62, 22));
        var s = '';
        s += '<line x1="' + padX + '" y1="' + padB + '" x2="' + (W - padR) + '" y2="' + padB + '" stroke="rgba(23,43,41,.12)"/>';
        s += '<line x1="' + padX + '" y1="' + padT + '" x2="' + (W - padR) + '" y2="' + padT + '" stroke="rgba(23,43,41,.07)" stroke-dasharray="4 6"/>';
        s += '<line x1="' + padX + '" y1="' + ((padT + padB) / 2) + '" x2="' + (W - padR) + '" y2="' + ((padT + padB) / 2) + '" stroke="rgba(23,43,41,.07)" stroke-dasharray="4 6"/>';
        for (i = 0; i < candles.length; i++) { var c = candles[i], up = c.close >= c.open, col = up ? '#d0342c' : '#1f8a5f';
            var top = y(Math.max(c.open, c.close)), bot = y(Math.min(c.open, c.close));
            s += '<line x1="' + x(i) + '" x2="' + x(i) + '" y1="' + y(c.high) + '" y2="' + y(c.low) + '" stroke="' + col + '" stroke-width="1"/>';
            s += '<rect x="' + (x(i) - bodyW / 2) + '" y="' + top + '" width="' + bodyW + '" height="' + Math.max(1, bot - top) + '" fill="' + col + '" stroke="' + col + '"/>';
        }
        var closes = candles.map(function (c) { return c.close });
        MA_DEFS.forEach(function (m) { var av = movingAvg(closes, m.w), d = '', started = false;
            for (var k = 0; k < av.length; k++) { if (!isNum(av[k])) continue; d += (started ? 'L' : 'M') + x(k).toFixed(1) + ',' + y(av[k]).toFixed(1); started = true }
            if (d) s += '<path d="' + d + '" fill="none" stroke="' + m.color + '" stroke-width="1.2" stroke-linejoin="round"/>';
        });
        s += '<text x="' + (W - padR + 5) + '" y="' + (padT + 8) + '" font-size="10" fill="#5b6f6c">' + fmt(max, 0) + '</text>';
        s += '<text x="' + (W - padR + 5) + '" y="' + ((padT + padB) / 2 + 4) + '" font-size="10" fill="#5b6f6c">' + fmt((max + min) / 2, 0) + '</text>';
        s += '<text x="' + (W - padR + 5) + '" y="' + (padB - 2) + '" font-size="10" fill="#5b6f6c">' + fmt(min, 0) + '</text>';
        s += '<text x="' + padX + '" y="' + (H - 6) + '" font-size="10" fill="#5b6f6c">' + (candles[0].date || '') + '</text>';
        s += '<text x="' + (W - padR) + '" y="' + (H - 6) + '" font-size="10" fill="#5b6f6c" text-anchor="end">' + (candles[candles.length - 1].date || '') + '</text>';
        s += '<g id="cross"></g>';
        var corner = '<span>' + T.cornerCandle + '</span>';
        MA_DEFS.forEach(function (m) { var av = movingAvg(closes, m.w), last = null; for (var k = av.length - 1; k >= 0; k--) { if (isNum(av[k])) { last = av[k]; break } } corner += '<span><i class="steel-legend" style="border-top-color:' + m.color + '"></i>' + m.label + '<b style="color:' + m.color + '">' + fmt(last, 0) + '</b></span>' });
        $('chart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T.aria + '">' + s + '</svg><div class="steel-kline-corner">' + corner + '</div>';
        bindHover($('chart').querySelector('svg'), candles, x, y, W, H, padT, padB);
    }

    function renderTrend() {
        var candles = dayCandles, W = 720, H = 260, padX = 12, padR = 52, padT = 14, padB = 228;
        var max = -Infinity, min = Infinity;
        candles.forEach(function (c) { if (c.close > max) max = c.close; if (c.close < min) min = c.close });
        var span = max - min || 1, stepX = (W - padX - padR) / candles.length;
        function x(i) { return padX + stepX * (i + 0.5) }
        function y(v) { return padT + (padB - padT) * (1 - (v - min) / span) }
        var d = '';
        candles.forEach(function (c, i) { d += (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(c.close).toFixed(1) });
        var area = d + ' L' + x(candles.length - 1).toFixed(1) + ',' + padB + ' L' + x(0).toFixed(1) + ',' + padB + ' Z';
        var s = '<line x1="' + padX + '" y1="' + padB + '" x2="' + (W - padR) + '" y2="' + padB + '" stroke="rgba(23,43,41,.12)"/>';
        s += '<path d="' + area + '" fill="rgba(184,134,11,0.08)"/>';
        s += '<path d="' + d + '" fill="none" stroke="#b8860b" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
        s += '<text x="' + (W - padR + 5) + '" y="' + (padT + 8) + '" font-size="10" fill="#5b6f6c">' + fmt(max, 0) + '</text>';
        s += '<text x="' + (W - padR + 5) + '" y="' + (padB - 2) + '" font-size="10" fill="#5b6f6c">' + fmt(min, 0) + '</text>';
        s += '<g id="cross"></g>';
        $('chart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T.ariaTrend + '">' + s + '</svg><div class="steel-kline-corner"><span>' + T.cornerTrend + '</span></div>';
        bindHover($('chart').querySelector('svg'), candles, x, y, W, H, padT, padB);
    }

    function bindHover(svg, candles, x, y, W, H, padT, padB) {
        var old = document.querySelector('.steel-chart-tip'); if (old) old.remove();
        function locate(clientX) { var b = svg.getBoundingClientRect(); if (!b.width) return null; var px = ((clientX - b.left) / b.width) * W; var i = Math.floor((px - 12) / ((W - 12 - 52) / candles.length)); return isNum(i) ? Math.min(candles.length - 1, Math.max(0, i)) : null }
        function move(cx) { var i = locate(cx); if (i === null) return; var c = candles[i], hx = x(i), hy = y(c.close);
            var g = svg.querySelector('#cross');
            g.innerHTML = '<line x1="' + hx + '" y1="' + padT + '" x2="' + hx + '" y2="' + padB + '" stroke="rgba(23,43,41,.35)" stroke-dasharray="4 4"/><line x1="12" y1="' + hy + '" x2="' + (W - 52) + '" y2="' + hy + '" stroke="rgba(23,43,41,.35)" stroke-dasharray="4 4"/><circle cx="' + hx + '" cy="' + hy + '" r="3.6" fill="#fff" stroke="#b8860b" stroke-width="2"/>';
            var cls = 'steel-chart-tip' + (hx < W * 0.18 ? ' is-left' : hx > W * 0.82 ? ' is-right' : '');
            var tone = c.chg > 0 ? 'up' : c.chg < 0 ? 'down' : 'flat';
            var tip = document.querySelector('.steel-chart-tip');
            if (!tip) { tip = document.createElement('div'); $('chart').appendChild(tip) }
            tip.className = cls;
            tip.style.left = (hx / W * 100) + '%'; tip.style.top = (hy / H * 100) + '%';
            tip.innerHTML = '<div class="steel-chart-tip-date">' + (c.date || '#' + (i + 1)) + '</div><div class="steel-chart-tip-row">' + T.open + ' <b>' + fmt(c.open, 0) + '</b> ' + T.close + ' <b>' + fmt(c.close, 0) + '</b></div><div class="steel-chart-tip-row">' + T.high + ' <b>' + fmt(c.high, 0) + '</b> ' + T.low + ' <b>' + fmt(c.low, 0) + '</b></div><div class="steel-chart-tip-row ' + tone + '">' + T.chg + ' <b>' + fmt(c.chg, 0) + '</b></div>';
        }
        svg.addEventListener('mousemove', function (e) { move(e.clientX) });
        svg.addEventListener('mouseleave', function () { var g = svg.querySelector('#cross'); if (g) g.innerHTML = ''; var t = document.querySelector('.steel-chart-tip'); if (t) t.remove() });
        svg.addEventListener('touchmove', function (e) { if (e.touches[0]) move(e.touches[0].clientX) }, { passive: true });
    }

    function fetchFx() {
        return fetch('https://api.frankfurter.app/latest?from=USD&to=CNY')
            .then(function (r) { return r.json() })
            .then(function (j) { return j.rates && j.rates.CNY ? j.rates.CNY : 7.08 })
            .catch(function () { return 7.08 });
    }
    function boot() {
        Promise.all([
            fetch('https://api.gold-api.com/price/XAU').then(function (r) { return r.json() }),
            fetchFx(),
        ]).then(function (a) {
            var usd = a[0].price, fx = a[1], cnyG = usd * fx / GRAM;
            $('usd-oz').textContent = fmt(usd, 2);
            $('fx').textContent = fx.toFixed(4);
            if (window.wahlCountUp) window.wahlCountUp($('cny-g'), cnyG, 2); else $('cny-g').textContent = fmt(cnyG, 2);
            $('status').textContent = T.updated + new Date().toLocaleTimeString(T.locale) + T.refreshHint;
            var series = buildSeries(usd);
            dayCandles = fromValues(series.values, series.dates);
            var prev = series.values[series.values.length - 2], chg = usd - prev;
            $('chg').innerHTML = '<span class="' + (chg >= 0 ? 'up' : 'down') + '">' + fmt(chg, 2) + ' (' + (chg >= 0 ? '+' : '') + ((chg / prev) * 100).toFixed(2) + '%) ' + T.vsPrev + '</span>';
            $('trend-note').textContent = series.real ? T.real : T.sim;
            renderToolbar(); render();
        }).catch(function (e) {
            $('status').textContent = T.fail;
            $('chart').innerHTML = '<div class="note">' + T.fail + '</div>';
        });
    }
    boot();
})();
