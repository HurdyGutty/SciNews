import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { InsightsPanel } from '../components/InsightsPanel';
import { useSse, type SseEventEnvelope } from '../hooks/useSse';
import { favoritePaper, unfavoritePaper } from '../services/favoriteApi';
import * as paperApi from '../services/paperApi';
import type { Paper } from '../services/paperApi';

export function PaperDetailPage() {
    const { paperId } = useParams<{ paperId: string }>();
    const { status: sseStatus, lastEvent, error: sseError } = useSse();
    const [paper, setPaper] = useState<Paper | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isMutating, setIsMutating] = useState(false);
    const [isSummarizing, setIsSummarizing] = useState(false);
    const [summaryStatus, setSummaryStatus] = useState<string | null>(null);
    const [liveStatus, setLiveStatus] = useState<string | null>(null);
    const [insightRefreshKey, setInsightRefreshKey] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const autoSummaryRequestedForPaperId = useRef<string | null>(null);

    const loadPaper = useCallback(async () => {
        if (!paperId) {
            setError('Paper id is missing.');
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const response = await paperApi.getPaperDetail(paperId);
            setPaper(response.paper);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : 'Unable to load paper.');
        } finally {
            setIsLoading(false);
        }
    }, [paperId]);

    useEffect(() => {
        void loadPaper();
    }, [loadPaper]);

    useEffect(() => {
        if (!paper || hasValidSummary(paper.summary) || autoSummaryRequestedForPaperId.current === paper.id) {
            return;
        }

        autoSummaryRequestedForPaperId.current = paper.id;
        void generateSummary({ source: 'auto' });
    }, [paper]);

    useEffect(() => {
        if (!lastEvent) {
            return;
        }

        if (lastEvent.type === 'paper.summarized') {
            const summarizedEvent = lastEvent as SseEventEnvelope<'paper.summarized'>;
            if (summarizedEvent.data.paperId === paperId) {
                setLiveStatus('Summary updated live. Refreshing paper details...');
                void loadPaper();
            }
        }

        if (lastEvent.type === 'paper.created' || lastEvent.type === 'paper.summarized' || lastEvent.type === 'fetch.completed') {
            setInsightRefreshKey((current) => current + 1);
        }
    }, [lastEvent, loadPaper, paperId]);

    async function handleFavoriteToggle() {
        if (!paper) {
            return;
        }

        setError(null);
        setIsMutating(true);
        try {
            if (paper.isFavorited) {
                await unfavoritePaper(paper.id);
            } else {
                await favoritePaper(paper.id);
            }
            await loadPaper();
        } catch (favoriteError) {
            setError(favoriteError instanceof Error ? favoriteError.message : 'Unable to update favorite state.');
        } finally {
            setIsMutating(false);
        }
    }

    async function generateSummary(options: { source: 'auto' | 'manual' }) {
        if (!paper) {
            return;
        }

        setError(null);
        setSummaryStatus(options.source === 'auto' ? 'Generating summary with local AI. Please wait...' : null);
        setIsSummarizing(true);
        try {
            const result = await paperApi.summarizePaper(paper.id);
            setSummaryStatus(result.cached ? 'Loaded cached summary.' : 'Generated and cached a new summary.');
            setPaper((current) => current && current.id === result.paperId ? { ...current, summary: result.summary } : current);
        } catch (summaryError) {
            autoSummaryRequestedForPaperId.current = null;
            setError(summaryError instanceof Error ? summaryError.message : 'Unable to summarize paper.');
        } finally {
            setIsSummarizing(false);
        }
    }

    async function handleSummarize() {
        await generateSummary({ source: 'manual' });
    }

    if (isLoading) {
        return <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-slate-300">Loading paper...</p>;
    }

    if (error && !paper) {
        return (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <Link className="text-sm text-cyan-300 hover:text-cyan-200" to="/papers">
                    ← Back to papers
                </Link>
                <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200">{error}</p>
            </section>
        );
    }

    if (!paper) {
        return <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-slate-300">No paper selected.</p>;
    }

    return (
        <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <Link className="text-sm text-cyan-300 hover:text-cyan-200" to="/papers">
                ← Back to papers
            </Link>

            <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-slate-100">{paper.title}</h2>
                    <p className="mt-3 text-sm text-slate-400">
                        {paper.authors.join(', ') || 'Unknown authors'} · {new Date(paper.publishDate).toLocaleDateString()}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleFavoriteToggle()} disabled={isMutating}>
                        {paper.isFavorited ? 'Unfavorite' : 'Favorite'}
                    </button>
                    <button className="rounded-lg bg-cyan-400 px-3 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => void handleSummarize()} disabled={isSummarizing}>
                        {isSummarizing ? 'Generating summary...' : paper.summary ? 'Refresh summary status' : 'Retry summary'}
                    </button>
                </div>
            </div>

            {error ? <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200">{error}</p> : null}
            {summaryStatus ? <p className="mt-4 rounded-lg bg-emerald-950/70 p-3 text-sm text-emerald-200">{summaryStatus}</p> : null}
            <section className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="font-semibold text-slate-200">Live detail updates</h3>
                        <p className="mt-1 text-xs text-slate-400">SSE status: {sseStatus}</p>
                    </div>
                    {liveStatus ? <span className="rounded-full bg-emerald-950 px-3 py-1 text-xs text-emerald-200">{liveStatus}</span> : null}
                </div>
                {sseError ? <p className="mt-3 rounded-lg bg-red-950/70 p-3 text-xs text-red-200">{sseError}</p> : null}
            </section>

            <div className="mt-5 flex flex-wrap gap-2">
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

            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-5">
                <h3 className="text-lg font-semibold">Abstract</h3>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{paper.abstract ?? 'No abstract available.'}</p>
            </section>

            <section className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-5">
                <h3 className="text-lg font-semibold">Summary</h3>
                {isSummarizing && !hasValidSummary(paper.summary) ? (
                    <div className="mt-3 flex items-center gap-3 text-sm leading-6 text-slate-300" role="status">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent" aria-hidden="true" />
                        <span>Generating summary with local AI. Please wait...</span>
                    </div>
                ) : (
                    <p className="mt-3 text-sm leading-6 text-slate-300">{paper.summary ?? 'No summary cached yet.'}</p>
                )}
            </section>

            <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <a className="rounded-lg border border-slate-700 px-3 py-2 text-cyan-200 hover:border-cyan-400" href={paper.sourceLink} target="_blank" rel="noreferrer" title={paper.sourceLink}>
                    View on arXiv
                </a>
                {paper.pdfLink ? (
                    <a className="rounded-lg border border-slate-700 px-3 py-2 text-cyan-200 hover:border-cyan-400" href={paper.pdfLink} target="_blank" rel="noreferrer">
                        Open PDF
                    </a>
                ) : null}
            </div>

            <InsightsPanel paperId={paper.id} refreshKey={insightRefreshKey} />
        </article>
    );
}

function hasValidSummary(summary: string | null): summary is string {
    return typeof summary === 'string' && summary.trim().length > 0;
}