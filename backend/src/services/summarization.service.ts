import { getSummarizationEnv, type SummarizationEnv } from '../config/env.js';
import { ServiceError } from './errors.js';

export type SummarizeInput = {
    paperId: string;
    abstract: string;
};

export type SummarizeResult = {
    summary: string;
};

export interface SummarizationProvider {
    summarize(input: SummarizeInput): Promise<SummarizeResult>;
}

export const summarizationWarmUpInput: SummarizeInput = {
    paperId: 'summarization-warm-up',
    abstract: 'This is a short warm-up abstract used to load the local AI summarization model before the first user request.'
};

type FetchJson = (url: string, init: RequestInit) => Promise<Response>;

export class ExtractiveSummarizationService implements SummarizationProvider {
    async summarize(input: SummarizeInput): Promise<SummarizeResult> {
        const abstract = input.abstract.trim();

        if (!abstract) {
            throw new ServiceError('UPSTREAM_ERROR', 'Unable to summarize an empty abstract.');
        }

        const normalized = abstract.replace(/\s+/g, ' ');
        const sentenceBoundary = normalized.search(/[.!?]\s/);
        const summary = sentenceBoundary > 0 ? normalized.slice(0, sentenceBoundary + 1) : normalized.slice(0, 280);

        return { summary };
    }
}

export type OllamaSummarizationOptions = Pick<SummarizationEnv, 'OLLAMA_BASE_URL' | 'OLLAMA_MODEL' | 'OLLAMA_TIMEOUT_MS'> & {
    fetchJson?: FetchJson;
};

type OllamaGenerateResponse = {
    response?: unknown;
};

export class OllamaSummarizationService implements SummarizationProvider {
    private readonly baseUrl: string;
    private readonly model: string;
    private readonly timeoutMs: number;
    private readonly fetchJson: FetchJson;

    constructor(options: OllamaSummarizationOptions) {
        this.baseUrl = options.OLLAMA_BASE_URL.replace(/\/+$/, '');
        this.model = options.OLLAMA_MODEL;
        this.timeoutMs = options.OLLAMA_TIMEOUT_MS;
        this.fetchJson = options.fetchJson ?? fetch;
    }

    async summarize(input: SummarizeInput): Promise<SummarizeResult> {
        const abstract = input.abstract.trim();

        if (!abstract) {
            throw new ServiceError('UPSTREAM_ERROR', 'Unable to summarize an empty abstract.');
        }

        const response = await this.requestSummary(abstract);
        const summary = typeof response.response === 'string' ? response.response.trim() : '';

        if (!summary) {
            throw new ServiceError('UPSTREAM_ERROR', 'Ollama returned an empty summary.');
        }

        return { summary };
    }

    private async requestSummary(abstract: string): Promise<OllamaGenerateResponse> {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
            const response = await this.fetchJson(`${this.baseUrl}/api/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: this.model,
                    stream: false,
                    prompt: this.buildPrompt(abstract),
                    options: {
                        temperature: 0.2,
                        num_predict: 180
                    }
                }),
                signal: controller.signal
            });

            if (!response.ok) {
                throw new ServiceError('UPSTREAM_ERROR', `Ollama summarization failed with HTTP ${response.status}.`);
            }

            return response.json() as Promise<OllamaGenerateResponse>;
        } catch (error) {
            if (error instanceof ServiceError) {
                throw error;
            }

            throw new ServiceError('UPSTREAM_ERROR', 'Unable to connect to Ollama summarization service.');
        } finally {
            clearTimeout(timeout);
        }
    }

    private buildPrompt(abstract: string): string {
        return [
            'Summarize this scientific paper abstract for a general technical reader.',
            'Requirements:',
            '- Use 2 concise sentences.',
            '- Preserve the main contribution and result if present.',
            '- Do not invent details that are not in the abstract.',
            '',
            `Abstract: ${abstract}`,
            '',
            'Summary:'
        ].join('\n');
    }
}

export function createSummarizationService(env: SummarizationEnv = getSummarizationEnv()): SummarizationProvider {
    if (env.SUMMARIZATION_PROVIDER === 'extractive') {
        return new ExtractiveSummarizationService();
    }

    return new OllamaSummarizationService(env);
}

export function warmUpSummarizationService(
    provider: SummarizationProvider = summarizationService
): Promise<SummarizeResult> {
    return provider.summarize(summarizationWarmUpInput);
}

export const summarizationService = createSummarizationService();