// WAHLINK Hub 交互脚本：滚动入场 + 阅读进度条 + 数字滚动
// 全部被动监听、GPU 动画，不做任何阻塞；不支持 IO 的老浏览器直接显示内容

(function () {
    'use strict';
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 入场动画：自动给文章块级元素与卡片加 reveal，进入视口淡入上移
    var SELECTOR = '.card, .posts li, h2.sec, .article h2, .article p, .article table, .article ul, .article ol, .article .box, .article .cta, .hero .chips';
    if (!reduced && 'IntersectionObserver' in window) {
        var targets = document.querySelectorAll(SELECTOR);
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
        targets.forEach(function (el) { el.classList.add('reveal'); io.observe(el); });
    }

    // 阅读进度条（文章页存在 .read-progress 才启用）
    var bar = document.querySelector('.read-progress');
    if (bar) {
        var ticking = false;
        var update = function () {
            var h = document.documentElement;
            var max = h.scrollHeight - h.clientHeight;
            bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
            ticking = false;
        };
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        update();
    }

    // 数字滚动：元素带 data-countup 时从 0 过渡到目标值
    window.wahlCountUp = function (el, target, digits) {
        if (reduced || !isFinite(target)) { el.textContent = fmtNum(target, digits); return; }
        var start = null, dur = 900, from = target * 0.86;
        function fmtNum(v, d) { return isFinite(v) ? v.toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '--'; }
        function step(ts) {
            if (!start) start = ts;
            var p = Math.min(1, (ts - start) / dur);
            var ease = 1 - Math.pow(1 - p, 3);
            el.textContent = fmtNum(from + (target - from) * ease, digits);
            if (p < 1) requestAnimationFrame(step);
        }
        el.setAttribute('data-counting', '1');
        requestAnimationFrame(step);
    };
})();
