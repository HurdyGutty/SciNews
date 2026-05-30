import type { RequestHandler } from 'express';

import { analyticsService } from '../services/analytics.service.js';
import { recommendationService } from '../services/recommendation.service.js';
import { similarityService } from '../services/similarity.service.js';
import type {
    duplicateCandidateQuerySchema,
    mustReadQuerySchema,
    relatedPaperQuerySchema,
    topicTrendQuerySchema
} from '../validators/insight.schema.js';
import type { z } from 'zod';

type RelatedPaperQuery = z.infer<typeof relatedPaperQuerySchema>;
type TopicTrendQuery = z.infer<typeof topicTrendQuerySchema>;
type MustReadQuery = z.infer<typeof mustReadQuerySchema>;
type DuplicateCandidateQuery = z.infer<typeof duplicateCandidateQuerySchema>;

export const getRelatedPapers: RequestHandler = async (req, res, next) => {
    try {
        const query = req.query as RelatedPaperQuery;
        const related = await recommendationService.findRelatedPapers(String(req.params.paperId), {
            limit: query.limit,
            userId: req.user?.id
        });
        res.status(200).json({ related });
    } catch (error) {
        next(error);
    }
};

export const getTopicTrends: RequestHandler = async (req, res, next) => {
    try {
        const query = req.query as TopicTrendQuery;
        const trends = await analyticsService.getTopicTrends({ since: query.since, userId: req.user?.id });
        res.status(200).json({ trends });
    } catch (error) {
        next(error);
    }
};

export const getMustReadPapers: RequestHandler = async (req, res, next) => {
    try {
        const query = req.query as MustReadQuery;
        const items = await analyticsService.getMustReadPapers({
            limit: query.limit,
            userId: req.user?.id
        });
        res.status(200).json({ items });
    } catch (error) {
        next(error);
    }
};

export const getDuplicateCandidates: RequestHandler = async (req, res, next) => {
    try {
        const query = req.query as DuplicateCandidateQuery;
        const candidates = await similarityService.findStoredDuplicateCandidates(query.threshold, undefined, req.user?.id);

        res.status(200).json({ candidates });
    } catch (error) {
        next(error);
    }
};