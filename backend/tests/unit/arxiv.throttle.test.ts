import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ArxivService } from '../../src/services/arxiv.service.js';

const emptyFeed = `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"></feed>`;

describe('ArxivService request throttling', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
    });

    it('serializes requests with at least the configured spacing', async () => {
        const requestTimes: number[] = [];
        const fetchXml = vi.fn(async () => {
            requestTimes.push(Date.now());
            return emptyFeed;
        });
        const service = new ArxivService({ fetchXml, rateLimitMs: 3000 });

        const first = service.search({ query: 'AI' });
        const second = service.search({ query: 'Machine Learning' });

        await vi.advanceTimersByTimeAsync(0);
        await first;

        expect(requestTimes).toEqual([0]);

        await vi.advanceTimersByTimeAsync(2999);
        expect(requestTimes).toEqual([0]);

        await vi.advanceTimersByTimeAsync(1);
        await second;

        expect(requestTimes).toEqual([0, 3000]);
    });
});