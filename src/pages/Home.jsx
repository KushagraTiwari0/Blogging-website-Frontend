import classNames from "classnames";
import React from "react";
import { useNavigate } from "react-router-dom";
import { ArticleList, PopularTags, SEO } from "../components";
import { useArticlesQuery, useAuth } from "../hooks";
import axios from "axios";
import { API_BASE_URL } from "../constants";

const initialFilters = { tag: "", offset: 0, limit: 10, feed: false, sort: "likes" };

const normalizeSort = (value) => (value === "date" ? "date" : "likes");

const loadSavedFilters = (isAuth) => {
  try {
    const raw = sessionStorage.getItem("blogging_home_filters");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const limit = Number(parsed.limit);
        const offset = Number(parsed.offset);
        return {
          ...initialFilters,
          tag: typeof parsed.tag === "string" ? parsed.tag : "",
          limit: Number.isFinite(limit) && limit > 0 ? limit : initialFilters.limit,
          offset: Number.isFinite(offset) && offset >= 0 ? offset : 0,
          feed: isAuth ? Boolean(parsed.feed) : false,
          sort: normalizeSort(parsed.sort),
        };
      }
    }
  } catch {}
  return { ...initialFilters, feed: isAuth };
};

const BANNER_TEXTS = [
  "A place to share your knowledge.",
  "Discover stories, thinking, and expertise.",
  "Connect with a community of readers and writers.",
  "Read, write, and deepen your understanding.",
  "Your ideas, your voice, your platform."
];

function Typewriter({ texts }) {
  const [textIndex, setTextIndex] = React.useState(0);
  const [charIndex, setCharIndex] = React.useState(0);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [blink, setBlink] = React.useState(true);

  React.useEffect(() => {
    const blinkInterval = setInterval(() => setBlink(b => !b), 500);
    return () => clearInterval(blinkInterval);
  }, []);

  React.useEffect(() => {
    const currentText = texts[textIndex];
    let speed = isDeleting ? 40 : 80;
    
    if (!isDeleting && charIndex === currentText.length) {
      speed = 2500; // Pause at the end of typing
      const timeout = setTimeout(() => setIsDeleting(true), speed);
      return () => clearTimeout(timeout);
    }
    
    if (isDeleting && charIndex === 0) {
      setIsDeleting(false);
      setTextIndex((prev) => (prev + 1) % texts.length);
      return;
    }
    
    const timeout = setTimeout(() => {
      setCharIndex((prev) => prev + (isDeleting ? -1 : 1));
    }, speed);
    
    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, textIndex, texts]);

  return (
    <span>
      {texts[textIndex].substring(0, charIndex)}
      <span style={{ opacity: blink ? 1 : 0, transition: 'opacity 0.1s' }}>|</span>
    </span>
  );
}

function Home() {
  const { isAuth, authUser } = useAuth();
  const navigate = useNavigate();

  const [filters, setFilters] = React.useState(() => loadSavedFilters(isAuth));
  const [feedEmpty, setFeedEmpty] = React.useState(false);
  const [feedChecked, setFeedChecked] = React.useState(false);
  const [isSortOpen, setIsSortOpen] = React.useState(false);

  const prevAuth = React.useRef(isAuth);
  const sortMenuRef = React.useRef(null);

  const { isArticlesLoading, articles, ArticlesError } = useArticlesQuery(filters);

  // ── Save filters to sessionStorage ─────────────────────────
  React.useEffect(() => {
    sessionStorage.setItem("blogging_home_filters", JSON.stringify(filters));
  }, [filters]);

  // ── Close sort dropdown on outside click or Escape ─────────
  React.useEffect(() => {
    if (!isSortOpen) return;

    const handlePointerDown = (event) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target)) {
        setIsSortOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsSortOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSortOpen]);

  // ── When auth changes reset filters ───────────────────────
  React.useEffect(() => {
    if (prevAuth.current !== isAuth) {
      setFilters((prev) => ({
        ...initialFilters,
        feed: isAuth,
        sort: normalizeSort(prev.sort),
      }));
      setFeedEmpty(false);
      setFeedChecked(false);
      prevAuth.current = isAuth;
    }
  }, [isAuth]);

  // ── Check if Your Feed is empty → fall back to global ─────
  React.useEffect(() => {
    if (!isAuth || !filters.feed || feedChecked) return;

    const token = authUser?.token;
    const config = token ? { headers: { Authorization: `Token ${token}` } } : undefined;
    axios
      .get(`${API_BASE_URL}/api/articles/feed`, config)
      .then(({ data }) => {
        const empty = !data.articles || data.articles.length === 0;
        setFeedEmpty(empty);
        setFeedChecked(true);
        if (empty) {
          setFilters((prev) => ({
            ...initialFilters,
            sort: normalizeSort(prev.sort),
          }));
        }
      })
      .catch(() => {
        setFeedChecked(true);
      });
  }, [isAuth, authUser?.token, filters.feed, feedChecked]);

  function onTagClick(tag) {
    setFilters((prev) => ({
      ...initialFilters,
      tag,
      sort: normalizeSort(prev.sort),
    }));
  }

  function onGlobalFeedClick() {
    setFilters((prev) => ({
      ...initialFilters,
      sort: normalizeSort(prev.sort),
    }));
  }

  function onFeedClick() {
    if (feedEmpty) return;
    setFilters((prev) => ({
      ...initialFilters,
      feed: true,
      sort: normalizeSort(prev.sort),
    }));
  }

  function onSortChange(sort) {
    setFilters((prev) => ({ ...prev, sort: normalizeSort(sort), offset: 0 }));
    setIsSortOpen(false);
  }

  function onPageClick(page) {
    setFilters((prev) => ({ ...prev, offset: page * prev.limit }));
    window.scrollTo(0, 0);
  }

  const isYourFeed = filters.feed && !filters.tag;
  const isGlobalFeed = !filters.feed && !filters.tag;

  const articlesCount = articles?.articlesCount || 0;
  const totalPages = Math.ceil(articlesCount / filters.limit);
  const currentPage = Math.floor(filters.offset / filters.limit);

  return (
    <div className="home-page">
      <SEO
        title="Home"
        description="Discover articles, stories, and insights from writers on any topic. A place to share your knowledge."
        url={window.location.href}
        type="website"
      />
      <div className="banner">
        <div className="container">
          <h1 className="logo-font">Blogging</h1>
          <p><Typewriter texts={BANNER_TEXTS} /></p>
        </div>
      </div>

      <div className="container page">
        <div className="row">
          <div className="col-md-9">
            <div className="feed-toggle" style={{ display: "flex", alignItems: "center", borderBottom: "1px solid var(--rule)" }}>
              <ul className="nav-pills" style={{ flex: 1, borderBottom: "none" }}>
                {isAuth && (
                  <li className="nav-item">
                    <button
                      type="button"
                      onClick={onFeedClick}
                      className={classNames("nav-link", { active: isYourFeed })}
                      title={feedEmpty ? "Follow some authors to see their posts here" : ""}
                    >
                      Your Feed
                      {feedEmpty && feedChecked && (
                        <span className="feed-tab-hint"> (follow someone!)</span>
                      )}
                    </button>
                  </li>
                )}

                <li className="nav-item">
                  <button
                    type="button"
                    onClick={onGlobalFeedClick}
                    className={classNames("nav-link", { active: isGlobalFeed })}
                  >
                    Global Feed
                  </button>
                </li>

                {filters.tag && (
                  <li className="nav-item">
                    <button
                      type="button"
                      className="nav-link active"
                      onClick={() =>
                        setFilters((prev) => ({
                          ...initialFilters,
                          tag: prev.tag,
                          sort: normalizeSort(prev.sort),
                        }))
                      }
                    >
                      # {filters.tag}
                    </button>
                  </li>
                )}
              </ul>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", paddingBottom: "2px", position: "relative" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600 }}>Sort by:</span>
                <div ref={sortMenuRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    aria-haspopup="listbox"
                    aria-expanded={isSortOpen}
                    onClick={() => setIsSortOpen((open) => !open)}
                    style={{
                      cursor: "pointer",
                      fontFamily: "var(--font-ui)",
                      padding: "4px 8px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    {filters.sort === "date" ? "Latest" : "Most Liked"}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                  </button>
                  {isSortOpen && (
                    <div
                      role="listbox"
                      style={{
                        position: "absolute",
                        top: "100%",
                        right: 0,
                        marginTop: "4px",
                        background: "var(--bg)",
                        border: "1px solid var(--black)",
                        zIndex: 1000,
                        minWidth: "120px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                        display: "flex",
                        flexDirection: "column"
                      }}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={filters.sort !== "date"}
                        className="custom-dropdown-item"
                        onClick={() => onSortChange("likes")}
                      >
                        Most Liked
                      </button>
                      <button
                        type="button"
                        role="option"
                        aria-selected={filters.sort === "date"}
                        className="custom-dropdown-item"
                        onClick={() => onSortChange("date")}
                      >
                        Latest
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isAuth && isYourFeed && feedChecked && feedEmpty ? (
              <div className="feed-empty-state">
                <p className="feed-empty-title">Your feed is empty</p>
                <p className="feed-empty-sub">
                  Follow some authors and their posts will appear here.
                  In the meantime, check the{" "}
                  <button className="feed-empty-link" onClick={onGlobalFeedClick}>
                    Global Feed
                  </button>
                  .
                </p>
              </div>
            ) : (
              <>
                <ArticleList 
                   isArticlesLoading={isArticlesLoading}
                   articles={articles}
                   ArticlesError={ArticlesError}
                />
                
                {totalPages > 1 && (
                  <nav>
                    <ul className="pagination">
                      {Array.from({ length: totalPages }, (_, i) => (
                        <li
                          key={i}
                          className={classNames("page-item", { active: i === currentPage })}
                        >
                          <button
                            className="page-link"
                            onClick={() => onPageClick(i)}
                          >
                            {i + 1}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
              </>
            )}
          </div>

          <div className="col-md-3">
            <div className="sidebar">
              <PopularTags onTagClick={onTagClick} />
            </div>
          </div>
        </div>
      </div>

      {/* Floating Write Button */}
      <button 
        onClick={() => navigate("/editor")}
        className="btn btn-lg btn-outline-primary"
        style={{
          position: "fixed",
          bottom: "30px",
          right: "30px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}
        title="Write an article"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9"></path>
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
        </svg>
        Write
      </button>
    </div>
  );
}

export default Home;