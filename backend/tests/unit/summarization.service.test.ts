import { describe, expect, it } from 'vitest';

import { SummarizationService } from '../../src/services/summarization.service.js';

describe('SummarizationService', () => {
    const service = new SummarizationService();

    it('normalizes whitespace and returns the first sentence when available', async () => {
        const result = await service.summarize({
            paperId: 'paper-1',
            abstract: '  This is the first sentence.   This is the second sentence with extra spacing.  '
        });

        expect(result).toEqual({ summary: 'This is the first sentence.' });
    });

    it('truncates long abstracts without sentence boundaries', async () => {
        const abstract = 'word '.repeat(100);

        const result = await service.summarize({ paperId: 'paper-1', abstract });

        expect(result.summary).toHaveLength(280);
        expect(result.summary).toBe(abstract.trim().slice(0, 280));
    });

    it('converts empty abstracts into an upstream error', async () => {
        await expect(service.summarize({ paperId: 'paper-1', abstract: '   ' })).rejects.toMatchObject({
            code: 'UPSTREAM_ERROR',
            statusCode: 502
        });
    });
});