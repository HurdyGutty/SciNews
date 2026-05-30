import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import * as insightApi from '../services/insightApi';
import type { DuplicateCandidate, MustReadPaper, RelatedPaper, TopicTrend } from '../services/insightApi';

type InsightsPanelProps = {
    paperId: string;
    refreshKey?: string | number;
};

type InsightState = {
    related: RelatedPaper[];
    trends: TopicTrend[];
    mustRead: MustReadPaper[];
    duplicates: DuplicateCandidate[];
};

const emptyInsights: InsightState = {
    related: [],
    trends: [],
    mustRead: [],
    duplicates: []
};

type InsightLoadResult = {
    insights: InsightState;
    errors: string[];
};

export function InsightsPanel({ paperId, refreshKey }: InsightsPanelProps) {
    const [insights, setInsights] = useState<InsightState>(emptyInsights);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);

    useEffect(() => {
        let isActive = true;

        async function loadInsights() {
            setIsLoading(true);
            setErrors([]);

            try {
                const result = await loadInsightSections(paperId);

                if (!isActive) {
                    return;
                }

                setInsights(result.insights);
                setErrors(result.errors);
            } catch (loadError) {
                if (isActive) {
                    setErrors([loadError instanceof Error ? loadError.message : 'Unable to load insights.']);
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        void loadInsights();

        return () => {
            isActive = false;
        };
    }, [paperId, refreshKey]);

    return (
        <section className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold">Discovery insights</h3>
                    <p className="mt-1 text-sm text-slate-400">Personalized recommendations, trends, must-read scores, and duplicate warnings.</p>
                </div>
                {isLoading ? <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">Loading insights...</span> : null}
            </div>

            {errors.length > 0 ? (
                <div className="mt-4 rounded-lg bg-amber-950/70 p-3 text-sm text-amber-100">
                    <p className="font-medium">Some insight sections could not be loaded.</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-100/90">
                        {errors.map((error) => (
                            <li key={error}>{error}</li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
                <InsightCard title="Related papers" emptyText="No related papers found.">
                    {insights.related.map((paper) => (
                        <li key={paper.paperId} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <Link className="font-medium text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(paper.paperId)}`}>
                                {paper.title}
                            </Link>
                            <p className="mt-1 text-xs text-slate-400">Score {paper.score.toFixed(1)} · {formatReasons(paper.reasons)}</p>
                        </li>
                    ))}
                </InsightCard>

                <InsightCard title="Topic trends" emptyText="No trend data available.">
                    {insights.trends.slice(0, 5).map((trend) => (
                        <li key={trend.topicId} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm">
                            <span className="text-slate-200">{trend.topicName}</span>
                            <span className="rounded-full bg-cyan-950 px-2 py-1 text-xs text-cyan-200">{trend.paperCount} papers</span>
                        </li>
                    ))}
                </InsightCard>

                <InsightCard title="Must-read papers" emptyText="No must-read scores available.">
                    {insights.mustRead.map((paper) => (
                        <li key={paper.paperId} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <Link className="font-medium text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(paper.paperId)}`}>
                                {paper.title}
                            </Link>
                            <p className="mt-1 text-xs text-slate-400">Must-read score {paper.score.toFixed(1)}</p>
                        </li>
                    ))}
                </InsightCard>

                <InsightCard title="Duplicate candidates" emptyText="No duplicate candidates detected.">
                    {insights.duplicates.slice(0, 5).map((candidate) => (
                        <li key={`${candidate.leftPaperId}-${candidate.rightPaperId}`} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-300">
                            <Link className="font-medium text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(candidate.leftPaperId)}`}>
                                {candidate.leftPaperId}
                            </Link>{' '}
                            ↔{' '}
                            <Link className="font-medium text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(candidate.rightPaperId)}`}>
                                {candidate.rightPaperId}
                            </Link>
                            <p className="mt-1 text-xs text-slate-400">Similarity {candidate.score.toFixed(2)} · {formatReasons(candidate.reasons)}</p>
                        </li>
                    ))}
                </InsightCard>
            </div>
        </section>
    );
}

async function loadInsightSections(paperId: string): Promise<InsightLoadResult> {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [related, trends, mustRead, duplicates] = await Promise.allSettled([
        insightApi.getRelatedPapers(paperId, 5),
        insightApi.getTopicTrends(since),
        insightApi.getMustReadPapers(5),
        insightApi.getDuplicateCandidates(0.6)
    ] as const);

    return {
        insights: {
            related: related.status === 'fulfilled' ? related.value.related : [],
            trends: trends.status === 'fulfilled' ? trends.value.trends : [],
            mustRead: mustRead.status === 'fulfilled' ? mustRead.value.items : [],
            duplicates: duplicates.status === 'fulfilled' ? duplicates.value.candidates : []
        },
        errors: [
            formatSettledError('Related papers', related),
            formatSettledError('Topic trends', trends),
            formatSettledError('Must-read papers', mustRead),
            formatSettledError('Duplicate candidates', duplicates)
        ].filter((message): message is string => Boolean(message))
    };
}

function formatSettledError(label: string, result: PromiseSettledResult<unknown>): string | null {
    if (result.status === 'fulfilled') {
        return null;
    }

    const message = result.reason instanceof Error ? result.reason.message : 'Unknown error';
    return `${label}: ${message}`;
}

function InsightCard({ title, emptyText, children }: { title: string; emptyText: string; children: React.ReactNode }) {
    const hasItems = Array.isArray(children) ? children.length > 0 : Boolean(children);

    return (
        <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <h4 className="text-sm font-semibold text-slate-200">{title}</h4>
            {hasItems ? <ul className="mt-3 space-y-2">{children}</ul> : <p className="mt-3 text-sm text-slate-500">{emptyText}</p>}
        </section>
    );
}

function formatReasons(reasons: string[]): string {
    return reasons.length > 0 ? reasons.map((reason) => reason.replace(/_/g, ' ')).join(', ') : 'no reason labels';
}