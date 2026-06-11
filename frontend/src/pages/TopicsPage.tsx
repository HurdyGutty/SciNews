import { FormEvent, useCallback, useEffect, useState } from 'react';

import { useAuth } from '../hooks/useAuth';
import * as topicApi from '../services/topicApi';
import type { ArxivCategory, Topic } from '../services/topicApi';

type TopicOperation = 'creating' | 'creatingCurated' | `updating:${string}` | `deleting:${string}` | `subscribing:${string}`;

const topicNameRequiredError = 'Topic name is required.';
const categoryRequiredError = 'Select at least one arXiv category.';

export function TopicsPage() {
    const { token, user } = useAuth();
    const [topics, setTopics] = useState<Topic[]>([]);
    const [categories, setCategories] = useState<ArxivCategory[]>([]);
    const [newTopicName, setNewTopicName] = useState('');
    const [newTopicQuery, setNewTopicQuery] = useState('');
    const [newCategoryCodes, setNewCategoryCodes] = useState<string[]>([]);
    const [isCuratedCreateOpen, setIsCuratedCreateOpen] = useState(false);
    const [newCuratedTopicName, setNewCuratedTopicName] = useState('');
    const [newCuratedTopicQuery, setNewCuratedTopicQuery] = useState('');
    const [newCuratedCategoryCodes, setNewCuratedCategoryCodes] = useState<string[]>([]);
    const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [editingQuery, setEditingQuery] = useState('');
    const [editingCategoryCodes, setEditingCategoryCodes] = useState<string[]>([]);
    const [subscribedOnly, setSubscribedOnly] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [activeOperations, setActiveOperations] = useState<TopicOperation[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [pendingDeleteTopicId, setPendingDeleteTopicId] = useState<string | null>(null);

    const isOperationActive = useCallback((operation: TopicOperation) => activeOperations.includes(operation), [activeOperations]);

    const startOperation = useCallback((operation: TopicOperation) => {
        setActiveOperations((current) => current.includes(operation) ? current : [...current, operation]);
    }, []);

    const finishOperation = useCallback((operation: TopicOperation) => {
        setActiveOperations((current) => current.filter((item) => item !== operation));
    }, []);

    const clearTopicNameError = useCallback(() => {
        setError((current) => current === topicNameRequiredError || current === categoryRequiredError ? null : current);
    }, []);

    const toggleCategoryCode = useCallback((code: string, setter: (update: (current: string[]) => string[]) => void) => {
        setter((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code]);
        clearTopicNameError();
    }, [clearTopicNameError]);

    const canManageTopic = useCallback((topic: Topic) => {
        if (!user) {
            return false;
        }

        if (topic.visibility === 'CURATED') {
            return user.role === 'ADMIN';
        }

        return topic.createdByUserId === user.id;
    }, [user]);

    const loadTopics = useCallback(async () => {
        if (!user || !token) {
            setTopics([]);
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const [topicResponse, categoryResponse] = await Promise.all([
                topicApi.listTopics({ subscribedOnly }),
                topicApi.listArxivCategories()
            ]);
            setTopics(topicResponse.topics);
            setCategories(categoryResponse.categories);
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
            setError(topicNameRequiredError);
            return;
        }

        if (newCategoryCodes.length === 0) {
            setError(categoryRequiredError);
            return;
        }

        setError(null);
        setPendingDeleteTopicId(null);
        startOperation('creating');
        try {
            await topicApi.createTopic({
                name: newTopicName,
                query: newTopicQuery.trim() || undefined,
                categoryCodes: newCategoryCodes
            });
            setNewTopicName('');
            setNewTopicQuery('');
            setNewCategoryCodes([]);
            await loadTopics();
        } catch (createError) {
            setError(createError instanceof Error ? createError.message : 'Unable to create topic.');
        } finally {
            finishOperation('creating');
        }
    }

    async function handleCreateCurated(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!newCuratedTopicName.trim()) {
            setError(topicNameRequiredError);
            return;
        }

        if (newCuratedCategoryCodes.length === 0) {
            setError(categoryRequiredError);
            return;
        }

        setError(null);
        setPendingDeleteTopicId(null);
        startOperation('creatingCurated');
        try {
            await topicApi.createCuratedTopic({
                name: newCuratedTopicName,
                query: newCuratedTopicQuery.trim() || undefined,
                categoryCodes: newCuratedCategoryCodes
            });
            setNewCuratedTopicName('');
            setNewCuratedTopicQuery('');
            setNewCuratedCategoryCodes([]);
            setIsCuratedCreateOpen(false);
            await loadTopics();
        } catch (createError) {
            setError(createError instanceof Error ? createError.message : 'Unable to create curated topic.');
        } finally {
            finishOperation('creatingCurated');
        }
    }

    async function handleUpdate(topicId: string) {
        if (!editingName.trim()) {
            setError(topicNameRequiredError);
            return;
        }

        if (editingCategoryCodes.length === 0) {
            setError(categoryRequiredError);
            return;
        }

        const operation: TopicOperation = `updating:${topicId}`;
        setError(null);
        setPendingDeleteTopicId(null);
        startOperation(operation);
        try {
            await topicApi.updateTopic(topicId, {
                name: editingName,
                query: editingQuery.trim() || undefined,
                categoryCodes: editingCategoryCodes
            });
            setEditingTopicId(null);
            setEditingName('');
            setEditingQuery('');
            setEditingCategoryCodes([]);
            await loadTopics();
        } catch (updateError) {
            setError(updateError instanceof Error ? updateError.message : 'Unable to update topic.');
        } finally {
            finishOperation(operation);
        }
    }

    async function handleDelete(topicId: string) {
        if (pendingDeleteTopicId !== topicId) {
            setPendingDeleteTopicId(topicId);
            clearTopicNameError();
            return;
        }

        const operation: TopicOperation = `deleting:${topicId}`;
        setError(null);
        startOperation(operation);
        try {
            await topicApi.deleteTopic(topicId);
            setPendingDeleteTopicId(null);
            await loadTopics();
        } catch (deleteError) {
            setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete topic.');
        } finally {
            finishOperation(operation);
        }
    }

    async function handleSubscription(topic: Topic) {
        const operation: TopicOperation = `subscribing:${topic.id}`;
        setError(null);
        setPendingDeleteTopicId(null);
        startOperation(operation);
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
            finishOperation(operation);
        }
    }

    function handleCancelEdit() {
        setEditingTopicId(null);
        setEditingName('');
        setEditingQuery('');
        setEditingCategoryCodes([]);
        clearTopicNameError();
    }

    if (!user || !token) {
        return (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <h2 className="text-2xl font-semibold">Research topics</h2>
                <p className="mt-3 text-slate-300">Log in to create and follow research topics.</p>
            </section>
        );
    }

    const privateTopics = topics.filter((topic) => topic.visibility === 'USER_PRIVATE');
    const curatedTopics = topics.filter((topic) => topic.visibility === 'CURATED');
    const isAdmin = user.role === 'ADMIN';

    const renderTopicCard = (topic: Topic) => {
        const updateOperation: TopicOperation = `updating:${topic.id}`;
        const deleteOperation: TopicOperation = `deleting:${topic.id}`;
        const subscriptionOperation: TopicOperation = `subscribing:${topic.id}`;
        const isUpdatingTopic = isOperationActive(updateOperation);
        const isDeletingTopic = isOperationActive(deleteOperation);
        const isUpdatingSubscription = isOperationActive(subscriptionOperation);
        const canManage = canManageTopic(topic);

        return <article key={topic.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            {editingTopicId === topic.id ? (
                <div className="flex flex-col gap-2">
                    <input
                        aria-label={`Edit topic name for ${topic.name}`}
                        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                        value={editingName}
                        onChange={(event) => {
                            setEditingName(event.target.value);
                            clearTopicNameError();
                        }}
                        disabled={isUpdatingTopic}
                    />
                    <input
                        aria-label={`Edit topic query for ${topic.name}`}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                        value={editingQuery}
                        onChange={(event) => setEditingQuery(event.target.value)}
                        disabled={isUpdatingTopic}
                    />
                    <fieldset className="rounded-lg border border-slate-800 p-3">
                        <legend className="px-1 text-xs font-medium text-slate-400">arXiv categories</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {categories.map((category) => (
                                <label key={category.code} className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
                                    <input
                                        type="checkbox"
                                        checked={editingCategoryCodes.includes(category.code)}
                                        onChange={() => toggleCategoryCode(category.code, setEditingCategoryCodes)}
                                        disabled={isUpdatingTopic}
                                    />
                                    {category.code}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <div className="flex flex-wrap gap-2">
                        <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleUpdate(topic.id)} disabled={isUpdatingTopic}>
                            {isUpdatingTopic ? 'Saving...' : 'Save'}
                        </button>
                        <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60" onClick={handleCancelEdit} disabled={isUpdatingTopic}>
                            Cancel
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h3 className="font-semibold text-slate-100">{topic.name}</h3>
                        <p className="mt-1 text-xs text-slate-500">{topic.visibility === 'CURATED' ? 'Curated' : 'Private'} · {topic.query}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                            {topic.categories.map((category) => (
                                <span key={category.code} className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">{category.code}</span>
                            ))}
                        </div>
                    </div>
                    <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                        {topic.isSubscribed ? 'Tracked' : 'Available'}
                    </span>
                </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
                <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleSubscription(topic)} disabled={isUpdatingSubscription}>
                    {isUpdatingSubscription ? (topic.isSubscribed ? 'Unsubscribing...' : 'Subscribing...') : (topic.isSubscribed ? 'Unsubscribe' : 'Subscribe')}
                </button>
                {canManage ? (
                    <>
                        <button
                            className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={isUpdatingTopic}
                            onClick={() => {
                                setPendingDeleteTopicId(null);
                                setEditingTopicId(topic.id);
                                setEditingName(topic.name);
                                setEditingQuery(topic.query);
                                setEditingCategoryCodes(topic.categories.map((category) => category.code));
                                clearTopicNameError();
                            }}
                        >
                            Edit
                        </button>
                        {pendingDeleteTopicId === topic.id ? (
                            <>
                                <p className="basis-full rounded-lg border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-sm text-amber-100">
                                    This removes the topic from tracking lists. Fetched papers stay available.
                                </p>
                                <button className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleDelete(topic.id)} disabled={isDeletingTopic}>
                                    {isDeletingTopic ? 'Deleting...' : 'Confirm delete'}
                                </button>
                                <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60" onClick={() => {
                                    setPendingDeleteTopicId(null);
                                    clearTopicNameError();
                                }} disabled={isDeletingTopic}>
                                    Cancel
                                </button>
                            </>
                        ) : (
                            <button className="rounded-lg border border-red-900 px-3 py-2 text-sm text-red-200 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleDelete(topic.id)} disabled={isDeletingTopic}>
                                Delete
                            </button>
                        )}
                    </>
                ) : null}
            </div>
        </article>;
    };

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

            <form className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4" onSubmit={handleCreate}>
                <div>
                    <h3 className="text-lg font-semibold text-slate-100">Create private topic</h3>
                    <p className="mt-1 text-sm text-slate-400">Private topics are visible only to you and are tracked automatically.</p>
                </div>
                <input
                    aria-label="New topic name"
                    aria-invalid={error === 'Topic name is required.' && !newTopicName.trim()}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                    value={newTopicName}
                    onChange={(event) => {
                        setNewTopicName(event.target.value);
                        clearTopicNameError();
                    }}
                    placeholder="Machine Learning"
                    disabled={isOperationActive('creating')}
                />
                <input
                    aria-label="New topic query"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                    value={newTopicQuery}
                    onChange={(event) => setNewTopicQuery(event.target.value)}
                    placeholder="Optional arXiv query; defaults to topic name"
                    disabled={isOperationActive('creating')}
                />
                <fieldset className="rounded-lg border border-slate-800 p-3">
                    <legend className="px-1 text-sm font-medium text-slate-300">arXiv categories</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {categories.map((category) => (
                            <label key={category.code} className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={newCategoryCodes.includes(category.code)}
                                    onChange={() => toggleCategoryCode(category.code, setNewCategoryCodes)}
                                    disabled={isOperationActive('creating')}
                                />
                                {category.code} · {category.label}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div>
                    <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isOperationActive('creating')}>
                        {isOperationActive('creating') ? 'Adding topic...' : 'Add topic'}
                    </button>
                </div>
            </form>

            {isAdmin ? (
                <section className="mt-4 rounded-xl border border-cyan-900/60 bg-cyan-950/20 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h3 className="text-lg font-semibold text-cyan-100">Admin curated topics</h3>
                            <p className="mt-1 text-sm text-cyan-100/70">Create public curated topics that every user can discover and subscribe to.</p>
                        </div>
                        <button
                            className="rounded-lg border border-cyan-700 px-3 py-2 text-sm font-semibold text-cyan-100 disabled:cursor-not-allowed disabled:opacity-60"
                            type="button"
                            onClick={() => {
                                setIsCuratedCreateOpen((current) => !current);
                                clearTopicNameError();
                            }}
                            disabled={isOperationActive('creatingCurated')}
                        >
                            {isCuratedCreateOpen ? 'Cancel curated create' : 'New curated topic'}
                        </button>
                    </div>

                    {isCuratedCreateOpen ? (
                        <form className="mt-4 flex flex-col gap-3" onSubmit={handleCreateCurated}>
                            <input
                                aria-label="New curated topic name"
                                aria-invalid={error === topicNameRequiredError && !newCuratedTopicName.trim()}
                                className="min-w-0 flex-1 rounded-lg border border-cyan-800 bg-slate-950 px-4 py-2 text-slate-100"
                                value={newCuratedTopicName}
                                onChange={(event) => {
                                    setNewCuratedTopicName(event.target.value);
                                    clearTopicNameError();
                                }}
                                placeholder="Foundation Models"
                                disabled={isOperationActive('creatingCurated')}
                            />
                            <input
                                aria-label="New curated topic query"
                                className="rounded-lg border border-cyan-800 bg-slate-950 px-4 py-2 text-slate-100"
                                value={newCuratedTopicQuery}
                                onChange={(event) => setNewCuratedTopicQuery(event.target.value)}
                                placeholder="Optional arXiv query; defaults to curated topic name"
                                disabled={isOperationActive('creatingCurated')}
                            />
                            <fieldset className="rounded-lg border border-cyan-900/70 p-3">
                                <legend className="px-1 text-sm font-medium text-cyan-100">arXiv categories</legend>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {categories.map((category) => (
                                        <label key={category.code} className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
                                            <input
                                                type="checkbox"
                                                checked={newCuratedCategoryCodes.includes(category.code)}
                                                onChange={() => toggleCategoryCode(category.code, setNewCuratedCategoryCodes)}
                                                disabled={isOperationActive('creatingCurated')}
                                            />
                                            {category.code} · {category.label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <div>
                                <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isOperationActive('creatingCurated')}>
                                    {isOperationActive('creatingCurated') ? 'Creating curated topic...' : 'Create curated topic'}
                                </button>
                            </div>
                        </form>
                    ) : null}
                </section>
            ) : null}

            {error ? <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200" role="alert">{error}</p> : null}
            {isLoading ? <p className="mt-4 text-sm text-slate-400">Loading topics...</p> : null}

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-800 bg-slate-950/30 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-100">Curated topics</h3>
                            <p className="mt-1 text-sm text-slate-400">Public admin-managed topics available to everyone.</p>
                        </div>
                        <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">{curatedTopics.length}</span>
                    </div>
                    <div className="mt-4 grid gap-3">
                        {curatedTopics.map(renderTopicCard)}
                    </div>
                    {!isLoading && curatedTopics.length === 0 ? (
                        <p className="mt-4 text-sm text-slate-400">
                            {subscribedOnly ? 'You are not tracking any curated topics yet.' : 'No curated topics are available yet.'}
                        </p>
                    ) : null}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-950/30 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-100">Private topics</h3>
                            <p className="mt-1 text-sm text-slate-400">Your personal research topics, separate from curated topics.</p>
                        </div>
                        <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">{privateTopics.length}</span>
                    </div>
                    <div className="mt-4 grid gap-3">
                        {privateTopics.map(renderTopicCard)}
                    </div>
                    {!isLoading && privateTopics.length === 0 ? (
                        <p className="mt-4 text-sm text-slate-400">
                            {subscribedOnly
                                ? 'You are not tracking any private topics yet.'
                                : 'No private topics yet. Add your first private research topic above.'}
                        </p>
                    ) : null}
                </section>
            </div>

            {!isLoading && topics.length === 0 ? (
                <p className="mt-6 text-sm text-slate-400">
                    {subscribedOnly
                        ? 'You are not tracking any topics yet. Switch off tracked-only or subscribe to a topic.'
                        : 'No topics yet. Add your first research topic to start tracking papers.'}
                </p>
            ) : null}
        </section>
    );
}