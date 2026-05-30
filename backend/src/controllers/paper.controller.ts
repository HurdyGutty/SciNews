import type { RequestHandler } from 'express';

import { fetchService } from '../services/fetch.service.js';
import { paperService } from '../services/paper.service.js';
import { ValidationServiceError } from '../services/errors.js';
import type { PaperListQuery } from '../validators/paper.schema.js';

export const listPapers: RequestHandler = async (req, res, next) => {
    try {
        const result = await paperService.listPapers(req.user!.id, req.query as unknown as PaperListQuery);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const getPaperDetail: RequestHandler = async (req, res, next) => {
    try {
        const paper = await paperService.getPaperDetail(req.user!.id, String(req.params.paperId));
        res.status(200).json({ paper });
    } catch (error) {
        next(error);
    }
};

export const summarizePaper: RequestHandler = async (req, res, next) => {
    try {
        const result = await paperService.summarizePaper(String(req.params.paperId));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const triggerFetch: RequestHandler = async (req, res, next) => {
    try {
        const maxResults = parseOptionalPositiveInteger(req.query.maxResults);
        const results = await fetchService.fetchForTrackedTopics(maxResults);
        res.status(202).json({ results });
    } catch (error) {
        next(error);
    }
};

function parseOptionalPositiveInteger(value: unknown): number | undefined {
    if (value === undefined || value === '') {
        return undefined;
    }

    if (Array.isArray(value)) {
        throw new ValidationServiceError('maxResults must be a single positive integer.');
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
        throw new ValidationServiceError('maxResults must be a positive integer.');
    }

    return parsed;
}