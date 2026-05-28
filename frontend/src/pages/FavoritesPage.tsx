import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import * as favoriteApi from '../services/favoriteApi';
import type { FavoriteListItem } from '../services/favoriteApi';

export function FavoritesPage() {
    const [favorites, setFavorites] = useState<FavoriteListItem[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [totalItems, setTotalItems] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [isMutating, setIsMutating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadFavorites = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await favoriteApi.listFavorites({ page, pageSize: 10 });
            setFavorites(response.items);
            setTotalPages(response.totalPages);
            setTotalItems(response.totalItems);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : 'Unable to load favorites.');
        } finally {
            setIsLoading(false);
        }
    }, [page]);

    useEffect(() => {
        void loadFavorites();
    }, [loadFavorites]);

    async function handleUnfavorite(paperId: string) {
        setError(null);
        setIsMutating(true);
        try {
            await favoriteApi.unfavoritePaper(paperId);
            await loadFavorites();
        } catch (favoriteError) {
            setError(favoriteError instanceof Error ? favoriteError.message : 'Unable to remove favorite.');
        } finally {
            setIsMutating(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold">Favorites</h2>
                    <p className="mt-2 text-sm text-slate-300">Review papers you saved for later reading.</p>
                </div>
                <Link className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-cyan-400" to="/papers">
                    Browse papers
                </Link>
            </div>

            {error ? <p className="mt-4 rounded-lg bg-red-950/70 p-3 text-sm text-red-200">{error}</p> : null}
            {isLoading ? <p className="mt-4 text-sm text-slate-400">Loading favorites...</p> : null}

            <div className="mt-6 grid gap-4">
                {favorites.map((favorite) => (
                    <article key={favorite.paperId} className="rounded-xl border border-slate-800 bg-slate-950/70 p-5">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                            <div>
                                <Link className="text-lg font-semibold text-cyan-200 hover:text-cyan-100" to={`/papers/${encodeURIComponent(favorite.paperId)}`}>
                                    {favorite.paper.title}
                                </Link>
                                <p className="mt-2 text-sm text-slate-400">
                                    {favorite.paper.authors.join(', ') || 'Unknown authors'} · {new Date(favorite.paper.publishDate).toLocaleDateString()}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">Saved {new Date(favorite.createdAt).toLocaleString()}</p>
                            </div>
                            <button
                                className="rounded-lg border border-red-900 px-3 py-2 text-sm text-red-200 disabled:cursor-not-allowed disabled:opacity-60"
                                onClick={() => void handleUnfavorite(favorite.paperId)}
                                disabled={isMutating}
                            >
                                Remove
                            </button>
                        </div>

                        {favorite.paper.summary ? <p className="mt-4 text-sm text-slate-300">{favorite.paper.summary}</p> : null}

                        <a className="mt-4 inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm text-cyan-200 hover:border-cyan-400" href={favorite.paper.sourceLink} target="_blank" rel="noreferrer">
                            View on arXiv
                        </a>
                    </article>
                ))}
            </div>

            {!isLoading && favorites.length === 0 ? <p className="mt-6 text-sm text-slate-400">No favorites yet.</p> : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-400">
                    Page {page} of {Math.max(totalPages, 1)} · {totalItems} favorites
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