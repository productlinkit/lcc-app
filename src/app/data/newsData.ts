/*
 * News & Announcements — the route bridge.
 *
 * The list and detail pages read the API (GET /news, /news/:slug). The URL
 * scheme is numeric (#/news/3) while the API is keyed by slug, so this module
 * holds the one translation between them and nothing else — the sample
 * articles, the category palette and the Unsplash image helper that used to sit
 * here were fabricated announcements no screen had read since the pages were
 * wired up.
 */

import { content } from "../api/endpoints";
import type { NewsArticle } from "../api/types";

export const NEWS_ROUTE_PAGE_SIZE = 100;

/** The canonical ordering the numeric route ids are positions in. */
export async function newsCatalogue(signal?: AbortSignal): Promise<NewsArticle[]> {
  const page = await content.news({ per_page: NEWS_ROUTE_PAGE_SIZE }, signal);
  return page.data;
}

/** 1-based route id for an article, or its slug when it is not in the catalogue. */
export function newsRouteId(catalogue: NewsArticle[] | undefined, slug: string): string | number {
  const index = catalogue?.findIndex((a) => a.slug === slug) ?? -1;
  return index >= 0 ? index + 1 : slug;
}

/** Slug behind a numeric route id, or undefined when the position is out of range. */
export function newsSlugAt(catalogue: NewsArticle[] | undefined, routeId: number): string | undefined {
  return catalogue?.[routeId - 1]?.slug;
}
