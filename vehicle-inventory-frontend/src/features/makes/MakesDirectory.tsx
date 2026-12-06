import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { GRAPHQL_URL } from "../../lib/graphql-client";
import { fetchMakes, PAGE_SIZE } from "./api/vehicle-api";
import type { Make } from "./types";

const FAVORITES_KEY = "motor-index-favorites";

function readFavorites(): string[] {
  try {
    const saved = localStorage.getItem(FAVORITES_KEY);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.every((id) => typeof id === "string")
      ? parsed
      : [];
  } catch {
    return [];
  }
}

function CarsDirectory() {
  const [makes, setMakes] = useState<Make[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"name" | "types">("name");
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState("");
  const [selected, setSelected] = useState<Make | null>(null);
  const deferredQuery = useDeferredValue(query);
  const searchInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);

  const loadPage = useCallback(async (offset: number, initial: boolean) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (initial) setLoading(true);
    else setLoadingMore(true);
    setError("");

    try {
      const page = await fetchMakes(offset, controller.signal);
      setMakes((current) => {
        const merged = initial ? page : [...current, ...page];
        const byId = new Map(merged.map((make) => [make.makeId, make]));
        return [...byId.values()];
      });
      setHasMore(page.length === PAGE_SIZE);
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) {
        setError(cause instanceof Error ? cause.message : "Unable to load vehicle makes.");
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadPage(0, true);
    return () => {
      const activeRequest = request.current;
      request.current = null;
      activeRequest?.abort();
    };
  }, [loadPage]);

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      } else if (event.key === "Escape") {
        setSelected(null);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const visibleMakes = useMemo(() => {
    const normalized = deferredQuery.trim().toLocaleLowerCase();
    return makes
      .filter((make) => (!favoritesOnly || favorites.includes(make.makeId)))
      .filter((make) => !normalized || make.makeName.toLocaleLowerCase().includes(normalized) || make.makeId.includes(normalized))
      .filter((make) => !typeFilter || make.vehicleTypes.some((type) => type.typeName === typeFilter))
      .sort((a, b) => sort === "name"
        ? a.makeName.localeCompare(b.makeName) || a.makeId.localeCompare(b.makeId)
        : b.vehicleTypes.length - a.vehicleTypes.length || a.makeName.localeCompare(b.makeName));
  }, [deferredQuery, favorites, favoritesOnly, makes, sort, typeFilter]);

  const toggleFavorite = (makeId: string) => {
    setFavorites((current) => current.includes(makeId)
      ? current.filter((id) => id !== makeId)
      : [...current, makeId]);
  };

  const totalTypes = makes.reduce((total, make) => total + make.vehicleTypes.length, 0);
  const typeInsights = useMemo(() => {
    const counts = new Map<string, number>();
    for (const make of makes) {
      const makeTypes = new Set(make.vehicleTypes.map((type) => type.typeName));
      for (const typeName of makeTypes) {
        counts.set(typeName, (counts.get(typeName) ?? 0) + 1);
      }
    }
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  }, [makes]);
  const leadingTypeCount = typeInsights[0]?.[1] ?? 1;
  const versatileMakes = useMemo(
    () => [...makes].sort((a, b) => b.vehicleTypes.length - a.vehicleTypes.length || a.makeName.localeCompare(b.makeName)).slice(0, 3),
    [makes],
  );
  const averageTypes = makes.length ? (totalTypes / makes.length).toFixed(1) : "0.0";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Vehicle Inventory home">
          <span className="brand-mark">
            <img src="/vehicle-inventory-mark.svg" alt="" width="24" height="24" />
          </span>
          <span className="brand-name">vehicle<span> inventory</span></span>
        </a>

        <div className="side-label">WORKSPACE</div>
        <button
          className={`side-link ${favoritesOnly ? "" : "active"}`}
          type="button"
          onClick={() => setFavoritesOnly(false)}
          aria-label="Directory"
          aria-current={favoritesOnly ? undefined : "page"}
        >
          <Icon name="grid" size={17} /> <span>Directory</span>
          <span className="side-count">{makes.length || "—"}</span>
        </button>
        <button
          className={`side-link ${favoritesOnly ? "active" : ""}`}
          type="button"
          onClick={() => setFavoritesOnly((value) => !value)}
          aria-label="Saved makes"
          aria-current={favoritesOnly ? "page" : undefined}
        >
          <Icon name="heart" size={17} /> <span>Saved makes</span>
          {favorites.length > 0 && <span className="side-count">{favorites.length}</span>}
        </button>

        <div className="sidebar-bottom">
          <div className="service-indicator"><span className={`status-dot ${error ? "offline" : ""}`} /> API {error ? "unavailable" : "connected"}</div>
          <p>Data provided by<br /><strong>NHTSA vPIC</strong></p>
          <span className="sidebar-version">VEHICLE INVENTORY <span>·</span> 01</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14} /><strong>Vehicle directory</strong></div>
          <div className="topbar-meta"><span className="live-dot" /> LIVE DATA <span className="topbar-divider" /> NHTSA vPIC</div>
        </header>

        <div className="page-wrap">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> VEHICLE INVENTORY</div>
              <h1>Manufacturer<br /><span>directory.</span></h1>
              <p className="hero-description">Browse vehicle makes and their registered types, all in one place.</p>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="art-ring ring-one" />
              <div className="art-ring ring-two" />
              <div className="art-number">01<span>/03</span></div>
              <svg className="art-car" viewBox="0 0 460 180" fill="none">
                <path d="M39 121c7-21 25-35 48-40l46-10 42-45c8-9 19-14 31-14h74c19 0 36 8 49 22l39 42 38 12c16 5 26 19 26 36v18H31l8-21Z" fill="#c6d0ce" />
                <path d="m146 68 39-41c6-7 14-10 23-10h75c15 0 28 6 38 17l30 34H146Z" fill="#172521" />
                <path d="M218 19v49m69-48 34 48" stroke="#60706a" strokeWidth="3" />
                <path d="M40 118h43m-20 27h50m229 0h77" stroke="#f1a767" strokeWidth="4" strokeLinecap="round" />
                <circle cx="111" cy="143" r="25" fill="#1e2926" /><circle cx="111" cy="143" r="11" fill="#aebbb7" />
                <circle cx="362" cy="143" r="25" fill="#1e2926" /><circle cx="362" cy="143" r="11" fill="#aebbb7" />
                <path d="M53 109c10-15 24-23 42-27l45-9m221 4 40 14" stroke="#e4ece8" strokeWidth="2" opacity=".8" />
              </svg>
              <div className="art-caption">BUILT FOR THE<br />CURIOUS ONES.</div>
            </div>
          </section>

          <section className="stats-row" aria-label="Directory statistics">
            <article className="stat-card">
              <span className="stat-label">MAKES LOADED</span>
              <strong>{loading && makes.length === 0 ? "—" : makes.length.toLocaleString()}</strong>
              <span className="stat-foot"><span className="stat-mark green-mark" /> {hasMore ? "First page loaded" : "Full directory loaded"}</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">VEHICLE TYPES</span>
              <strong>{loading && makes.length === 0 ? "—" : totalTypes.toLocaleString()}</strong>
              <span className="stat-foot">Across loaded manufacturers</span>
            </article>
            <article className="stat-card stat-card-accent">
              <span className="stat-label">YOUR SHORTLIST</span>
              <strong>{favorites.length.toString().padStart(2, "0")}</strong>
              <span className="stat-foot"><span className="stat-mark amber-mark" /> Saved for later</span>
            </article>
          </section>

          <section className="signal-board" aria-label="Catalog insights">
            <div className="signal-panel classification-panel">
              <div className="signal-panel-heading">
                <div>
                  <div className="section-kicker">LIVE FROM THE INDEX</div>
                  <h2>Catalog signals<span className="signal-pulse" /></h2>
                </div>
                <span className="signal-scope">{makes.length} MAKES SCANNED</span>
              </div>
              <p className="signal-description">Most common vehicle classifications in the records currently loaded.</p>
              {typeInsights.length ? (
                <div className="classification-list">
                  {typeInsights.map(([name, count], index) => (
                    <button
                      type="button"
                      key={name}
                      className={`classification-row ${typeFilter === name ? "selected" : ""}`}
                      onClick={() => setTypeFilter((current) => current === name ? "" : name)}
                      aria-pressed={typeFilter === name}
                    >
                      <span className="classification-rank">0{index + 1}</span>
                      <span className="classification-name">{name}</span>
                      <span className="classification-track"><span style={{ width: `${Math.max(8, count / leadingTypeCount * 100)}%` }} /></span>
                      <span className="classification-count">{count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="insight-empty">Classification insights appear when vehicle records are available.</div>
              )}
              <div className="insight-footnote">Select a classification to filter the directory.</div>
            </div>

            <div className="signal-panel leaders-panel">
              <div className="section-kicker">HIGH-DENSITY RECORDS</div>
              <h2>Broadest portfolios</h2>
              <p className="signal-description">Makes with the most registered vehicle types.</p>
              {versatileMakes.length ? (
                <ol className="leader-list">
                  {versatileMakes.map((make, index) => (
                    <li key={make.makeId}>
                      <span className="leader-rank">0{index + 1}</span>
                      <button type="button" className="leader-name" onClick={() => setSelected(make)}>{make.makeName.toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())}</button>
                      <span className="leader-count">{make.vehicleTypes.length}<small> TYPES</small></span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="insight-empty">Portfolio leaders appear when vehicle records are available.</div>
              )}
              <div className="portfolio-average"><span>AVERAGE TYPES / MAKE</span><strong>{averageTypes}</strong></div>
            </div>
          </section>

          <section className="directory-section" aria-labelledby="directory-title">
            <div className="section-heading">
              <div>
                <div className="section-kicker">EXPLORE THE DATABASE</div>
                <h2 id="directory-title">{favoritesOnly ? "Saved makes" : "Manufacturer directory"}<span className="result-count">{visibleMakes.length}</span></h2>
              </div>
              <button className="refresh-button" type="button" onClick={() => void loadPage(0, true)} disabled={loading} aria-label="Refresh directory">
                <Icon name="refresh" size={16} /><span>Refresh</span>
              </button>
            </div>

            <div className="toolbar">
              <label className="search-box">
                <Icon name="search" size={18} />
                <input
                  ref={searchInput}
                  type="search"
                  placeholder="Search makes or NHTSA ID..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Search makes or NHTSA ID"
                />
                {query && <button className="clear-search" type="button" onClick={() => setQuery("")} aria-label="Clear search"><Icon name="close" size={14} /></button>}
                <kbd>⌘ K</kbd>
              </label>
              <label className="sort-control">
                <span>SORT</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as "name" | "types")} aria-label="Sort manufacturers">
                  <option value="name">Name A–Z</option>
                  <option value="types">Most vehicle types</option>
                </select>
              </label>
            </div>
            <div className="filter-summary">
              <span>{query || typeFilter || favoritesOnly ? `${visibleMakes.length} MATCHING RECORDS` : `${visibleMakes.length} RECORDS IN VIEW`}</span>
              <span className="filter-spacer" />
              {typeFilter && <button type="button" className="active-filter" onClick={() => setTypeFilter("")}>{typeFilter}<Icon name="close" size={12} /></button>}
              {query && <button type="button" className="clear-filters" onClick={() => setQuery("")}>Clear search</button>}
              {typeFilter && <button type="button" className="clear-filters" onClick={() => setTypeFilter("")}>Clear type</button>}
              {favoritesOnly && <span className="filter-mode">SHORTLIST</span>}
            </div>

            {error && (
              <div className="error-state" role="alert">
                <div className="error-icon">!</div>
                <div><strong>Couldn’t load the directory</strong><p>{error} Check that the backend is running at {GRAPHQL_URL}.</p></div>
                <button type="button" onClick={() => void loadPage(0, true)}>Try again</button>
              </div>
            )}

            {loading && makes.length === 0 ? (
              <div className="make-grid" aria-label="Loading manufacturers">
                {Array.from({ length: 8 }, (_, index) => <div className="skeleton-card" key={index}><div className="skeleton-line short" /><div className="skeleton-line" /><div className="skeleton-pill" /></div>)}
              </div>
            ) : visibleMakes.length === 0 && !error ? (
              <div className="empty-state"><div className="empty-symbol"><Icon name={favoritesOnly ? "heart" : "search"} size={22} /></div><h3>{favoritesOnly ? "No saved makes yet" : "No makes found"}</h3><p>{favoritesOnly ? "Save a manufacturer with the heart icon to build your shortlist." : "Try another name or NHTSA identifier."}</p></div>
            ) : (
              <div className="make-grid">
                {visibleMakes.map((make, index) => (
                  <article
                    className="make-card"
                    key={make.makeId}
                    style={{ animationDelay: `${Math.min(index % 20, 10) * 28}ms` }}
                    onClick={() => setSelected(make)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(make);
                      }
                    }}
                    tabIndex={0}
                    aria-label={`${make.makeName}, ${make.vehicleTypes.length} vehicle types`}
                  >
                    <div className="card-topline"><span className="make-index">MI / {String(index + 1).padStart(3, "0")}</span><button type="button" className={`favorite-button ${favorites.includes(make.makeId) ? "is-favorite" : ""}`} onClick={(event) => { event.stopPropagation(); toggleFavorite(make.makeId); }} aria-label={favorites.includes(make.makeId) ? `Remove ${make.makeName} from saved makes` : `Save ${make.makeName}`} aria-pressed={favorites.includes(make.makeId)}><Icon name="heart" size={17} /></button></div>
                    <h3>{make.makeName.toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())}</h3>
                    <div className="make-id">NHTSA ID <span>{make.makeId}</span></div>
                    <div className="card-footer"><span className="type-count"><span className="type-indicator" />{make.vehicleTypes.length} vehicle {make.vehicleTypes.length === 1 ? "type" : "types"}</span><button className="card-arrow" type="button" aria-label={`View ${make.makeName} details`} onClick={(event) => { event.stopPropagation(); setSelected(make); }}><Icon name="arrow" size={16} /></button></div>
                  </article>
                ))}
              </div>
            )}

            {hasMore && !favoritesOnly && !loading && makes.length > 0 && (
              <div className="load-more-wrap"><button className="load-more" type="button" disabled={loadingMore} onClick={() => void loadPage(makes.length, false)}>{loadingMore ? <><span className="button-spinner" /> Loading next batch</> : <>Load next 100 makes <span>({makes.length} indexed)</span><Icon name="arrow" size={16} /></>}</button><span className="load-more-hint">Fetching only when requested keeps the index quick.</span></div>
            )}
            {!hasMore && makes.length > 0 && <p className="end-note">You’re all caught up — {makes.length} manufacturers in the directory.</p>}
          </section>

          <footer className="page-footer"><span>© VEHICLE INVENTORY 2026</span><span>DATA FROM NHTSA vPIC API</span><a href="https://vpic.nhtsa.dot.gov/" target="_blank" rel="noreferrer">VISIT SOURCE <Icon name="arrow" size={13} /></a></footer>
        </div>
      </main>

      {selected && (
        <div className="detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="detail-top"><span className="detail-overline">MANUFACTURER PROFILE</span><button type="button" className="close-button" onClick={() => setSelected(null)} aria-label="Close manufacturer details"><Icon name="close" /></button></div>
            <div className="detail-monogram">{selected.makeName.slice(0, 1)}</div>
            <div className="detail-id">NHTSA IDENTIFIER / {selected.makeId}</div>
            <h2 id="detail-title">{selected.makeName.toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())}</h2>
            <div className="detail-divider" />
            <div className="types-heading"><div><span className="section-kicker">REGISTERED CATEGORIES</span><h3>Vehicle types</h3></div><span className="types-total">{selected.vehicleTypes.length.toString().padStart(2, "0")}</span></div>
            {selected.vehicleTypes.length ? (
              <ul className="type-list">{selected.vehicleTypes.map((type) => <li key={`${type.typeId}-${type.typeName}`}><span className="type-bullet" /><span>{type.typeName}</span><code>{type.typeId}</code></li>)}</ul>
            ) : <p className="no-types">No vehicle types are listed for this manufacturer.</p>}
            <button type="button" className={`save-profile ${favorites.includes(selected.makeId) ? "saved" : ""}`} onClick={() => toggleFavorite(selected.makeId)}><Icon name="heart" size={17} />{favorites.includes(selected.makeId) ? "Saved to shortlist" : "Save to shortlist"}</button>
          </section>
        </div>
      )}
    </div>
  );
}

export default CarsDirectory;
