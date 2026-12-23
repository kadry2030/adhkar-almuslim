#!/usr/bin/env python3
"""تحديث أسعار الزكاة: سعر جرام الدهب في السوق المصري (عيار 21 و24 و18) من
جولد بيليون، وسعر الفضة العالمي، وسعر الدولار مقابل الجنيه، والناتج بيتكتب في
zakat-prices.json اللي الصفحة بتقراه.

سعر الدهب هو اللي المستهلك بيدفعه للمحل (ask) مش سعر شراء المحل من الناس.

لو أي رقم رجع برّه المدى المعقول، السكربت بيفشل ومابيكتبش الملف — عشان الصفحة
تفضل على آخر سعر صحيح بدل ما تعرض رقم غلط.
"""
import json
import sys
import urllib.request
import datetime
from email.utils import parsedate_to_datetime

OZ = 31.1034768  # جرام في الأونصة
GOLD_SRC = 'https://goldbullioneg.com/wp-json/gbs/prices'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'azkarak-zakat-prices/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def gold_asks():
    """سعر بيع المستهلك (ask) لكل عيار من جولد بيليون."""
    rows = get(GOLD_SRC)
    out = {}
    for row in rows:
        desc = str(row.get('description', ''))
        for k in ('24', '21', '18'):
            if desc.strip() in ('عيار ' + k, 'عيار %s' % k):
                v = float(row.get('askValue') or 0)
                if v > 0:
                    out[k] = v
    return out


def main():
    asks = gold_asks()
    silver = get('https://api.gold-api.com/price/XAG')
    fx = get('https://open.er-api.com/v6/latest/USD')

    if not all(k in asks for k in ('24', '21', '18')):
        sys.exit('أسعار الدهب المصري ناقصة: %r' % asks)

    a24, a21, a18 = asks['24'], asks['21'], asks['18']
    if not 500 <= a21 <= 20000:
        sys.exit('سعر جرام 21 برّه المدى المعقول: %r' % a21)
    # العيارات لازم تكون على نفس النسبة تقريبًا (24/21 و18/21)
    if abs(a24 / a21 - 24 / 21) > 0.03 or abs(a18 / a21 - 18 / 21) > 0.03:
        sys.exit('نسب العيارات مش مظبوطة: 24=%r 21=%r 18=%r' % (a24, a21, a18))

    sp = float(silver['price'])
    rate = float(fx['rates']['EGP'])
    if not 5 <= sp <= 500:
        sys.exit('سعر الفضة برّه المدى المعقول: %r' % sp)
    if not 5 <= rate <= 200:
        sys.exit('سعر الدولار برّه المدى المعقول: %r' % rate)

    try:
        fxat = parsedate_to_datetime(fx['time_last_update_utc']).astimezone(
            datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except Exception:
        fxat = None

    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    out = {
        'updated_at': now,
        'gold': {
            'market': 'مصري',
            'source': 'goldbullioneg.com',
            'source_label': 'جولد بيليون',
            'karat': 21,
            'egp_per_g': a21,
            'ask': {'24': a24, '21': a21, '18': a18},
            'quoted_at': now,
        },
        'silver': {
            'usd_per_oz': sp,
            'egp_per_g': round(sp / OZ * rate, 2),
            'source': 'api.gold-api.com',
            'quoted_at': silver.get('updatedAt'),
        },
        'fx': {
            'usd_egp': rate,
            'source': 'open.er-api.com',
            'quoted_at': fxat,
        },
    }

    with open('zakat-prices.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('ok', out['gold']['egp_per_g'], out['silver']['egp_per_g'], out['fx']['usd_egp'])


if __name__ == '__main__':
    main()
