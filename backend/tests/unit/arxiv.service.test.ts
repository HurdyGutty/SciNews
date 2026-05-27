import { describe, expect, it } from 'vitest';

import { canonicalizeArxivId, parseArxivFeed } from '../../src/services/arxiv.service.ts';

const sampleFeed = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/2401.12345v2</id>
    <updated>2026-05-27T00:00:00Z</updated>
    <published>2026-05-01T00:00:00Z</published>
    <title> Example Paper Title </title>
    <summary> Original arXiv abstract text. </summary>
    <author><name>Alice Nguyen</name></author>
    <author><name>Bob Tran</name></author>
    <category term="cs.AI" />
    <category term="cs.LG" />
    <link href="http://arxiv.org/abs/2401.12345v2" rel="alternate" type="text/html" />
    <link title="pdf" href="http://arxiv.org/pdf/2401.12345v2" rel="related" type="application/pdf" />
  </entry>
</feed>`;

describe('arXiv service parsing helpers', () => {
    it('canonicalizes arXiv ids and strips version suffixes', () => {
        expect(canonicalizeArxivId('http://arxiv.org/abs/2401.12345v2')).toBe('2401.12345');
        expect(canonicalizeArxivId('https://arxiv.org/pdf/2401.12345v12')).toBe('2401.12345');
        expect(canonicalizeArxivId('2401.12345v1')).toBe('2401.12345');
    });

    it('parses arXiv Atom XML into metadata records', () => {
        const papers = parseArxivFeed(sampleFeed);

        expect(papers).toHaveLength(1);
        expect(papers[0]).toEqual({
            id: '2401.12345',
            title: 'Example Paper Title',
            abstract: 'Original arXiv abstract text.',
            authors: ['Alice Nguyen', 'Bob Tran'],
            categories: ['cs.AI', 'cs.LG'],
            publishDate: '2026-05-01T00:00:00.000Z',
            sourceLink: 'https://arxiv.org/abs/2401.12345',
            pdfLink: 'https://arxiv.org/pdf/2401.12345'
        });
    });

    it('rejects invalid upstream XML responses', () => {
        expect(() => parseArxivFeed('<not-feed>')).toThrow('Invalid arXiv response.');
    });
});