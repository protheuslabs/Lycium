import unittest

from providers.oapen import normalize_record, parse_page


SAMPLE = b'''<?xml version="1.0" encoding="UTF-8"?>
<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/" xmlns:x="http://www.lyncode.com/xoai">
 <ListRecords><record><header><identifier>oai:library.oapen.org:20.500.12657/101963</identifier></header>
 <metadata><x:metadata><x:element name="dc">
  <x:element name="title"><x:element name="none"><x:field name="value">Sample Academic Textbook</x:field></x:element></x:element>
  <x:element name="type"><x:element name="none"><x:field name="value">book</x:field></x:element></x:element>
  <x:element name="language"><x:element name="none"><x:field name="value">eng</x:field></x:element></x:element>
 </x:element>
 <x:element name="bundles"><x:element name="bundle"><x:field name="name">ORIGINAL</x:field>
  <x:element name="bitstreams"><x:element name="bitstream">
   <x:field name="format">application/pdf</x:field><x:field name="url">https://library.oapen.org/bitstream/20.500.12657/101963/1/sample.pdf</x:field>
   <x:field name="rightsuri">https://creativecommons.org/licenses/by-sa/4.0/</x:field><x:field name="rights">CC-BY-SA</x:field>
   <x:field name="size">12345</x:field><x:field name="checksum">abcdef</x:field><x:field name="checksumAlgorithm">MD5</x:field>
  </x:element></x:element></x:element></x:element></x:metadata></metadata>
 </record><resumptionToken completeListSize="51748" cursor="0">next-page-token</resumptionToken></ListRecords>
</OAI-PMH>'''


class OapenProviderTests(unittest.TestCase):
    def test_page_token_and_original_file_rights_are_preserved(self):
        records, token = parse_page(SAMPLE)
        self.assertEqual(token, "next-page-token")
        candidate = normalize_record(records[0])
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate["providerId"], "20.500.12657/101963")
        self.assertEqual(candidate["license"]["identifier"], "CC-BY-SA-4.0")
        self.assertEqual(candidate["formats"][0]["sizeBytes"], 12345)
        self.assertEqual(candidate["formats"][0]["checksumAlgorithm"], "MD5")
        self.assertFalse(candidate["importEligible"])

    def test_non_book_record_is_not_emitted(self):
        records, _ = parse_page(SAMPLE.replace(b">book</x:field>", b">chapter</x:field>"))
        self.assertIsNone(normalize_record(records[0]))

    def test_oai_error_is_explicit(self):
        with self.assertRaisesRegex(ValueError, "noRecordsMatch"):
            parse_page(b'<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><error code="noRecordsMatch">none</error></OAI-PMH>')


if __name__ == "__main__":
    unittest.main()
