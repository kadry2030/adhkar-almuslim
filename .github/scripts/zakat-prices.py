#!/usr/bin/env python3
"""تحديث أسعار الزكاة: السعر العالمي للدهب والفضة (دولار للأونصة) + سعر الدولار
مقابل الجنيه المصري، والناتج بيتكتب في zakat-prices.json اللي الصفحة بتقراه.

لو أي رقم رجع برّه المدى المعقول، السكربت بيفشل ومابيكتبش الملف — عشان الصفحة
تفضل على آخر سعر صحيح بدل ما تعرض رقم غلط.
"""
import json
import sys
import urllib.request
import datetime
from email.utils import parsedate_to_datetime

OZ = 31.1034768  # جرام في الأونصة


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'azkarak-zakat-prices/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    gold = get('https://api.gold-api.com/price/XAU')
    silver = get('https://api.gold-api.com/price/XAG')
    fx = get('https://open.er-api.com/v6/latest/USD')

    gp = float(gold['price'])
    sp = float(silver['price'])
    rate = float(fx['rates']['EGP'])

    if not 500 <= gp <= 20000:
        sys.exit('سعر الدهب برّه المدى المعقول: %r' % gp)
    if not 5 <= sp <= 500:
        sys.exit('سعر الفضة برّه المدى المعقول: %r' % sp)
    if not 5 <= rate <= 200:
        sys.exit('سعر الدولار برّه المدى المعقول: %r' % rate)

    try:
        fxat = parsedate_to_datetime(fx['time_last_update_utc']).astimezone(
            datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except Exception:
        fxat = None

    out = {
        'updated_at': gold.get('updatedAt'),
        'gold': {
            'usd_per_oz': gp,
            'egp_per_g': round(gp / OZ * rate, 2),
            'source': 'api.gold-api.com',
            'quoted_at': gold.get('updatedAt'),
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
    print('gold %.2f EGP/g, silver %.2f EGP/g, USD %.4f' % (
        out['gold']['egp_per_g'], out['silver']['egp_per_g'], rate))


if __name__ == '__main__':
    main()
