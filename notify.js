/* تنبيهات الأذكار — بيتحمّل OneSignal بس لما الزائر يفتح لوحة التنبيهات،
   ومش بيتحمّل خالص لباقي الزوار. الاختيارات بتتحفظ في المتصفح وبتتسجل على
   الاشتراك نفسه كـtags (adhkar_morning / adhkar_evening / adhkar_sleep) عشان
   كل تنبيه يروح بس للناس اللي طلبته. */
(function () {
    'use strict';

    var APP_ID = '4e4ea5e4-94da-441e-bc2f-d4cb1fdd76bb';
    var CATS = ['morning', 'evening', 'sleep'];
    var KEY = 'adhkar.notify';
    var sdk = null, loading = null;

    function prefs() {
        var out = {};
        CATS.forEach(function (c) { out[c] = false; });
        try {
            var raw = window.localStorage.getItem(KEY);
            if (raw) {
                var p = JSON.parse(raw);
                CATS.forEach(function (c) { out[c] = p[c] === true; });
            }
        } catch (e) {}
        return out;
    }

    function save(p) {
        try { window.localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
    }

    function tagOf(cat) { return 'adhkar_' + cat; }

    function sync() {
        if (!sdk) return Promise.resolve();
        var p = prefs();
        return Promise.all(CATS.map(function (c) {
            try { return sdk.User.addTag(tagOf(c), p[c] ? '1' : '0'); } catch (e) { return null; }
        })).catch(function () {});
    }

    function ensureSdk() {
        if (sdk) return Promise.resolve(sdk);
        if (loading) return loading;
        loading = new Promise(function (resolve, reject) {
            var done = false;
            var tag = document.createElement('script');
            tag.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
            tag.defer = true;
            tag.onerror = function () { if (!done) { done = true; reject(new Error('sdk')); } };
            document.head.appendChild(tag);

            window.OneSignalDeferred = window.OneSignalDeferred || [];
            window.OneSignalDeferred.push(async function (OneSignal) {
                try {
                    await OneSignal.init({
                        appId: APP_ID,
                        serviceWorkerPath: 'push/onesignal/OneSignalSDKWorker.js',
                        serviceWorkerParam: { scope: '/push/onesignal/' },
                        allowLocalhostAsSecureOrigin: false
                    });
                    sdk = OneSignal;
                    await sync();
                    if (!done) { done = true; resolve(OneSignal); }
                } catch (e) {
                    if (!done) { done = true; reject(e); }
                }
            });
        });
        return loading;
    }

    function set(cat, on) {
        var p = prefs();
        p[cat] = on === true;
        save(p);

        if (!p[cat]) {
            return sync().then(function () { return { ok: true }; });
        }

        return ensureSdk().then(function (OneSignal) {
            if (!OneSignal.Notifications || !OneSignal.Notifications.isPushSupported || !OneSignal.Notifications.isPushSupported()) {
                p[cat] = false; save(p);
                return { ok: false, reason: 'unsupported' };
            }
            var ask = OneSignal.Notifications.permission
                ? Promise.resolve(true)
                : OneSignal.Notifications.requestPermission();
            return Promise.resolve(ask).then(function (granted) {
                if (!granted) {
                    p[cat] = false; save(p);
                    var blocked = false;
                    try { blocked = window.Notification && window.Notification.permission === 'denied'; } catch (e) {}
                    return { ok: false, reason: blocked ? 'denied' : 'dismissed' };
                }
                var opt = (OneSignal.User.PushSubscription.optedIn)
                    ? Promise.resolve()
                    : OneSignal.User.PushSubscription.optIn();
                return Promise.resolve(opt)
                    .then(function () { return OneSignal.User.addTag(tagOf(cat), '1'); })
                    .then(function () { return { ok: true }; });
            });
        }).catch(function () {
            p[cat] = false; save(p);
            return { ok: false, reason: 'error' };
        });
    }

    window.AdhkarNotify = {
        prefs: prefs,
        set: set,
        warm: function () { ensureSdk().catch(function () {}); }
    };
})();
