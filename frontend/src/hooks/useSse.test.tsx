import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSse } from './useSse';

const authState = vi.hoisted(() => ({
    token: 'test-token' as string | null
}));

vi.mock('./useAuth', () => ({
    useAuth: () => ({ token: authState.token })
}));

function Harness() {
    const sse = useSse();

    return (
        <div>
            <p data-testid="status">{sse.status}</p>
            <p data-testid="last-event">{sse.lastEvent?.type ?? 'none'}</p>
            <p data-testid="event-count">{sse.events.length}</p>
            <p data-testid="error">{sse.error ?? 'none'}</p>
        </div>
    );
}

describe('useSse', () => {
    beforeEach(() => {
        authState.token = 'test-token';
        vi.stubGlobal('fetch', vi.fn());
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it('opens an authenticated SSE stream and parses typed event envelopes', async () => {
        const stream = createSseStream([
            sseMessage('connected', { eventId: 'evt-1', sentAt: '2026-05-27T00:00:00.000Z', data: { userId: 'user-1', connectedAt: '2026-05-27T00:00:00.000Z' } }),
            sseMessage('paper.created', { eventId: 'evt-2', sentAt: '2026-05-27T00:00:01.000Z', data: { paperId: '2401.12345', title: 'Example Paper', topicIds: ['topic-1'] } })
        ]);
        vi.mocked(fetch).mockResolvedValue(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));

        render(<Harness />);

        await waitFor(() => expect(screen.getByTestId('last-event')).toHaveTextContent('paper.created'));

        expect(['open', 'closed']).toContain(screen.getByTestId('status').textContent);
        expect(screen.getByTestId('event-count')).toHaveTextContent('2');
        expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/sse'), expect.objectContaining({
            headers: expect.objectContaining({
                Accept: 'text/event-stream',
                Authorization: 'Bearer test-token'
            })
        }));
    });

    it('aborts the SSE request when the hook unmounts', async () => {
        let capturedSignal: AbortSignal | undefined;
        vi.mocked(fetch).mockImplementation(async (_url, init) => {
            capturedSignal = init?.signal as AbortSignal;
            return new Response(createPendingStream(), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
        });

        const { unmount } = render(<Harness />);

        await waitFor(() => expect(capturedSignal).toBeDefined());
        expect(capturedSignal?.aborted).toBe(false);

        unmount();

        expect(capturedSignal?.aborted).toBe(true);
    });

    it('stays idle without a token', async () => {
        authState.token = null;

        render(<Harness />);

        expect(screen.getByTestId('status')).toHaveTextContent('idle');
        expect(fetch).not.toHaveBeenCalled();
    });
});

function createSseStream(messages: string[]): ReadableStream<Uint8Array> {
    return new ReadableStream({
        start(controller) {
            const encoder = new TextEncoder();
            for (const message of messages) {
                controller.enqueue(encoder.encode(message));
            }
            controller.close();
        }
    });
}

function createPendingStream(): ReadableStream<Uint8Array> {
    return new ReadableStream({
        start(controller) {
            controller.enqueue(new TextEncoder().encode(sseMessage('connected', {
                eventId: 'evt-pending',
                sentAt: '2026-05-27T00:00:00.000Z',
                data: { userId: 'user-1', connectedAt: '2026-05-27T00:00:00.000Z' }
            })));
        }
    });
}

function sseMessage(event: string, payload: unknown): string {
    return `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
}