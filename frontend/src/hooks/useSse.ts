import { useEffect, useMemo, useState } from 'react';

import { useAuth } from './useAuth';

export type SseEventMap = {
    connected: { userId: string; connectedAt: string };
    'paper.created': { paperId: string; title: string; topicIds: string[] };
    'paper.summarized': { paperId: string; summaryAvailable: boolean };
    'fetch.completed': { topicId: string; fetchedCount: number; createdCount: number; deduplicatedCount: number };
    'fetch.failed': { topicId: string; code: string; message: string };
};

export type SseEventName = keyof SseEventMap;

export type SseEventEnvelope<EventName extends SseEventName = SseEventName> = {
    type: EventName;
    eventId: string;
    sentAt: string;
    data: SseEventMap[EventName];
};

export type SseConnectionStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api';

export function useSse() {
    const { token } = useAuth();
    const [status, setStatus] = useState<SseConnectionStatus>('idle');
    const [events, setEvents] = useState<SseEventEnvelope[]>([]);
    const [lastEvent, setLastEvent] = useState<SseEventEnvelope | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!token) {
            setStatus('idle');
            setEvents([]);
            setLastEvent(null);
            setError(null);
            return;
        }

        const abortController = new AbortController();

        async function connect() {
            setStatus('connecting');
            setError(null);

            try {
                const response = await fetch(`${API_BASE_URL}/sse`, {
                    headers: {
                        Accept: 'text/event-stream',
                        Authorization: `Bearer ${token}`
                    },
                    signal: abortController.signal
                });

                if (!response.ok || !response.body) {
                    throw new Error(`Unable to open SSE stream (${response.status}).`);
                }

                setStatus('open');
                await readEventStream(response.body, (event) => {
                    setLastEvent(event);
                    setEvents((current) => [event, ...current].slice(0, 25));
                });

                if (!abortController.signal.aborted) {
                    setStatus('closed');
                }
            } catch (streamError) {
                if (abortController.signal.aborted) {
                    setStatus('closed');
                    return;
                }

                setStatus('error');
                setError(streamError instanceof Error ? streamError.message : 'Unable to read SSE stream.');
            }
        }

        void connect();

        return () => {
            abortController.abort();
        };
    }, [token]);

    return useMemo(
        () => ({ status, events, lastEvent, error, isConnected: status === 'open' }),
        [status, events, lastEvent, error]
    );
}

async function readEventStream(body: ReadableStream<Uint8Array>, onEvent: (event: SseEventEnvelope) => void): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();

        if (done) {
            break;
        }

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
            const event = parseSseChunk(chunk);
            if (event) {
                onEvent(event);
            }
        }
    }
}

function parseSseChunk(chunk: string): SseEventEnvelope | null {
    const eventNameLine = chunk.split('\n').find((line) => line.startsWith('event:'));
    const dataLine = chunk.split('\n').find((line) => line.startsWith('data:'));

    if (!eventNameLine || !dataLine) {
        return null;
    }

    const eventName = eventNameLine.replace(/^event:\s*/, '') as SseEventName;
    const payload = JSON.parse(dataLine.replace(/^data:\s*/, '')) as Omit<SseEventEnvelope, 'type'>;

    return { type: eventName, ...payload } as SseEventEnvelope;
}