import unittest
from datetime import datetime, timezone
from public_text_quality import corrupt, recover_japanese, repair_cached, html_soup
from weekly_lifecycle import source_yield, source_mode

class TextQualityTest(unittest.TestCase):
    def test_japanese_mojibake(self):
        text='企業のマーケティングと購買率を比較する。'
        broken=text.encode('cp932').decode('latin1')
        self.assertTrue(corrupt(broken))
        self.assertEqual(recover_japanese(broken),text)
        a={'content_excerpt':broken,'content_completeness':'full','content_checked':True,'free_public_retry_next_at':'future'}
        self.assertEqual(repair_cached([a])['recovered'],1)
        self.assertEqual(a['content_excerpt'],text)
        self.assertEqual(a['content_completeness'],'unknown')
        self.assertNotIn('free_public_retry_next_at',a)

    def test_invalid_body_is_not_full(self):
        a={'content_excerpt':'\x81\x81\x81','content_completeness':'full','content_checked':True}
        self.assertEqual(repair_cached([a])['needs_refetch'],1)
        self.assertFalse(a['content_checked'])
        self.assertEqual(a['content_completeness'],'unknown')

    def test_html_parser_respects_bytes_and_charset(self):
        from types import SimpleNamespace
        calls=[]
        def parser(*args,**kwargs):
            calls.append((args,kwargs));return 'parsed'
        raw='日本語'.encode('cp932')
        self.assertEqual(html_soup(SimpleNamespace(content=raw,encoding='ISO-8859-1'),parser),'parsed')
        self.assertEqual(calls[0][0][0],raw)
        self.assertNotIn('from_encoding',calls[0][1])
        html_soup(SimpleNamespace(content=raw,encoding='shift_jis'),parser)
        self.assertEqual(calls[1][1]['from_encoding'],'shift_jis')

    def test_unlabeled_is_neutral(self):
        rows=[{'id':str(i),'source':'test','grade':'C','published':datetime.now(timezone.utc).isoformat()} for i in range(80)]
        r=source_yield(rows,{})['test']
        self.assertEqual(r['pass_count'],0)
        self.assertEqual(source_mode(r),'active')

if __name__=='__main__': unittest.main()
