import type { RequestHandler } from 'express';

import { paperService } from '../services/paper.service.js';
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