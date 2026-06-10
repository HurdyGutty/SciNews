import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';
import { useSse, type SseEventEnvelope } from '../hooks/useSse';
import { favoritePaper, unfavoritePaper } from '../services/favoriteApi';
import * as paperApi from '../services/paperApi';
import type { Paper, PaperListQuery } from '../services/paperApi';

type PaperFilters = Pick<PaperListQuery, 'keyword' | 'topicId' | 'category' | 'author' | 'publishedFrom' | 'publishedTo'>;
type PaperTab = 'all' | 'new';

const initialFilters: PaperFilters = {
    keyword: '',
    topicId: '',
    category: '',
    author: '',
    publishedFrom: '',
    publishedTo: ''
};

export function PapersPage() {
    const { user } = useAuth();
    const { status: sseStatus, events: sseEvents, lastEvent, error: sseError } = useSse();
    const [papers, setPapers] = useState<Paper[]>([]);
    const [filters, setFilters] = useState<PaperFilters>(initialFilters);
    const [appliedFilters, setAppliedFilters] = useState<PaperFilters>(initialFilters);
    const [activeTab, setActiveTab] = useState<PaperTab>('all');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [totalItems, setTotalItems] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [isMutating, setIsMutating] = useState(false);
    const [isFetchingPapers, setIsFetchingPapers] = useState(false);
    const [fetchStatus, setFetchStatus] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadPapers = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const newPaperDateRange = activeTab === 'new' ? getNewPaperDateRange() : null;
            const response = await paperApi.listPapers({
                page,
                pageSize: 10,
                keyword: appliedFilters.keyword,
                topicId: appliedFilters.topicId,
                category: appliedFilters.category,
                author: appliedFilters.author,
                publishedFrom: newPaperDateRange?.publishedFrom ?? appliedFilters.publishedFrom,
                publishedTo: newPaperDateRange?.publishedTo ?? appliedFilters.publishedTo
            });

            setPapers(response.items);
            setTotalPages(response.totalPages);
            setTotalItems(response.totalItems);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : 'Unable to load papers.');
        } finally {
            setIsLoading(false);
        }
    }, [activeTab, appliedFilters, page]);

    useEffect(() => {
        void loadPapers();
    }, [loadPapers]);

    useEffect(() => {
        if (lastEvent?.type === 'paper.created' || lastEvent?.type === 'paper.summarized' || lastEvent?.type === 'fetch.completed') {
            void loadPapers();
        }
    }, [lastEvent, loadPapers]);

    function handleSearch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setPage(1);
        setAppliedFilters(filters);
    }

    function handleTabChange(tab: PaperTab) {
        setActiveTab(tab);
        setPage(1);
    }

    async function handleFavoriteToggle(paper: Paper) {
        setError(null);
        setIsMutating(true);
        try {
            if (paper.isFavorited) {
                await unfavoritePaper(paper.id);
            } else {
                await favoritePaper(paper.id);
            }
            await loadPapers();
        } catch (favoriteError) {
            setError(favoriteError instanceof Error ? favoriteError.message : 'Unable to update favorite state.');
        } finally {
            setIsMutating(false);
        }
    }

    async function handleManualFetch() {
        setError(null);
        setFetchStatus(null);
        setIsFetchingPapers(true);
        try {
            const response = await paperApi.triggerPaperFetch(1);
            const completed = response.results.filter((result) => result.status === 'completed');
            const failed = response.results.filter((result) => result.status === 'failed');
            const createdCount = completed.reduce((total, result) => total + result.createdCount, 0);
            const fetchedCount = completed.reduce((total, result) => total + result.fetchedCount, 0);

            setFetchStatus(
                `Fetch finished for ${completed.length} topic(s): ${createdCount} new paper(s), ${fetchedCount} fetched${failed.length ? `, ${failed.length} failed` : ''}.`
            );
            await loadPapers();
        } catch (fetchError) {
            setError(fetchError instanceof Error ? fetchError.message : 'Unable to fetch papers. Admin access is required.');
        } finally {
            setIsFetchingPapers(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold">Papers</h2>
                    <p className="mt-2 text-sm text-slate-300">Browse stored arXiv papers, filter by keyword/category/author, and save favorites.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {user?.role === 'ADMIN' ? (
                        <button
                            className="rounded-lg bg-cyan-400 px-3 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                            onClick={() => void handleManualFetch()}
                            disabled={isFetchingPapers || isLoading}
                        >
                            {isFetchingPapers ? 'Fetching papers...' : 'Admin fetch papers'}
                        </button>
                    ) : null}
                    <Link className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-cyan-400" to="/favorites">
                        View favorites
                    </Link>
                </div>
            </div>

            <form className="mt-6 grid gap-4" onSubmit={handleSearch}>
                <div className="mx-auto grid w-full max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        value={filters.keyword}
                        onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
                        placeholder="Search title or abstract"
                    />
                    <input
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        value={filters.topicId}
                        onChange={(event) => setFilters((current) => ({ ...current, topicId: event.target.value }))}
                        placeholder="Topic ID"
                    />
                    <input
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        value={filters.category}
                        onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
                        placeholder="Category, e.g. cs.AI"
                    />
                    <input
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        value={filters.author}
                        onChange={(event) => setFilters((current) => ({ ...current, author: event.target.value }))}
                        placeholder="Author"
                    />
                </div>
                <div className="mx-auto grid w-full max-w-3xl gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
                    <label className="text-sm font-medium text-slate-300" htmlFor="published-from">
                        Publish date from:
                    </label>
                    <input
                        id="published-from"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        type="date"
                        aria-label="Publish date from"
                        value={filters.publishedFrom}
                        onChange={(event) => setFilters((current) => ({ ...current, publishedFrom: event.target.value }))}
                    />
                    <label className="text-sm font-medium text-slate-300" htmlFor="published-to">
                        to
                    </label>
                    <input
                        id="published-to"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-slate-100"
                        type="date"
                        aria-label="Publish date to"
                        value={filters.publishedTo}
                        onChange={(event) => setFilters((current) => ({ ...current, publishedTo: event.target.value }))}
                    />
                </div>
                <button className="justify-self-center rounded-lg bg-cyan-400 px-6 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isLoading}>
                    {isLoading ? 'Searching...' : 'Search'}
                </button>
            </form>

            <section className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="text-sm font-semibold text-slate-200">Real-time updates</h3>
                        <p className="mt-1 text-xs text-slate-400">SSE status: {sseStatus}</p>
                    </div>
                    {lastEvent ? <span className="rounded-full bg-cyan-950 px-3 py-1 text-xs text-cyan-200">Latest: {formatSseEvent(lastEvent)}</span> : null}
                </div>
                {sseError ? <p className="mt-3 rounded-lg bg-red-950/70 p-3 text-xs text-red-200">{sseError}</p> : null}
                {sseEvents.length > 0 ? (
                    <ul className="mt-3 space-y-2 text-xs text-slate-300">
                        {sseEvents.slice(0, 3).map((event) => (
                            <li key={event.eventId} className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                                {formatSseEvent(event)} · {new Date(event.sentAt).toLocaleTimeString()}
                            </li>
                        ))}
                    </ul>
                ) : null}
                <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Paper list view">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'all'}
                            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === 'all'
                                    ? 'bg-cyan-400 text-slate-950'
                                    : 'border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-200'
                                }`}
                            onClick={() => handleTabChange('all')}
                        >
                            All
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'new'}
                            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === 'new'
                                    ? 'bg-cyan-400 text-slate-950'
                                    : 'border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-200'
                                }`}
                            onClick={() => handleTabChange('new')}
                        >
                            New
                        </button>
                        <span className="text-xs text-slate-400">New shows papers published today or yesterday.</span>
                    </div>
                </div>
            </section>

            {error ? <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200">{error}</p> : null}
            {fetchStatus ? <p className="mt-4 rounded-lg bg-emerald-950/70 p-3 text-sm text-emerald-200">{fetchStatus}</p> : null}
            {isLoading ? <p className="mt-4 text-sm text-slate-400">Loading papers...</p> : null}

            <div className="mt-6 grid gap-4">
                {papers.map((paper) => (
                    <article key={paper.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-5">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                            <div>
                                <Link className="text-lg font-semibold text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(paper.id)}`}>
                                    {paper.title}
                                </Link>
                                <p className="mt-2 text-sm text-slate-400">
                                    {paper.authors.join(', ') || 'Unknown authors'} · {new Date(paper.publishDate).toLocaleDateString()}
                                </p>
                                <a className="mt-1 inline-block text-sm text-cyan-300 hover:text-cyan-200" href={paper.sourceLink} target="_blank" rel="noreferrer">
                                    arXiv: {paper.sourceLink}
                                </a>
                            </div>
                            <button
                                className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                                onClick={() => void handleFavoriteToggle(paper)}
                                disabled={isMutating}
                            >
                                {paper.isFavorited ? 'Unfavorite' : 'Favorite'}
                            </button>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                            {paper.categories.map((category) => (
                                <span key={category} className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                                    {category}
                                </span>
                            ))}
                            {paper.topics.map((topic) => (
                                <span key={topic.id} className="rounded-full bg-cyan-950 px-2 py-1 text-xs text-cyan-200">
                                    {topic.name}
                                </span>
                            ))}
                        </div>

                        {paper.summary ? (
                            <div className="mt-4 text-sm text-slate-300">
                                <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">AI summary</p>
                                <p className="mt-1">{paper.summary}</p>
                            </div>
                        ) : null}
                    </article>
                ))}
            </div>

            {!isLoading && papers.length === 0 ? <p className="mt-6 text-sm text-slate-400">No papers found.</p> : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-400">
                    Page {page} of {Math.max(totalPages, 1)} · {totalItems} papers
                </p>
                <div className="flex gap-2">
                    <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || isLoading}>
                        Previous
                    </button>
                    <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50" onClick={() => setPage((current) => current + 1)} disabled={page >= totalPages || isLoading}>
                        Next
                    </button>
                </div>
            </div>
        </section>
    );
}

function formatSseEvent(event: SseEventEnvelope | null): string {
    if (!event) {
        return 'No events yet';
    }

    switch (event.type) {
        case 'connected':
            return 'Connected to live updates';
        case 'paper.created':
            return `New paper: ${(event as SseEventEnvelope<'paper.created'>).data.title}`;
        case 'paper.summarized':
            return `Summary ready for ${(event as SseEventEnvelope<'paper.summarized'>).data.paperId}`;
        case 'fetch.completed':
            return `Fetch completed: ${(event as SseEventEnvelope<'fetch.completed'>).data.createdCount} new / ${(event as SseEventEnvelope<'fetch.completed'>).data.fetchedCount} fetched`;
        case 'fetch.failed':
            return `Fetch failed: ${(event as SseEventEnvelope<'fetch.failed'>).data.message}`;
        default:
            return event.type;
    }
}

function getNewPaperDateRange(): Pick<PaperListQuery, 'publishedFrom' | 'publishedTo'> {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    return {
        publishedFrom: formatDateInputValue(yesterday),
        publishedTo: formatDateInputValue(today)
    };
}

function formatDateInputValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}