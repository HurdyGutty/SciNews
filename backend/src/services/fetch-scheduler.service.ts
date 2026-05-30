import { getFetchSchedulerEnv } from '../config/env.js';
import { fetchService, type FetchService } from './fetch.service.js';

export type FetchSchedulerOptions = {
    intervalMs?: number;
    maxResults?: number;
    enabled?: boolean;
    runImmediately?: boolean;
    setIntervalFn?: typeof setInterval;
    clearIntervalFn?: typeof clearInterval;
};

type IntervalHandle = ReturnType<typeof setInterval>;

export const DAILY_FETCH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export class FetchSchedulerService {
    private timer: IntervalHandle | null = null;
    private running = false;

    constructor(
        private readonly fetcher: FetchService = fetchService,
        private readonly options: FetchSchedulerOptions = {}
    ) { }

    get isStarted(): boolean {
        return this.timer !== null;
    }

    start(): void {
        if (this.isStarted || this.options.enabled === false) {
            return;
        }

        if (this.options.runImmediately) {
            void this.runCycle();
        }

        this.timer = this.setIntervalFn(() => {
            void this.runCycle();
        }, this.intervalMs);
    }

    stop(): void {
        if (!this.timer) {
            return;
        }

        this.clearIntervalFn(this.timer);
        this.timer = null;
    }

    async runCycle(): Promise<void> {
        if (this.running) {
            return;
        }

        this.running = true;
        try {
            await this.fetcher.fetchForTrackedTopics(this.options.maxResults);
        } catch (error) {
            console.error('Scheduled arXiv fetch cycle failed:', error);
        } finally {
            this.running = false;
        }
    }

    private get intervalMs(): number {
        return this.options.intervalMs ?? getFetchSchedulerEnv().ARXIV_FETCH_INTERVAL_MS;
    }

    private get setIntervalFn(): typeof setInterval {
        return this.options.setIntervalFn ?? setInterval;
    }

    private get clearIntervalFn(): typeof clearInterval {
        return this.options.clearIntervalFn ?? clearInterval;
    }
}

const fetchSchedulerEnv = getFetchSchedulerEnv();

export const fetchSchedulerService = new FetchSchedulerService(fetchService, {
    enabled: fetchSchedulerEnv.ARXIV_FETCH_ENABLED,
    intervalMs: fetchSchedulerEnv.ARXIV_FETCH_INTERVAL_MS,
    runImmediately: fetchSchedulerEnv.ARXIV_FETCH_RUN_IMMEDIATELY,
    maxResults: fetchSchedulerEnv.ARXIV_FETCH_MAX_RESULTS
});