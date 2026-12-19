"""Private tablet desk. No raw clipboard contents enter a trade request."""
import ctypes
from ctypes import wintypes
import json
import re
import threading
import time

from local_trade import Quota, lookup, fresh, signature

def clipboard(seq):
    user=ctypes.windll.user32
    kernel=ctypes.windll.kernel32
    stamp=user.GetClipboardSequenceNumber()
    if seq is None or stamp==seq or not user.IsClipboardFormatAvailable(13):
        return dict(seq=stamp)
    user.GetClipboardData.restype=wintypes.HANDLE
    kernel.GlobalLock.argtypes=[wintypes.HANDLE]
    kernel.GlobalLock.restype=ctypes.c_void_p
    kernel.GlobalUnlock.argtypes=[wintypes.HANDLE]
    kernel.GlobalSize.argtypes=[wintypes.HANDLE]
    kernel.GlobalSize.restype=ctypes.c_size_t
    if not user.OpenClipboard(None):
        return dict(seq=seq)
    try:
        h=user.GetClipboardData(13)
        if h and 0<kernel.GlobalSize(h)<=32000:
            ptr=kernel.GlobalLock(h)
            if ptr:
                try:
                    text=ctypes.wstring_at(ptr,kernel.GlobalSize(h)//2).split('\0')[0]
                    if (re.match(r"^(?:(?:Item Class|Clase de objeto): [^\r\n]+\r?\n)?(?:Rareza|Rarity): ", text)
                            and re.search(r"(?i)\b(?:tablilla|tablet)\b",text[:300]) and "--------" in text):
                        return dict(seq=stamp,text=text)
                finally:
                    kernel.GlobalUnlock(h)
    finally:
        user.CloseClipboard()
    return dict(seq=stamp)


def search(config, spec):
    if 'buy' in spec:
        index = spec['buy']
        if type(index) is not int or not 0 <= index < len(config['buys']):
            raise ValueError
        return config['buys'][index]
    kind, uses, stats = spec['kind'], spec['uses'], spec['mods']
    if kind not in config['types'].values() or type(uses) is not int or not 1 <= uses <= 100:
        raise ValueError
    if not isinstance(stats, list) or len(stats) > 3:
        raise ValueError
    filters = []
    for key, value in stats:
        if key not in config['mods'] or type(value) is not int or not -1000 <= value <= 1000:
            raise ValueError
        item = {'id': 'explicit.stat_' + key}
        if value:
            item['value'] = {'max' if value < 0 else 'min': value}
        filters.append(item)
    filters.append({'id':'pseudo.pseudo_number_of_uses_remaining','value':{'min':uses}})
    query = {'status':{'option':'securable'}, 'type':kind+' Tablet',
             'stats':[{'type':'and','filters':filters}]}
    if spec.get('rare'):
        query['filters'] = {'type_filters':{'filters':{'rarity':{'option':'rare'}}}}
    return query


class TabletDesk:
    def __init__(self, panel):
        self.panel = panel
        self.cache = {}
        self.lock = threading.Lock()

    def request(self, spec):
        if 'seq' in spec:
            return clipboard(spec['seq'])
        config = json.loads((self.panel.dist/'tablets.json').read_text('utf8'))
        query = search(config, spec)
        key = signature(query)
        if not self.lock.acquire(False):
            return {'wait': 4}
        try:
            now = time.time()
            self.cache = {k:v for k,v in self.cache.items() if fresh(v, now)}
            if key in self.cache:
                return self.cache[key]
            quota = Quota(self.panel.directory/'ritmo.json')
            delay = quota.next_time(now) - now
            if delay > 0:
                return {'wait': int(delay)+1}
            try:
                self.cache[key] = lookup(query, quota, threading.Event())
            except TimeoutError:
                return {'wait': 66}
            except (OSError, ValueError, KeyError):
                return {'error':'Trade2 no disponible. Comprueba el enlace.'}
            return self.cache[key]
        finally:
            self.lock.release()
