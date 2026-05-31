import { describe, expect, it, vi } from 'vitest';

import { ServiceError } from '../../src/services/errors.js';
import {
    createSummarizationService,
    ExtractiveSummarizationService,
    OllamaSummarizationService,
    summarizationWarmUpInput,
    warmUpSummarizationService
} from '../../src/services/summarization.service.js';

const ollamaEnv = {
    SUMMARIZATION_PROVIDER: 'ollama' as const,
    OLLAMA_BASE_URL: 'http://localhost:11434',
    OLLAMA_MODEL: 'qwen2.5:3b',
    OLLAMA_TIMEOUT_MS: 30000
};

describe('summarization services', () => {
    it('selects the extractive provider when configured', () => {
        const service = createSummarizationService({
            ...ollamaEnv,
            SUMMARIZATION_PROVIDER: 'extractive'
        });

        expect(service).toBeInstanceOf(ExtractiveSummarizationService);
    });

    it('selects the Ollama provider when configured', () => {
        const service = createSummarizationService(ollamaEnv);

        expect(service).toBeInstanceOf(OllamaSummarizationService);
    });

    it('extracts the first sentence as a free fallback summary', async () => {
        const service = new ExtractiveSummarizationService();

        const result = await service.summarize({
            paperId: 'paper-1',
            abstract: 'This paper proposes a new summarizer. It is evaluated on arXiv abstracts.'
        });

        expect(result).toEqual({ summary: 'This paper proposes a new summarizer.' });
    });

    it('calls Ollama generate API and returns the generated summary', async () => {
        const fetchJson = vi.fn(async (_url: string, _init: RequestInit) =>
            new Response(JSON.stringify({ response: 'Generated Ollama summary. ' }), { status: 200 })
        );
        const service = new OllamaSummarizationService({
            ...ollamaEnv,
            fetchJson
        });

        const result = await service.summarize({
            paperId: 'paper-1',
            abstract: 'A scientific abstract about a useful model.'
        });

        expect(result).toEqual({ summary: 'Generated Ollama summary.' });
        expect(fetchJson).toHaveBeenCalledWith('http://localhost:11434/api/generate', expect.objectContaining({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }));
        const [, init] = fetchJson.mock.calls[0];
        const body = JSON.parse(String(init.body));
        expect(body).toMatchObject({
            model: 'qwen2.5:3b',
            stream: false,
            options: { temperature: 0.2, num_predict: 180 }
        });
        expect(body.prompt).toContain('A scientific abstract about a useful model.');
    });

    it('wraps Ollama connection failures as service errors', async () => {
        const fetchJson = vi.fn(async () => {
            throw new Error('connection refused');
        });
        const service = new OllamaSummarizationService({
            ...ollamaEnv,
            fetchJson
        });

        await expect(service.summarize({
            paperId: 'paper-1',
            abstract: 'A scientific abstract.'
        })).rejects.toBeInstanceOf(ServiceError);
    });

    it('warms up the configured summarization provider with a small abstract', async () => {
        const summarize = vi.fn(async () => ({ summary: 'Warm-up summary.' }));

        const result = await warmUpSummarizationService({ summarize });

        expect(result).toEqual({ summary: 'Warm-up summary.' });
        expect(summarize).toHaveBeenCalledWith(summarizationWarmUpInput);
    });
});