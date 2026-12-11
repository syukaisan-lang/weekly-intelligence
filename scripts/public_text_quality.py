"""Public HTML decoding and conservative repair of cached Japanese mojibake."""
from __future__ import annotations
import re

CONTROL = re.compile(r'[\x80-\x9f]')
JAPANESE = re.compile(r'[\u3040-\u30ff\u3400-\u9fff]')

def corrupt(text):
    text = str(text or '')
    return len(CONTROL.findall(text)) >= max(2, len(text)//100) or text.count('\ufffd') >= max(3, len(text)//50)

def recover_japanese(text):
    if not corrupt(text):
        return text
    # The observed failure was Shift-JIS bytes decoded as ISO-8859-1.
    # Do not guess arbitrary encodings or replace intact Japanese text.
    for original in ('latin1', 'cp1252'):
        try:
            raw = text.encode(original)
            repaired = raw.decode('cp932', errors='replace')
        except (UnicodeError, AttributeError):
            continue
        if (repaired.count('\ufffd') <= 1 and not corrupt(repaired)
                and len(JAPANESE.findall(repaired)) >= max(8, len(repaired)//4)):
            return repaired
    return ''

def html_soup(response, parser):
    # Pass bytes so BeautifulSoup can use the document's charset instead of
    # requests' ISO-8859-1 fallback for an unspecified text/html charset.
    raw = getattr(response, 'content', None)
    encoding = getattr(response, 'encoding', None)
    if raw is None:
        return parser(response.text, 'html.parser')
    if encoding and encoding.lower() not in ('iso-8859-1', 'latin-1', 'latin1'):
        return parser(raw, 'html.parser', from_encoding=encoding)
    return parser(raw, 'html.parser')

def repair_cached(rows):
    counts = {'corrupt': 0, 'recovered': 0, 'needs_refetch': 0}
    for a in rows:
        old = a.get('content_excerpt') or ''
        if not corrupt(old):
            continue
        counts['corrupt'] += 1
        body = recover_japanese(old)
        a['content_excerpt'] = body
        a['content_checked'] = bool(body)
        a['content_completeness'] = 'unknown'
        a['content_completeness_reason'] = 'recovered_cached_encoding' if body else 'invalid_cached_encoding'
        a['content_char_count'] = len(''.join(body.split()))
        # Previous attempts and semantic review are not evidence for changed text.
        for key in ('free_public_retry_next_at', 'free_public_retry_at', 'semantic_deep_read_attempted_at', 'priority_review'):
            a.pop(key, None)
        counts['recovered' if body else 'needs_refetch'] += 1
    return counts

def public_body(soup):
    """Prefer the actual article container; avoid broad page furniture when possible."""
    for element in soup(['script','style','nav','header','footer','aside']):
        element.decompose()
    selectors = ('.cmsBodyBoxInner', '.article-body', '.articleBody', '.article-body__content',
                 '.article__body', '#article-body', '#cmsBody', '.entry-content',
                 '[itemprop="articleBody"]', 'article', 'main', '.article')
    chunks = []
    for selector in selectors:
        nodes = soup.select(selector)
        if nodes:
            chunks = [n.get_text(' ', strip=True) for n in nodes]
            if len(' '.join(chunks)) >= 160:
                break
    return ' '.join(dict.fromkeys(chunks))

def paginated(soup):
    title = getattr(soup, 'title', None)
    return bool(title and re.search(r'\b\d+\s*/\s*[2-9]\d*\s*ページ', title.get_text(' ',strip=True)))
