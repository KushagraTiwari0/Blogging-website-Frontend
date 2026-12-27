import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE_URL } from "../constants";

const normalizeFilters = (filters = {}) => {
  const feed = Boolean(filters.feed);
  const defaultSort = feed ? "date" : "likes";
  const normalizedSort =
    typeof filters.sort === "string" && filters.sort.trim().toLowerCase() === "date"
      ? "date"
      : typeof filters.sort === "string" && filters.sort.trim().toLowerCase() === "likes"
      ? "likes"
      : defaultSort;

  const limit =
    Number.isFinite(Number(filters.limit)) && Number(filters.limit) > 0
      ? Number(filters.limit)
      : 10;
  const offset =
    Number.isFinite(Number(filters.offset)) && Number(filters.offset) >= 0
      ? Number(filters.offset)
      : 0;

  return {
    feed,
    limit,
    offset,
    tag: filters.tag || "",
    author: filters.author || "",
    favorited: filters.favorited || "",
    sort: normalizedSort,
  };
};

const getAllArticles = async (normalizedFilters) => {
  // Use /feed only when the user is logged-in and wants their feed
  const url = normalizedFilters.feed
    ? `${API_BASE_URL}/api/articles/feed`
    : `${API_BASE_URL}/api/articles`;

  const params = {
    limit: normalizedFilters.limit,
    offset: normalizedFilters.offset,
    sort: normalizedFilters.sort,
  };
  if (normalizedFilters.tag) params.tag = normalizedFilters.tag;
  if (normalizedFilters.author) params.author = normalizedFilters.author;
  if (normalizedFilters.favorited) params.favorited = normalizedFilters.favorited;

  console.log(`[API] Fetching articles: ${url}`, { params });
  const { data } = await axios.get(url, { params });

  return data;
};

function useArticlesQuery(filters) {
  const normalizedFilters = normalizeFilters(filters);

  const {
    isLoading: isArticlesLoading,
    data: articles,
    error: ArticlesError,
  } = useQuery({
    queryKey: ["articles", normalizedFilters],
    queryFn: () => getAllArticles(normalizedFilters),
    refetchOnWindowFocus: false, // Reduced aggressiveness
    staleTime: 300000, // 5 minutes
    gcTime: 600000, // 10 minutes (replaces cacheTime in newer React Query)
  });
  return {
    isArticlesLoading,
    articles,
    ArticlesError,
  };
}

export default useArticlesQuery;
