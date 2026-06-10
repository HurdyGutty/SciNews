import type { RequestHandler } from 'express';

import { topicService } from '../services/topic.service.js';
import type { TopicListQueryInput } from '../validators/topic.schema.js';

export const listTopics: RequestHandler = async (req, res, next) => {
    try {
        const { subscribedOnly, visibility } = req.query as unknown as TopicListQueryInput;
        const topics = await topicService.listTopics(req.user!.id, subscribedOnly, visibility);
        res.status(200).json({ topics });
    } catch (error) {
        next(error);
    }
};

export const createTopic: RequestHandler = async (req, res, next) => {
    try {
        const topic = await topicService.createTopic(req.user!.id, req.body);
        res.status(201).json({ topic });
    } catch (error) {
        next(error);
    }
};

export const createCuratedTopic: RequestHandler = async (req, res, next) => {
    try {
        const topic = await topicService.createCuratedTopic(req.user!.role, req.body, req.user!.id);
        res.status(201).json({ topic });
    } catch (error) {
        next(error);
    }
};

export const updateTopic: RequestHandler = async (req, res, next) => {
    try {
        const topic = await topicService.updateTopic(req.user!.id, req.user!.role, String(req.params.topicId), req.body);
        res.status(200).json({ topic });
    } catch (error) {
        next(error);
    }
};

export const deleteTopic: RequestHandler = async (req, res, next) => {
    try {
        await topicService.deleteTopic(req.user!.id, req.user!.role, String(req.params.topicId));
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};

export const subscribe: RequestHandler = async (req, res, next) => {
    try {
        const result = await topicService.subscribe(req.user!.id, String(req.params.topicId));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const unsubscribe: RequestHandler = async (req, res, next) => {
    try {
        const result = await topicService.unsubscribe(req.user!.id, String(req.params.topicId));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};