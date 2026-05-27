export type ArxivSearchInput = {
    query: string;
    topicId?: string;
    maxResults?: number;
};

export type ArxivPaperMetadata = {
    id: string;
    title: string;
    abstract: string;
    authors: string[];
    categories: string[];
    publishDate: string;
    sourceLink: string;
    pdfLink?: string;
};

type FetchXml = (url: string) => Promise<string>;

export type ArxivServiceOptions = {
    fetchXml?: FetchXml;
    rateLimitMs?: number;
    baseUrl?: string;
};

const DEFAULT_BASE_URL = 'https://export.arxiv.org/api/query';
const DEFAULT_RATE_LIMIT_MS = Number(process.env.ARXIV_RATE_LIMIT_MS ?? 3000);

export class ArxivService {
    private readonly fetchXml: FetchXml;
    private readonly rateLimitMs: number;
    private readonly baseUrl: string;
    private queue: Promise<unknown> = Promise.resolve();
    private lastRequestStartedAt: number | null = null;

    constructor(options: ArxivServiceOptions = {}) {
        this.fetchXml = options.fetchXml ?? defaultFetchXml;
        this.rateLimitMs = options.rateLimitMs ?? DEFAULT_RATE_LIMIT_MS;
        this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    }

    search(input: ArxivSearchInput): Promise<ArxivPaperMetadata[]> {
        const task = this.queue.then(() => this.runThrottledSearch(input));
        this.queue = task.catch(() => undefined);
        return task;
    }

    private async runThrottledSearch(input: ArxivSearchInput): Promise<ArxivPaperMetadata[]> {
        await this.waitForTurn();
        this.lastRequestStartedAt = Date.now();

        const xml = await this.fetchXml(this.buildSearchUrl(input));
        return parseArxivFeed(xml);
    }

    private async waitForTurn(): Promise<void> {
        if (this.lastRequestStartedAt === null) {
            return;
        }

        const elapsed = Date.now() - this.lastRequestStartedAt;
        const remaining = this.rateLimitMs - elapsed;
        if (remaining > 0) {
            await new Promise((resolve) => setTimeout(resolve, remaining));
        }
    }

    private buildSearchUrl(input: ArxivSearchInput): string {
        const params = new URLSearchParams({
            search_query: `all:${input.query}`,
            start: '0',
            max_results: String(input.maxResults ?? 25),
            sortBy: 'submittedDate',
            sortOrder: 'descending'
        });

        return `${this.baseUrl}?${params.toString()}`;
    }
}

export function canonicalizeArxivId(rawId: string): string {
    return rawId
        .trim()
        .replace(/^https?:\/\/arxiv\.org\/(abs|pdf)\//i, '')
        .replace(/\.pdf$/i, '')
        .replace(/v\d+$/i, '');
}

export function parseArxivFeed(xml: string): ArxivPaperMetadata[] {
    if (!/<feed\b/i.test(xml)) {
        throw new Error('Invalid arXiv response.');
    }

    return matchAll(xml, /<entry\b[\s\S]*?<\/entry>/gi).map((entry) => parseEntry(entry));
}

function parseEntry(entry: string): ArxivPaperMetadata {
    const rawId = requiredText(entry, 'id');
    const id = canonicalizeArxivId(rawId);
    const publishDate = new Date(requiredText(entry, 'published')).toISOString();

    const categories = matchAll(entry, /<category\b[^>]*term="([^"]+)"[^>]*\/?\s*>/gi).map(decodeXml).filter(Boolean);
    const authors = matchAll(entry, /<author\b[^>]*>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)
        .map((author) => normalizeText(decodeXml(author)))
        .filter(Boolean);

    return {
        id,
        title: normalizeText(decodeXml(requiredText(entry, 'title'))),
        abstract: normalizeText(decodeXml(requiredText(entry, 'summary'))),
        authors,
        categories,
        publishDate,
        sourceLink: `https://arxiv.org/abs/${id}`,
        pdfLink: `https://arxiv.org/pdf/${id}`
    };
}

function requiredText(xml: string, tagName: string): string {
    const match = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i').exec(xml);
    if (!match?.[1]) {
        throw new Error('Invalid arXiv response.');
    }

    return match[1];
}

function matchAll(input: string, regex: RegExp): string[] {
    return [...input.matchAll(regex)].map((match) => match[1] ?? match[0]);
}

function normalizeText(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

function decodeXml(value: string): string {
    return value
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
}

async function defaultFetchXml(url: string): Promise<string> {
    const response = await fetch(url, { headers: { Accept: 'application/atom+xml, application/xml, text/xml' } });
    if (!response.ok) {
        throw new Error('Unable to fetch papers from arXiv.');
    }

    return response.text();
}

export const arxivService = new ArxivService();