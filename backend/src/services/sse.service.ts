import { randomUUID } from 'node:crypto';

export type SseEventMap = {
    connected: { userId: string; connectedAt: string };
    'paper.created': { paperId: string; title: string; topicIds: string[] };
    'paper.summarized': { paperId: string; summaryAvailable: boolean };
    'fetch.completed': { topicId: string; fetchedCount: number; createdCount: number; deduplicatedCount: number };
    'fetch.failed': { topicId: string; code: string; message: string };
};

export type SseEventName = keyof SseEventMap;

export type SseWritable = {
    write(chunk: string): unknown;
    end(): unknown;
};

export type SseConnection = {
    id: string;
    userId: string;
    close(): void;
};

type EventIdFactory = () => string;

export class SseService {
    private readonly connections = new Map<string, { userId: string; writable: SseWritable }>();
    private connectionSequence = 0;

    constructor(private readonly createEventId: EventIdFactory = randomUUID) { }

    get connectionCount(): number {
        return this.connections.size;
    }

    connect(userId: string, writable: SseWritable): SseConnection {
        const id = `${this.createEventId()}-${++this.connectionSequence}`;
        this.connections.set(id, { userId, writable });

        this.writeRaw(writable, 'connected', { userId, connectedAt: new Date().toISOString() });

        return {
            id,
            userId,
            close: () => this.disconnect(id)
        };
    }

    disconnect(connectionId: string): void {
        const connection = this.connections.get(connectionId);
        if (!connection) {
            return;
        }

        this.connections.delete(connectionId);
        connection.writable.end();
    }

    broadcast<EventName extends Exclude<SseEventName, 'connected'>>(event: EventName, data: SseEventMap[EventName]): void {
        for (const connection of this.connections.values()) {
            this.writeRaw(connection.writable, event, data);
        }
    }

    private writeRaw<EventName extends SseEventName>(writable: SseWritable, event: EventName, data: SseEventMap[EventName]): void {
        const payload = {
            eventId: this.createEventId(),
            sentAt: new Date().toISOString(),
            data
        };

        writable.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    }
}

export const sseService = new SseService();