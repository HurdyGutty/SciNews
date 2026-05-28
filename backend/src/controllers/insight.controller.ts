import type { RequestHandler } from 'express';

import { analyticsService } from '../services/analytics.service.js';
import { recommendationService } from '../services/recommendation.service.js';

export const getRelatedPapers: RequestHandler = async (req, res, next) => {
    try {
        const related = await recommendationService.findRelatedPapers(String(req.params.paperId), {
            limit: req.query.limit ? Number(req.query.limit) : undefined
        });
        res.status(200).json({ related });
    } catch (error) {
        next(error);
    }
};

export const getTopicTrends: RequestHandler = async (req, res, next) => {
    try {
        const since = typeof req.query.since === 'string' ? new Date(req.query.since) : undefined;
        const trends = await analyticsService.getTopicTrends({ since });
        res.status(200).json({ trends });
    } catch (error) {
        next(error);
    }
};

export const getMustReadPapers: RequestHandler = async (req, res, next) => {
    try {
        const items = await analyticsService.getMustReadPapers({
            limit: req.query.limit ? Number(req.query.limit) : undefined
        });
        res.status(200).json({ items });
    } catch (error) {
        next(error);
    }
};