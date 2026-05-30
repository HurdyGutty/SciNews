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

export class SummarizationService implements SummarizationProvider {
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

export const summarizationService = new SummarizationService();