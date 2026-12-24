from datetime import datetime, timezone
import gzip
import importlib.util
from io import BytesIO
from unittest.mock import patch
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('review_update', ROOT / 'scripts/update-resort-review-count.py')
updater = importlib.util.module_from_spec(spec)
spec.loader.exec_module(updater)
REFERENCE = json.loads(updater.REFERENCE.read_text())
SOURCE = 'https://www.google.com/maps/place/?q=place_id:' + REFERENCE['placeId'] + '&hl=ar'
NOW = datetime(2026, 12, 3, 3, 17, tzinfo=timezone.utc)


def place_response(count=1737, place_id=None, phone=None):
    place = [None] * 179
    place[4] = [None] * 9
    place[4][7:9] = [4.7, count]
    place[78] = place_id or REFERENCE['placeId']
    place[178] = [[None, None, None, phone or REFERENCE['phone']]]
    response = [None] * 7
    response[6] = place
    return ")]}'\n" + json.dumps(response)


class MapsResponseTests(unittest.TestCase):
    def read(self, data, encoding=None):
        response = BytesIO(data)
        response.status = 200
        response.url = SOURCE
        response.headers = {'Content-Encoding': encoding} if encoding else {}
        with patch.object(updater, 'urlopen', return_value=response):
            return updater.get_text(SOURCE)

    def test_plain_and_compressed_arabic(self):
        text = 'يوم العائلة'
        self.assertEqual(self.read(text.encode()), text)
        self.assertEqual(self.read(gzip.compress(text.encode()), 'gzip'), text)

    def test_reject_invalid_responses(self):
        with self.assertRaises(ValueError):
            self.read(b'bad', 'unknown')
        with self.assertRaises(ValueError):
            self.read(bytes([0, 157]))
        with self.assertRaises(OSError):
            self.read(b'bad', 'gzip')
        with patch.object(updater, 'MAX_BYTES', 50), self.assertRaises(ValueError):
            self.read(gzip.compress(b'a' * 51), 'gzip')


class ReviewCountUpdateTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name) / 'guide-copy.json'
        self.data = {'unrelated': {'keep': 'unchanged'}, 'resortReviews': {
            'url': SOURCE, 'label': 'شاهد تقييماتنا', 'rating': 4.7,
            'reviewCount': 1733, 'checkedAt': '2026-12-01T03:20:00+00:00',
        }}
        self.save()

    def save(self):
        self.path.write_text(json.dumps(self.data, ensure_ascii=False, indent=2) + '\n')

    def fetch(self, url):
        if '/maps/preview/place?' in url:
            return place_response()
        return '<link rel="preload" href="/maps/preview/place?authuser=0&amp;hl=ar&amp;pb=public-place">'

    @patch.object(updater.time, 'sleep')
    def test_binary_response_retries_with_fresh_document(self, sleep):
        page = self.fetch(SOURCE)
        binary = BytesIO(bytes([1, 157, 64, 40]))
        binary.status = 200
        binary.url = 'https://www.google.com/maps/preview/place'
        binary.headers = {'Content-Type': 'application/octet-stream'}
        with patch.object(updater, 'urlopen', return_value=binary):
            with self.assertRaises(updater.BinaryPlaceResponse) as caught:
                updater.get_text(binary.url)
        with patch.object(updater, 'get_text', side_effect=[
            page, caught.exception, page, place_response()
        ]) as fetch:
            self.assertEqual(updater.fetch_review_count(SOURCE, REFERENCE, fetch), 1737)
            self.assertEqual(fetch.call_args_list[2].args, (SOURCE,))
        sleep.assert_called_once_with(1)
        before = self.path.read_bytes()
        with patch.object(updater, 'get_text', side_effect=caught.exception) as fetch:
            with self.assertRaises(updater.BinaryPlaceResponse):
                updater.refresh(self.path, now=NOW, fetch=fetch)
            self.assertEqual(fetch.call_count, 4)
        self.assertEqual(self.path.read_bytes(), before)

    def test_verified_increase_updates_count_and_check_time_only(self):
        result = updater.refresh(self.path, now=NOW, fetch=self.fetch)
        after = json.loads(self.path.read_text())
        expected = json.loads(json.dumps(self.data))
        expected['resortReviews'].update(reviewCount=1737, checkedAt=NOW.isoformat())
        self.assertEqual(after, expected)
        self.assertTrue(result['changed'] and result['countChanged'])

    def test_next_day_skips_without_contacting_google(self):
        self.data['resortReviews']['checkedAt'] = '2026-12-02T03:17:00+00:00'
        self.save()
        before = self.path.read_bytes()
        def forbidden_fetch(_url):
            self.fail('Google should not be contacted before the next check day')
        result = updater.refresh(self.path, now=NOW, fetch=forbidden_fetch)
        self.assertEqual(result['status'], 'not_due')
        self.assertEqual(self.path.read_bytes(), before)

    def test_runner_timing_does_not_delay_a_check_by_an_extra_day(self):
        result = updater.refresh(self.path, now=NOW, fetch=self.fetch)
        self.assertEqual(result['status'], 'verified')

    def test_force_allows_an_early_manual_check(self):
        self.data['resortReviews']['checkedAt'] = NOW.isoformat()
        self.save()
        self.assertEqual(updater.refresh(self.path, now=NOW, force=True, fetch=self.fetch)['reviewCount'], 1737)

    def test_month_boundary_still_waits_two_days(self):
        self.data['resortReviews']['checkedAt'] = '2026-11-30T03:17:00+00:00'
        self.save()
        now = datetime(2026, 12, 1, 3, 17, tzinfo=timezone.utc)
        self.assertEqual(updater.refresh(self.path, now=now, fetch=self.fetch)['status'], 'not_due')

    def test_a_lower_count_does_not_reduce_the_requested_counter(self):
        self.data['resortReviews']['reviewCount'] = 1740
        self.save()
        result = updater.refresh(self.path, now=NOW, fetch=self.fetch)
        self.assertEqual(result['reviewCount'], 1740)
        self.assertFalse(result['countChanged'])
        self.assertEqual(json.loads(self.path.read_text())['resortReviews']['checkedAt'], NOW.isoformat())

    def test_missing_place_link_leaves_saved_data_untouched(self):
        before = self.path.read_bytes()
        with self.assertRaises(ValueError):
            updater.refresh(self.path, now=NOW, fetch=lambda _url: '<html>Temporarily unavailable</html>')
        self.assertEqual(self.path.read_bytes(), before)

    def test_source_failure_leaves_saved_data_untouched(self):
        before = self.path.read_bytes()
        def failure(_url):
            raise TimeoutError('Source unavailable')
        with self.assertRaises(TimeoutError):
            updater.refresh(self.path, now=NOW, fetch=failure)
        self.assertEqual(self.path.read_bytes(), before)

    def test_different_place_is_rejected(self):
        with self.assertRaises(ValueError):
            updater.parse_place_response(place_response(place_id='different-place'), REFERENCE['placeId'], REFERENCE['phone'])

    def test_wrong_phone_is_rejected(self):
        with self.assertRaises(ValueError):
            updater.parse_place_response(place_response(phone='+966500000000'), REFERENCE['placeId'], REFERENCE['phone'])

    def test_invalid_counts_are_rejected(self):
        for count in [None, True, 0, -1, '1737', 1737.5, 100_000_000]:
            with self.subTest(count=count), self.assertRaises(ValueError):
                updater.parse_place_response(place_response(count=count), REFERENCE['placeId'], REFERENCE['phone'])

    def test_unexpected_origin_is_rejected(self):
        def wrong_link(_url):
            return '<link href="https://example.com/maps/preview/place?pb=other">'
        with self.assertRaises(ValueError):
            updater.fetch_review_count(SOURCE, REFERENCE, wrong_link)

    def test_unexpected_data_structure_is_rejected(self):
        for body in ['Consent required', '{}', '[]', 'null']:
            with self.subTest(body=body), self.assertRaises(ValueError):
                updater.parse_place_response(body, REFERENCE['placeId'], REFERENCE['phone'])


if __name__ == '__main__':
    unittest.main()
