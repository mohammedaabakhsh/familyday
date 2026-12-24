"""Refresh the resort's Google review count without changing its design or rating."""
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen
import argparse
import gzip
import json
import os
import re
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / 'docs/review-rating-source-v151.json'
MAX_BYTES = 8 * 1024 * 1024


class BinaryPlaceResponse(ValueError):
    """Maps returned a binary preview rather than public JSON."""


class PlaceLinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get('href', '')
        if tag == 'link' and urlsplit(href).path == '/maps/preview/place':
            self.links.append(href)


def get_text(url):
    request = Request(url, headers={
        'User-Agent': 'Mozilla/5.0',
        'Accept-Language': 'ar',
        'Accept': 'application/json' if urlsplit(url).path == '/maps/preview/place' else 'text/html',
        'Accept-Encoding': 'gzip',
        'Cache-Control': 'no-cache',
    })
    with urlopen(request, timeout=30) as response:
        if response.status != 200 or urlsplit(response.url).hostname != 'www.google.com':
            raise ValueError('Google Maps did not return the expected public place response')
        encoding = response.headers.get('Content-Encoding', 'identity').strip().lower()
        if encoding == 'gzip':
            with gzip.GzipFile(fileobj=response) as stream:
                body = stream.read(MAX_BYTES + 1)
        elif encoding == 'identity':
            body = response.read(MAX_BYTES + 1)
        else:
            raise ValueError(f'Unsupported Google Maps response encoding: {encoding}')
    if len(body) > MAX_BYTES:
        raise ValueError('Google Maps response exceeded the expected size')
    if response.headers.get('Content-Type', '').split(';')[0].lower() == 'application/octet-stream':
        raise BinaryPlaceResponse('Google Maps returned binary data instead of a text response')
    return body.decode('utf-8-sig')


def string_values(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from string_values(item)


def parse_place_response(body, place_id, phone):
    if body.startswith(")]}'"):
        body = body.split('\n', 1)[1]
    try:
        place = json.loads(body)[6]
        actual_id = place[78]
        rating = place[4][7]
        count = place[4][8]
        phones = list(string_values(place[178]))
    except (ValueError, IndexError, KeyError, TypeError) as error:
        raise ValueError('Google Maps place data has an unexpected structure') from error
    if actual_id != place_id:
        raise ValueError('Google Maps returned a different place')
    expected_phone = re.sub(r'\D', '', phone)
    if not any(re.sub(r'\D', '', number) == expected_phone for number in phones):
        raise ValueError('Google Maps phone does not match the verified resort')
    if type(count) is not int or not 1 <= count <= 10_000_000:
        raise ValueError('Google Maps did not return a valid review count')
    if type(rating) not in (int, float) or not 0 < rating <= 5:
        raise ValueError('Google Maps did not return a valid rating alongside the count')
    return count


def fetch_review_count(source, reference, fetch=get_text):
    parsed = urlsplit(source)
    if parsed.scheme != 'https' or parsed.hostname != 'www.google.com':
        raise ValueError('Expected the verified Google Maps source')
    if parse_qs(parsed.query).get('q') != ['place_id:' + reference['placeId']]:
        raise ValueError('Review source does not reference the verified resort place')
    document_url = urlunsplit(parsed._replace(fragment=''))
    # A new document supplies a fresh preview link. Never retry a failed identity check.
    for attempt in range(4):
        try:
            return read_place(document_url, reference, fetch)
        except BinaryPlaceResponse:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


def read_place(document_url, reference, fetch):
    parser = PlaceLinkParser()
    parser.feed(fetch(document_url))
    if not parser.links:
        raise ValueError('Google Maps place-data link is unavailable; keeping the saved count')
    data_url = urljoin(document_url, parser.links[0])
    if urlsplit(data_url).scheme != 'https' or urlsplit(data_url).hostname != 'www.google.com':
        raise ValueError('Google Maps place-data link has an unexpected origin')
    return parse_place_response(fetch(data_url), reference['placeId'], reference['phone'])


def refresh(copy_file, *, force=False, now=None, fetch=get_text):
    now = now or datetime.now(timezone.utc)
    now = now.astimezone(timezone.utc)
    data = json.loads(copy_file.read_text())
    reviews = data['resortReviews']
    previous = reviews['reviewCount']
    if type(previous) is not int or previous < 1:
        raise ValueError('Saved review count is invalid')
    try:
        checked = datetime.fromisoformat(reviews['checkedAt'].replace('Z', '+00:00'))
        if checked.tzinfo is None:
            raise ValueError('Timestamp must include its time zone')
        age_days = (now.date() - checked.astimezone(timezone.utc).date()).days
    except (KeyError, TypeError, ValueError):
        age_days = 2
    # Calendar dates avoid skipping an extra day when the runner starts slightly early.
    if not force and age_days < 2:
        return {'changed': False, 'countChanged': False, 'reviewCount': previous, 'status': 'not_due'}
    reference = json.loads(REFERENCE.read_text())
    observed = fetch_review_count(reviews['url'], reference, fetch)
    # The requested counter advances only when Google confirms an increase.
    reviews['reviewCount'] = max(previous, observed)
    reviews['checkedAt'] = now.isoformat()
    updated = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    changed = updated != copy_file.read_text()
    if changed:
        temporary = copy_file.with_name(copy_file.name + '.tmp')
        temporary.write_text(updated)
        temporary.replace(copy_file)
    return {
        'changed': changed,
        'countChanged': reviews['reviewCount'] > previous,
        'previousCount': previous,
        'observedCount': observed,
        'reviewCount': reviews['reviewCount'],
        'checkedAt': reviews['checkedAt'],
        'status': 'verified',
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--force', action='store_true', help='Check now instead of waiting two UTC calendar days')
    args = parser.parse_args()
    try:
        result = refresh(ROOT / 'site/guide-copy.json', force=args.force)
    except Exception as error:
        print(f'Review check failed; saved count left untouched: {error}', file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False))
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
            output.write('changed=' + str(result['changed']).lower() + '\n')
            output.write('review_count=' + str(result['reviewCount']) + '\n')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
