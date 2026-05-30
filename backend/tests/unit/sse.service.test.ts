import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SseService, type SseWritable } from '../../src/services/sse.service.js';

function createWritable(): SseWritable & { write: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> } {
    return {
        write: vi.fn(),
        end: vi.fn()
    };
}

describe('SseService', () => {
    let service: SseService;

    beforeEach(() => {
        service = new SseService(() => 'evt-test');
    });

    it('registers a connection and sends an initial connected event', () => {
        const writable = createWritable();

        const connection = service.connect('user-1', writable);

        expect(service.connectionCount).toBe(1);
        expect(connection.userId).toBe('user-1');
        expect(writable.write).toHaveBeenCalledWith(expect.stringContaining('event: connected'));
        expect(writable.write).toHaveBeenCalledWith(expect.stringContaining('"userId":"user-1"'));
    });

    it('broadcasts typed events to all active connections with an event envelope', () => {
        const first = createWritable();
        const second = createWritable();
        service.connect('user-1', first);
        service.connect('user-2', second);

        service.broadcast('paper.created', { paperId: '2401.12345', title: 'Example', topicIds: ['topic-1'] });

        for (const writable of [first, second]) {
            const message = writable.write.mock.calls.at(-1)?.[0] as string;
            expect(message).toContain('event: paper.created');
            expect(message).toContain('"eventId":"evt-test"');
            expect(message).toContain('"paperId":"2401.12345"');
        }
    });

    it('cleans up disconnected connections and skips them in later broadcasts', () => {
        const writable = createWritable();
        const connection = service.connect('user-1', writable);

        connection.close();
        service.broadcast('fetch.completed', { topicId: 'topic-1', fetchedCount: 2, createdCount: 1, deduplicatedCount: 1 });

        expect(service.connectionCount).toBe(0);
        expect(writable.end).toHaveBeenCalledTimes(1);
        expect(writable.write).toHaveBeenCalledTimes(1);
    });

    it('drops a connection when the initial connected event cannot be written', () => {
        const writable = createWritable();
        writable.write.mockImplementation(() => {
            throw new Error('client disconnected');
        });

        expect(() => service.connect('user-1', writable)).not.toThrow();

        expect(service.connectionCount).toBe(0);
        expect(writable.end).toHaveBeenCalledTimes(1);
    });

    it('continues broadcasting to healthy connections when one write fails', () => {
        const broken = createWritable();
        const healthy = createWritable();
        service.connect('broken-user', broken);
        service.connect('healthy-user', healthy);
        broken.write.mockImplementation(() => {
            throw new Error('write failed');
        });
        healthy.write.mockClear();

        expect(() => service.broadcast('paper.summarized', { paperId: '2401.12345', summaryAvailable: true })).not.toThrow();

        expect(service.connectionCount).toBe(1);
        expect(broken.end).toHaveBeenCalledTimes(1);
        expect(healthy.write).toHaveBeenCalledWith(expect.stringContaining('event: paper.summarized'));
    });

    it('ignores end errors during cleanup', () => {
        const writable = createWritable();
        const connection = service.connect('user-1', writable);
        writable.end.mockImplementation(() => {
            throw new Error('already closed');
        });

        expect(() => connection.close()).not.toThrow();

        expect(service.connectionCount).toBe(0);
    });
});