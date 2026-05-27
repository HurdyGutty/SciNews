import { FormEvent, useCallback, useEffect, useState } from 'react';

import { useAuth } from '../hooks/useAuth';
import * as topicApi from '../services/topicApi';
import type { Topic } from '../services/topicApi';

export function TopicsPage() {
    const { token, user } = useAuth();
    const [topics, setTopics] = useState<Topic[]>([]);
    const [newTopicName, setNewTopicName] = useState('');
    const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [subscribedOnly, setSubscribedOnly] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isMutating, setIsMutating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadTopics = useCallback(async () => {
        if (!user || !token) {
            setTopics([]);
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const response = await topicApi.listTopics(subscribedOnly);
            setTopics(response.topics);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : 'Unable to load topics.');
        } finally {
            setIsLoading(false);
        }
    }, [subscribedOnly, token, user]);

    useEffect(() => {
        void loadTopics();
    }, [loadTopics]);

    async function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!newTopicName.trim()) {
            return;
        }

        setError(null);
        setIsMutating(true);
        try {
            await topicApi.createTopic({ name: newTopicName });
            setNewTopicName('');
            await loadTopics();
        } catch (createError) {
            setError(createError instanceof Error ? createError.message : 'Unable to create topic.');
        } finally {
            setIsMutating(false);
        }
    }

    async function handleUpdate(topicId: string) {
        if (!editingName.trim()) {
            return;
        }

        setError(null);
        setIsMutating(true);
        try {
            await topicApi.updateTopic(topicId, { name: editingName });
            setEditingTopicId(null);
            setEditingName('');
            await loadTopics();
        } catch (updateError) {
            setError(updateError instanceof Error ? updateError.message : 'Unable to update topic.');
        } finally {
            setIsMutating(false);
        }
    }

    async function handleDelete(topicId: string) {
        setError(null);
        setIsMutating(true);
        try {
            await topicApi.deleteTopic(topicId);
            await loadTopics();
        } catch (deleteError) {
            setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete topic.');
        } finally {
            setIsMutating(false);
        }
    }

    async function handleSubscription(topic: Topic) {
        setError(null);
        setIsMutating(true);
        try {
            if (topic.isSubscribed) {
                await topicApi.unsubscribeFromTopic(topic.id);
            } else {
                await topicApi.subscribeToTopic(topic.id);
            }
            await loadTopics();
        } catch (subscriptionError) {
            setError(subscriptionError instanceof Error ? subscriptionError.message : 'Unable to update subscription.');
        } finally {
            setIsMutating(false);
        }
    }

    if (!user || !token) {
        return (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <h2 className="text-2xl font-semibold">Research topics</h2>
                <p className="mt-3 text-slate-300">Log in to create and follow research topics.</p>
            </section>
        );
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl lg:col-span-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold">Research topics</h2>
                    <p className="mt-2 text-sm text-slate-300">Create topics and choose which ones SciNews should track for you.</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                    <input
                        type="checkbox"
                        checked={subscribedOnly}
                        onChange={(event) => setSubscribedOnly(event.target.checked)}
                    />
                    Show tracked only
                </label>
            </div>

            <form className="mt-6 flex flex-col gap-3 sm:flex-row" onSubmit={handleCreate}>
                <input
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                    value={newTopicName}
                    onChange={(event) => setNewTopicName(event.target.value)}
                    placeholder="Machine Learning"
                />
                <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isMutating}>
                    {isMutating ? 'Saving...' : 'Add topic'}
                </button>
            </form>

            {error ? <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200">{error}</p> : null}
            {isLoading ? <p className="mt-4 text-sm text-slate-400">Loading topics...</p> : null}

            <div className="mt-6 grid gap-3 md:grid-cols-2">
                {topics.map((topic) => (
                    <article key={topic.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                        {editingTopicId === topic.id ? (
                            <div className="flex gap-2">
                                <input
                                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                                    value={editingName}
                                    onChange={(event) => setEditingName(event.target.value)}
                                />
                                <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleUpdate(topic.id)} disabled={isMutating}>
                                    Save
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold text-slate-100">{topic.name}</h3>
                                    <p className="mt-1 text-xs text-slate-500">{topic.normalizedName}</p>
                                </div>
                                <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                                    {topic.isSubscribed ? 'Tracked' : 'Available'}
                                </span>
                            </div>
                        )}

                        <div className="mt-4 flex flex-wrap gap-2">
                            <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleSubscription(topic)} disabled={isMutating}>
                                {topic.isSubscribed ? 'Unsubscribe' : 'Subscribe'}
                            </button>
                            <button
                                className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={isMutating}
                                onClick={() => {
                                    setEditingTopicId(topic.id);
                                    setEditingName(topic.name);
                                }}
                            >
                                Edit
                            </button>
                            <button className="rounded-lg border border-red-900 px-3 py-2 text-sm text-red-200 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleDelete(topic.id)} disabled={isMutating}>
                                Delete
                            </button>
                        </div>
                    </article>
                ))}
            </div>

            {!isLoading && topics.length === 0 ? <p className="mt-6 text-sm text-slate-400">No topics found.</p> : null}
        </section>
    );
}