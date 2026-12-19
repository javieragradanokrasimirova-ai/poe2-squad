import json
from pathlib import Path
import unittest
from local_tablets import search


class TabletTest(unittest.TestCase):
    def test_allowed_searches(self):
        config = json.loads((Path(__file__).resolve().parents[1]/'web/public/tablets.json').read_text('utf8'))
        for i in range(3):
            self.assertEqual(search(config, {'buy':i}), config['buys'][i])
        data = dict(kind='Ritual', uses=10, mods=[['120737942',2]], rare=True)
        filters = search(config, data)['stats'][0]['filters']
        self.assertEqual(filters, [{'id':'explicit.stat_120737942','value':{'min':2}},
                                   {'id':'pseudo.pseudo_number_of_uses_remaining','value':{'min':10}}])
        for bad in [dict(uses=0),dict(kind='Other'),dict(mods=[['invalid',1]]),dict(buy=-1)]:
            with self.assertRaises(ValueError):
                search(config, {**data,**bad})
