/* أذكار المسلم — الشاشات الجديدة: القرآن، المسبحة، مواقيت الصلاة.
   ملف مستقل؛ site.js بينده AdhkarExtras.render(route, el) لما المسار يبقى واحد منهم.
   الشاشة الأولى (index) مابتتلمسش: الشاشات دي بتترسم في <main id="extra"> لوحدها. */
(function () {
    'use strict';

    var AR = '٠١٢٣٤٥٦٧٨٩';
    function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function lsGet(k, d) {
        try { var v = window.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    }
    function lsSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

    var BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    var BOOK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M8 7h7M8 11h5"/></svg>';

    var state = {
        route: '/', el: null,
        scrollT: null, timer: null, wired: false
    };

    /* ================= المسبحة ================= */

    var TASBEEH = [
        'سُبْحَانَ اللَّهِ',
        'الْحَمْدُ لِلَّهِ',
        'اللَّهُ أَكْبَرُ',
        'لَا إِلَٰهَ إِلَّا اللَّهُ',
        'أَسْتَغْفِرُ اللَّهَ',
        'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
        'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ'
    ];
    var GOALS = [33, 99, 100];
    var TAS_KEY = 'adhkar.tasbih';

    function tasState() {
        var s = lsGet(TAS_KEY, null);
        if (!s || typeof s !== 'object') s = {};
        if (typeof s.i !== 'number' || !TASBEEH[s.i]) s.i = 0;
        if (typeof s.c !== 'number' || s.c < 0) s.c = 0;
        if (GOALS.indexOf(s.g) === -1) s.g = 33;
        if (typeof s.total !== 'number') s.total = 0;
        var day = new Date().toISOString().slice(0, 10);
        if (s.day !== day) { s.day = day; s.total = 0; }
        return s;
    }
    function tasSave(s) { lsSet(TAS_KEY, s); }

    var tasSound = null;
    function tasBeep(done) {
        try { if (window.localStorage.getItem('adhkar.sound') === 'off') return; } catch (e) {}
        try {
            if (!tasSound) tasSound = new Audio(done ? 'done.wav' : 'tap.wav');
            tasSound.currentTime = 0;
            var p = tasSound.play();
            if (p && p.catch) p.catch(function () {});
        } catch (e) {}
    }

    function tasbihView() {
        var s = tasState();
        var circ = 2 * Math.PI * 45;
        var html = '<div class="vhead"><h2>المسبحة</h2><span class="vmeta">اضغط في أي حتة في الدايرة</span></div>' +
            '<div class="tas-wrap">' +
            '<div class="tas-chips">';
        TASBEEH.forEach(function (t, i) {
            html += '<button type="button" class="chip' + (i === s.i ? ' on' : '') + '" data-tas="' + i + '">' + esc(t) + '</button>';
        });
        html += '</div>' +
            '<p class="tas-dhikr" id="tas-dhikr">' + esc(TASBEEH[s.i]) + '</p>' +
            '<button class="tas-btn" type="button" id="tas-btn" aria-label="عدّ التسبيح">' +
            '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle class="trk" cx="50" cy="50" r="45"></circle>' +
            '<circle class="val" cx="50" cy="50" r="45" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + circ.toFixed(1) + '"></circle>' +
            '</svg>' +
            '<span class="tas-count" id="tas-count">0</span>' +
            '<span class="tas-sub" id="tas-sub">من ' + s.g + '</span>' +
            '</button>' +
            '<div class="tas-row"><span class="tas-goal">الهدف</span>';
        GOALS.forEach(function (g) {
            html += '<button type="button" class="chip' + (g === s.g ? ' on' : '') + '" data-goal="' + g + '">' + g + '</button>';
        });
        html += '</div>' +
            '<div class="tas-row"><button class="tas-reset" type="button" data-tas-act="reset">تصفير</button></div>' +
            '<p class="tas-total" id="tas-total"></p>' +
            '</div>';
        return html;
    }

    function paintTas(justDone) {
        var s = tasState();
        var el = state.el;
        if (!el) return;
        var count = el.querySelector('#tas-count');
        var sub = el.querySelector('#tas-sub');
        var total = el.querySelector('#tas-total');
        var btn = el.querySelector('#tas-btn');
        var ring = el.querySelector('.tas-btn svg.ring .val');
        var circ = 2 * Math.PI * 45;
        var shown = s.c > s.g ? s.g : s.c;
        if (count) count.textContent = s.c;
        if (sub) sub.textContent = 'من ' + s.g;
        if (total) total.textContent = s.total ? 'إجمالي النهاردة: ' + s.total + ' تسبيحة' : '';
        if (ring) ring.setAttribute('stroke-dashoffset', String(circ * (1 - shown / s.g)));
        if (btn) btn.classList.toggle('done', s.c >= s.g);
        if (justDone && navigator.vibrate) { try { navigator.vibrate([24, 60, 24]); } catch (e) {} }
    }

    function tasTap() {
        var s = tasState();
        s.c += 1;
        s.total += 1;
        tasSave(s);
        var done = s.c === s.g;
        tasBeep(done);
        if (!done && navigator.vibrate) { try { navigator.vibrate(9); } catch (e) {} }
        paintTas(done);
    }

    /* ================= مواقيت الصلاة ================= */

    var CITY = { name: 'الإسكندرية', lat: 31.2001, lon: 29.9187, tz: 'Africa/Cairo', method: 5 };
    var PRAY_KEY = 'adhkar.prayer.v1';
    var PRAYERS = [
        ['fajr', 'الفجر'],
        ['dhuhr', 'الظهر'],
        ['asr', 'العصر'],
        ['maghrib', 'المغرب'],
        ['isha', 'العشاء']
    ];
    var pray = { cache: null, error: null, loading: false };

    function cairoNow() {
        var now = new Date();
        var parts;
        try {
            parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: CITY.tz, year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).formatToParts(now);
        } catch (e) {
            return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), secs: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() };
        }
        var o = {};
        parts.forEach(function (p) { o[p.type] = p.value; });
        var hh = parseInt(o.hour, 10) % 24;
        return {
            y: parseInt(o.year, 10), m: parseInt(o.month, 10), d: parseInt(o.day, 10),
            secs: hh * 3600 + parseInt(o.minute, 10) * 60 + parseInt(o.second, 10)
        };
    }

    function hhmm(t) {
        var m = String(t).match(/(\d{1,2}):(\d{2})/);
        return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null;
    }
    function fmt12(minutes) {
        if (minutes == null) return '—';
        var h = Math.floor(minutes / 60) % 24, m = minutes % 60;
        var suffix = h < 12 ? 'ص' : 'م';
        var h12 = h % 12; if (h12 === 0) h12 = 12;
        return h12 + ':' + (m < 10 ? '0' + m : m) + ' ' + suffix;
    }
    function pad2(n) { return n < 10 ? '0' + n : String(n); }

    function monthUrl(y, m) {
        return 'https://api.aladhan.com/v1/calendar/' + y + '/' + m +
            '?latitude=' + CITY.lat + '&longitude=' + CITY.lon +
            '&method=' + CITY.method + '&timezonestring=' + encodeURIComponent(CITY.tz);
    }

    function readPrayCache() {
        var c = lsGet(PRAY_KEY, null);
        if (c && c.y && c.m && c.days) return c;
        return null;
    }

    function fetchMonth(y, m, done) {
        pray.loading = true;
        var xhr = new XMLHttpRequest();
        xhr.open('GET', monthUrl(y, m), true);
        xhr.timeout = 12000;
        xhr.onload = function () {
            pray.loading = false;
            var j = null;
            try { j = JSON.parse(xhr.responseText); } catch (e) { j = null; }
            if (!j || !j.data || !j.data.length) { pray.error = 'تعذّر تحميل المواقيت'; return done(null); }
            var days = {};
            j.data.forEach(function (row) {
                var g = row.date && row.date.gregorian ? row.date.gregorian.date : '';
                var dd = parseInt(String(g).split('-')[0], 10);
                if (!dd) return;
                var t = row.timings || {};
                days[dd] = {
                    fajr: hhmm(t.Fajr), sunrise: hhmm(t.Sunrise), dhuhr: hhmm(t.Dhuhr),
                    asr: hhmm(t.Asr), maghrib: hhmm(t.Maghrib), isha: hhmm(t.Isha),
                    hijri: row.date && row.date.hijri ? row.date.hijri.day + ' ' + row.date.hijri.month.ar + ' ' + row.date.hijri.year : ''
                };
            });
            var c = { y: y, m: m, days: days, at: Date.now() };
            lsSet(PRAY_KEY, c);
            pray.error = null;
            done(c);
        };
        xhr.onerror = xhr.ontimeout = function () {
            pray.loading = false;
            pray.error = 'مفيش اتصال بالإنترنت';
            done(null);
        };
        xhr.send();
    }

    function dayOf(cache, y, m, d) {
        if (!cache || cache.y !== y || cache.m !== m) return null;
        return cache.days[d] || null;
    }

    function nextPrayer(cache, now) {
        var today = dayOf(cache, now.y, now.m, now.d);
        if (!today) return null;
        for (var i = 0; i < PRAYERS.length; i++) {
            var t = today[PRAYERS[i][0]];
            if (t != null && t * 60 > now.secs) {
                return { key: PRAYERS[i][0], name: PRAYERS[i][1], at: t, left: t * 60 - now.secs, tomorrow: false };
            }
        }
        var tomorrow = now.d + 1;
        var td = dayOf(cache, now.y, now.m, tomorrow);
        if (!td) {
            var nextMonth = new Date(Date.UTC(now.y, now.m, 1));
            td = dayOf(cache, nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 1);
        }
        var fajr = td ? td.fajr : today.fajr;
        return { key: 'fajr', name: 'الفجر', at: fajr, left: (fajr + 1440) * 60 - now.secs, tomorrow: true };
    }

    function countdown(secs) {
        if (secs == null || secs < 0) secs = 0;
        var h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
        if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
        return m + ':' + pad2(s);
    }

    function prayerShell() {
        return '<div class="vhead"><h2>مواقيت الصلاة</h2><span class="vmeta">' + esc(CITY.name) + '</span></div>' +
            '<div id="pray-body"><div class="qloading">جارٍ تحميل المواقيت…</div></div>';
    }

    function renderPrayerBody() {
        var body = state.el && state.el.querySelector('#pray-body');
        if (!body) return;
        var cache = pray.cache || readPrayCache();
        var now = cairoNow();
        var today = dayOf(cache, now.y, now.m, now.d);
        if (!today) {
            body.innerHTML = '<div class="qloading">' + (pray.loading ? 'جارٍ تحميل المواقيت…' : 'مش قادر أجيب مواقيت النهاردة') + '</div>' +
                '<div class="pray-meta" style="justify-content:center"><button type="button" data-pray="refresh">حاول تاني</button></div>';
            return;
        }
        var np = nextPrayer(cache, now);
        var html = '';
        if (np) {
            html += '<div class="pray-next">' +
                '<div class="k">' + (np.tomorrow ? 'الصلاة الجاية (بكرة)' : 'الصلاة الجاية') + '</div>' +
                '<div class="name">' + esc(np.name) + '</div>' +
                '<div class="time">' + fmt12(np.at) + '</div>' +
                '<div class="left">باقي <strong id="pray-left">' + countdown(np.left) + '</strong></div>' +
                '</div>';
        }
        html += '<div class="pray-list">';
        PRAYERS.forEach(function (p) {
            var t = today[p[0]];
            var isNow = np && np.key === p[0] && !np.tomorrow;
            var past = t != null && t * 60 <= now.secs && !isNow;
            html += '<div class="pray-row' + (isNow ? ' now' : '') + (past ? ' past' : '') + '">' +
                '<span class="dot"></span><span class="pn">' + p[1] + '</span>' +
                '<span class="pt">' + fmt12(t) + '</span></div>';
        });
        html += '</div>';
        html += '<p class="pray-sub">' +
            (today.hijri ? esc(today.hijri) + ' هـ' : '') +
            '<span class="sep">·</span>الشروق ' + fmt12(today.sunrise) +
            '</p>' +
            '<p class="pray-src">' + esc(CITY.name) + ' — توقيت القاهرة' +
            '<span class="sep">·</span><button type="button" data-pray="refresh">تحديث المواقيت</button></p>';
        if (pray.error && cache) {
            html += '<p class="pray-warn">' + esc(pray.error) + ' — المواقيت المعروضة محفوظة من آخر تحديث' +
                (cache.at ? ' (' + esc(new Date(cache.at).toLocaleString('ar-EG', { timeZone: CITY.tz })) + ')' : '') + '.</p>';
        }
        html += '<p class="qsrc">طريقة الحساب: الهيئة المصرية العامة للمساحة، من ' +
            '<a href="https://aladhan.com" target="_blank" rel="noopener noreferrer">Aladhan</a>.</p>';
        body.innerHTML = html;
    }

    function tickPrayer() {
        if (state.route !== '/prayer') return;
        var el = state.el && state.el.querySelector('#pray-left');
        if (!el) return;
        var now = cairoNow();
        var np = nextPrayer(pray.cache || readPrayCache(), now);
        if (!np) { renderPrayerBody(); return; }
        if (np.left <= 0) { renderPrayerBody(); return; }
        el.textContent = countdown(np.left);
        var row = state.el.querySelector('.pray-row.now');
        if (np.tomorrow && row) renderPrayerBody();
    }

    function loadPrayer(force) {
        var now = cairoNow();
        var cached = readPrayCache();
        pray.cache = cached;
        if (cached && !force) {
            var fresh = cached.y === now.y && cached.m === now.m && (Date.now() - (cached.at || 0) < 3 * 864e5);
            if (fresh) return;
        }
        fetchMonth(now.y, now.m, function (c) {
            if (c) pray.cache = c;
            renderPrayerBody();
        });
    }

    /* ================= التوجيه والأحداث ================= */

    function render(route, el) {
        if (!el) return;
        state.el = el;
        state.route = route;
        if (state.timer) { window.clearInterval(state.timer); state.timer = null; }
        if (!state.wired) {
            state.wired = true;
            el.addEventListener('click', onClick);
        }

        if (route === '/tasbih') {
            el.innerHTML = tasbihView();
            paintTas(false);
            return;
        }
        if (route === '/prayer') {
            el.innerHTML = prayerShell();
            renderPrayerBody();
            loadPrayer(false);
            state.timer = window.setInterval(tickPrayer, 1000);
            return;
        }

        el.innerHTML = '';
    }

    function onClick(e) {
        var t = e.target;
        if (!t.closest) return;

        var tap = t.closest('#tas-btn');
        if (tap) { e.preventDefault(); e.stopPropagation(); tasTap(); return; }

        var goal = t.closest('[data-goal]');
        if (goal) {
            e.preventDefault(); e.stopPropagation();
            var s = tasState();
            s.g = parseInt(goal.getAttribute('data-goal'), 10) || 33;
            tasSave(s);
            var chips = state.el.querySelectorAll('[data-goal]');
            Array.prototype.forEach.call(chips, function (c) { c.classList.toggle('on', c === goal); });
            paintTas(false);
            return;
        }

        var pick = t.closest('[data-tas]');
        if (pick) {
            e.preventDefault(); e.stopPropagation();
            var st = tasState();
            st.i = parseInt(pick.getAttribute('data-tas'), 10) || 0;
            st.c = 0;
            tasSave(st);
            var list = state.el.querySelectorAll('[data-tas]');
            Array.prototype.forEach.call(list, function (c) { c.classList.toggle('on', c === pick); });
            var label = state.el.querySelector('#tas-dhikr');
            if (label) label.textContent = TASBEEH[st.i];
            paintTas(false);
            return;
        }

        var reset = t.closest('[data-tas-act="reset"]');
        if (reset) {
            e.preventDefault(); e.stopPropagation();
            var r = tasState();
            r.c = 0;
            tasSave(r);
            paintTas(false);
            return;
        }

        var refresh = t.closest('[data-pray="refresh"]');
        if (refresh) {
            e.preventDefault(); e.stopPropagation();
            pray.error = null;
            loadPrayer(true);
            renderPrayerBody();
            return;
        }
    }

    window.AdhkarExtras = {
        render: render,
        isExtra: function (route) {
            return route === '/tasbih' || route === '/prayer';
        }
    };
})();
