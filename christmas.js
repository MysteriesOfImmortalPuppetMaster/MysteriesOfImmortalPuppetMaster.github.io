/*
 * Seasonal Christmas theme.
 *
 * Turns itself on from November 30th through January 1st (visitor's local date)
 * and off again afterwards, so nothing has to be swapped by hand each year.
 *
 *   Homepage:      Christmas cover, string of lights + snow drift on the banner,
 *                  snowfall over the page.
 *   Chapter pages: string of lights above the header and a quiet snowy-hills
 *                  scene (christmas-bg.svg) behind the text column. No moving
 *                  snow there, so reading is undisturbed. Skipped when the reader
 *                  has picked their own background image.
 *
 * Preview outside the season with ?xmas=1 (sticks for the browser tab),
 * force it off with ?xmas=0.
 */
(function () {
    'use strict';

    // Where this file lives, so assets resolve from both / and /read/N/.
    var SCRIPT_URL = (document.currentScript && document.currentScript.src) || location.href;

    var FIRST_NOVEMBER_DAY = 30;       // season runs Nov <this day> ..
    var LAST_JANUARY_DAY = 1;          //   .. Jan <this day>
    var PREVIEW_KEY = 'xmasPreview';   // sessionStorage: '1' | '0'

    // ---- Season gate -------------------------------------------------------

    function previewOverride() {
        try {
            var q = new URLSearchParams(location.search).get('xmas');
            if (q === '1' || q === '0') sessionStorage.setItem(PREVIEW_KEY, q);
            return sessionStorage.getItem(PREVIEW_KEY);
        } catch (e) {
            return null;
        }
    }

    function inSeason(d) {
        var m = d.getMonth() + 1, day = d.getDate();
        return m === 12 ||
            (m === 11 && day >= FIRST_NOVEMBER_DAY) ||
            (m === 1 && day <= LAST_JANUARY_DAY);
    }

    var override = previewOverride();
    var now = new Date();
    if (override === '0' || (override !== '1' && !inSeason(now))) return;

    var root = document.documentElement;
    root.classList.add('xmas');

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- Styles ------------------------------------------------------------

    var CSS = [
        /* Hide the regular cover until the festive one has loaded (no flash). */
        'html.xmas .book-cover img:not(.xmas-cover-ready){visibility:hidden}',

        /* String of lights */
        /* Glow is a soft gradient drawn inside each SVG; only opacity animates,
           so there are no filter boxes or clipped edges while blinking. */
        '.xmas-garland{display:flex;height:40px;overflow:hidden;pointer-events:none;line-height:0}',
        '.book-info-container>.xmas-garland{position:absolute;top:0;left:0;right:0;z-index:2}',
        '.container>.xmas-garland{position:relative;margin-bottom:-14px}',
        '.xmas-garland svg{flex:0 0 64px;width:64px;height:40px;display:block}',
        '.xmas-garland .xmas-halo{animation:xmas-halo 2.6s ease-in-out infinite;animation-delay:var(--d)}',
        '.xmas-garland .xmas-bulb{animation:xmas-bulb 2.6s ease-in-out infinite;animation-delay:var(--d)}',
        '@keyframes xmas-halo{0%,100%{opacity:.25}50%{opacity:.9}}',
        '@keyframes xmas-bulb{0%,100%{opacity:.65}50%{opacity:1}}',

        /* Snow drift resting on the bottom edge of the homepage banner */
        '.book-info-container>.xmas-drift{position:absolute;left:0;right:0;bottom:0;width:100%;height:14px;z-index:2;pointer-events:none}',

        /* Snowfall canvas */
        '.xmas-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:999}',

        /* Chapter-page background. A fixed layer at z-index -1 sits above the
           body background but below the text column, and is unaffected by the
           inline background-image template.js sets on <body>. */
        '.xmas-bg{position:fixed;inset:0;z-index:-1;pointer-events:none;',
        /* Scene sits on the bottom edge; never narrower than 1400px so the
           hills keep their shape and the pines land in the side margins. */
        '  background:url("' + new URL('christmas-bg.svg', SCRIPT_URL).href + '") center bottom/max(100%,1400px) auto no-repeat}',
        'body.light-mode .xmas-bg{filter:brightness(.55) saturate(1.6)}',

        '@media (prefers-reduced-motion:reduce){.xmas-garland .xmas-halo,.xmas-garland .xmas-bulb{animation:none}}'
    ].join('\n');

    var style = document.createElement('style');
    style.id = 'xmas-style';
    style.textContent = CSS;
    (document.head || root).appendChild(style);

    // ---- SVG helpers -------------------------------------------------------

    var SVG_NS = 'http://www.w3.org/2000/svg';

    // ---- String of lights --------------------------------------------------

    var BULB_COLORS = ['#ff5a5a', '#ffd257', '#45d98a', '#58b9ff', '#ff9d4a'];
    var SEGMENT = 64;
    var haloCount = 0;

    function makeSegment(i) {
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 64 40');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        var color = BULB_COLORS[i % BULB_COLORS.length];
        var gid = 'xmas-halo-' + (++haloCount);
        svg.style.setProperty('--d', (-((i * 0.83) % 2.6)).toFixed(2) + 's');
        // The halo fades to fully transparent well inside the SVG's box,
        // so no edge of it is ever visible.
        svg.innerHTML =
            '<defs><radialGradient id="' + gid + '">' +
            '<stop offset="0" stop-color="' + color + '" stop-opacity=".7"/>' +
            '<stop offset=".45" stop-color="' + color + '" stop-opacity=".28"/>' +
            '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/>' +
            '</radialGradient></defs>' +
            '<circle class="xmas-halo" cx="32" cy="19.5" r="14" fill="url(#' + gid + ')"/>' +
            '<path d="M0 3Q32 15 64 3" fill="none" stroke="#8fa08c" stroke-width="1.8"/>' +
            '<rect x="28.8" y="8" width="6.4" height="5" rx="1" fill="#9aa5b1"/>' +
            '<g class="xmas-bulb">' +
            '<ellipse cx="32" cy="19.2" rx="5" ry="7" fill="' + color + '"/>' +
            '<ellipse cx="30.2" cy="16.4" rx="1.3" ry="2.4" fill="#fff" opacity=".6"/>' +
            '</g>';
        return svg;
    }

    function makeGarland() {
        var el = document.createElement('div');
        el.className = 'xmas-garland';
        el.setAttribute('aria-hidden', 'true');

        function fill() {
            var needed = Math.ceil((el.clientWidth || window.innerWidth) / SEGMENT) + 1;
            while (el.children.length < needed) el.appendChild(makeSegment(el.children.length));
            while (el.children.length > needed) el.removeChild(el.lastChild);
        }

        if (window.ResizeObserver) new ResizeObserver(fill).observe(el);
        else window.addEventListener('resize', fill);
        requestAnimationFrame(fill);
        return el;
    }

    function makeDrift() {
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'xmas-drift');
        svg.setAttribute('viewBox', '0 0 400 20');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.innerHTML =
            '<path d="M0 20V12Q22 4 48 10T98 9T152 11T206 7T262 11T316 8T372 10T400 8V20Z" fill="#eef4ff" opacity=".92"/>' +
            '<path d="M0 20V16Q30 11 64 15T130 14T200 16T270 13T340 15T400 14V20Z" fill="#ffffff"/>';
        return svg;
    }


    // ---- Snowfall ----------------------------------------------------------

    function Snow() {
        var canvas = document.createElement('canvas');
        canvas.className = 'xmas-snow';
        canvas.setAttribute('aria-hidden', 'true');
        var ctx = canvas.getContext('2d');
        var flakes = [], w = 0, h = 0, dpr = 1, raf = 0, last = 0, running = false, t = 0;

        function targetCount() {
            var area = w * h;
            return Math.min(w < 600 ? 55 : 110, Math.round(area / 11000));
        }

        function newFlake(anywhere) {
            var r = 0.8 + Math.pow(Math.random(), 2.2) * 2.6;
            return {
                x: Math.random() * w,
                y: anywhere ? Math.random() * h : -5 - Math.random() * 40,
                r: r,
                vy: 18 + r * 13 + Math.random() * 10,
                amp: 8 + Math.random() * 22,
                freq: 0.3 + Math.random() * 0.6,
                phase: Math.random() * Math.PI * 2,
                a: 0.45 + Math.random() * 0.5
            };
        }

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var n = targetCount();
            while (flakes.length < n) flakes.push(newFlake(true));
            if (flakes.length > n) flakes.length = n;
        }

        function frame(ts) {
            if (!running) return;
            var dt = last ? Math.min((ts - last) / 1000, 0.05) : 0.016;
            last = ts;
            t += dt;
            var wind = Math.sin(t * 0.11) * 14 + Math.sin(t * 0.37) * 6;

            ctx.clearRect(0, 0, w, h);
            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                f.y += f.vy * dt;
                f.phase += f.freq * dt;
                f.x += (wind * (0.4 + f.r / 4) + Math.cos(f.phase) * f.amp * f.freq) * dt;
                if (f.y - f.r > h) { flakes[i] = newFlake(false); continue; }
                if (f.x < -10) f.x += w + 20;
                else if (f.x > w + 10) f.x -= w + 20;
                ctx.beginPath();
                ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
            raf = requestAnimationFrame(frame);
        }

        function start() {
            if (running || document.hidden) return;
            running = true;
            last = 0;
            raf = requestAnimationFrame(frame);
        }

        function stop() {
            running = false;
            cancelAnimationFrame(raf);
        }

        this.enable = function () {
            if (!canvas.parentNode) {
                document.body.appendChild(canvas);
                resize();
            }
            this.on = true;
            start();
        };

        var self = this;
        window.addEventListener('resize', function () { if (canvas.parentNode) resize(); });
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) stop();
            else if (self.on) start();
        });
    }

    function snowWanted() {
        return !reduceMotion;
    }

    // ---- Page wiring -------------------------------------------------------

    function setupHomepage(banner) {
        var img = banner.querySelector('.book-cover img');
        if (img) {
            var reveal = function () { img.classList.add('xmas-cover-ready'); };
            if (/cover50\.webp(\?|$)/.test(img.getAttribute('src') || '')) {
                img.addEventListener('load', reveal, { once: true });
                img.addEventListener('error', function () {
                    img.src = 'cover50.webp';
                    reveal();
                }, { once: true });
                img.src = img.getAttribute('src').replace('cover50.webp', 'cover50_ChristmasEdition.webp');
                setTimeout(reveal, 2500); // never leave the cover hidden on a slow connection
            } else {
                reveal();
            }
        }

        banner.insertBefore(makeGarland(), banner.firstChild);
        banner.appendChild(makeDrift());

        var snow = new Snow();
        if (snowWanted()) snow.enable();
    }

    function setupChapterPage(container) {
        container.insertBefore(makeGarland(), container.firstChild);
        var hasCustomBG = false;
        try { hasCustomBG = !!localStorage.getItem('customBG'); } catch (e) { /* storage blocked */ }
        if (hasCustomBG) return;
        var bg = document.createElement('div');
        bg.className = 'xmas-bg';
        bg.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(bg, document.body.firstChild);
    }

    function init() {
        var chapter = document.getElementById('chapterContent');
        if (chapter) {
            var container = chapter.closest('.container');
            if (container) setupChapterPage(container);
            return;
        }
        var banner = document.querySelector('.book-info-container');
        if (banner && document.getElementById('chaptersPanel')) setupHomepage(banner);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
