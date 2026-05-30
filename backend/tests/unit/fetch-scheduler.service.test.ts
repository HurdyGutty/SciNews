import { describe, expect, it, vi } from 'vitest';

import { getFetchSchedulerEnv } from '../../src/config/env.js';
import { DAILY_FETCH_INTERVAL_MS, FetchSchedulerService } from '../../src/services/fetch-scheduler.service.js';

function createDeferred() {
    let resolve!: () => void;
    const promise = new Promise<void>((done) => {
        resolve = done;
    });

    return { promise, resolve };
}

describe('FetchSchedulerService', () => {
    it('parses and validates scheduler environment settings', () => {
        expect(getFetchSchedulerEnv({
            ARXIV_FETCH_ENABLED: 'true',
            ARXIV_FETCH_INTERVAL_MS: '86400000',
            ARXIV_FETCH_RUN_IMMEDIATELY: 'false',
            ARXIV_FETCH_MAX_RESULTS: '10'
        } as NodeJS.ProcessEnv)).toEqual({
            ARXIV_FETCH_ENABLED: true,
            ARXIV_FETCH_INTERVAL_MS: DAILY_FETCH_INTERVAL_MS,
            ARXIV_FETCH_RUN_IMMEDIATELY: false,
            ARXIV_FETCH_MAX_RESULTS: 10
        });
    });

    it('rejects scheduler intervals shorter than one day', () => {
        expect(() => getFetchSchedulerEnv({ ARXIV_FETCH_INTERVAL_MS: '3600000' } as NodeJS.ProcessEnv))
            .toThrow('ARXIV_FETCH_INTERVAL_MS must be at least 86400000.');
    });

    it('rejects invalid scheduler booleans and max result values', () => {
        expect(() => getFetchSchedulerEnv({ ARXIV_FETCH_ENABLED: 'sometimes' } as NodeJS.ProcessEnv)).toThrow('Must be true or false.');
        expect(() => getFetchSchedulerEnv({ ARXIV_FETCH_MAX_RESULTS: '0' } as NodeJS.ProcessEnv)).toThrow('ARXIV_FETCH_MAX_RESULTS must be at least 1.');
    });

    it('starts a daily interval by default', () => {
        const fetcher = { fetchForTrackedTopics: vi.fn() };
        const setIntervalFn = vi.fn(() => 123 as never);
        const scheduler = new FetchSchedulerService(fetcher as never, { setIntervalFn });

        scheduler.start();

        expect(scheduler.isStarted).toBe(true);
        expect(setIntervalFn).toHaveBeenCalledWith(expect.any(Function), DAILY_FETCH_INTERVAL_MS);
    });

    it('does not start when explicitly disabled', () => {
        const fetcher = { fetchForTrackedTopics: vi.fn() };
        const setIntervalFn = vi.fn(() => 123 as never);
        const scheduler = new FetchSchedulerService(fetcher as never, { enabled: false, setIntervalFn });

        scheduler.start();

        expect(scheduler.isStarted).toBe(false);
        expect(setIntervalFn).not.toHaveBeenCalled();
    });

    it('prevents overlapping fetch cycles', async () => {
        const deferred = createDeferred();
        const fetcher = { fetchForTrackedTopics: vi.fn(() => deferred.promise) };
        const scheduler = new FetchSchedulerService(fetcher as never, { maxResults: 5 });

        const first = scheduler.runCycle();
        await scheduler.runCycle();

        expect(fetcher.fetchForTrackedTopics).toHaveBeenCalledTimes(1);
        expect(fetcher.fetchForTrackedTopics).toHaveBeenCalledWith(5);

        deferred.resolve();
        await first;
    });

    it('stops and clears the active interval', () => {
        const fetcher = { fetchForTrackedTopics: vi.fn() };
        const setIntervalFn = vi.fn(() => 123 as never);
        const clearIntervalFn = vi.fn();
        const scheduler = new FetchSchedulerService(fetcher as never, { setIntervalFn, clearIntervalFn });

        scheduler.start();
        scheduler.stop();

        expect(clearIntervalFn).toHaveBeenCalledWith(123);
        expect(scheduler.isStarted).toBe(false);
    });
});