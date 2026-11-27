import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { currentUserId } from '../utils/vulnerableApi';

const DIFFICULTY_ORDER = ['beginner', 'intermediate', 'advanced', 'expert'];

const titleCase = value => String(value || '')
  .replace(/-/g, ' ')
  .replace(/\b\w/g, c => c.toUpperCase());

const normalizeId = value => {
  const raw = String(value || '');
  return raw.startsWith('CH-') ? raw : `CH-${raw.padStart(3, '0')}`;
};

export default function SqliLabDashboard() {
  const userId = currentUserId();
  const [catalog, setCatalog] = useState([]);
  const [solved, setSolved] = useState({});
  const [descriptions, setDescriptions] = useState({});
  const [solutions, setSolutions] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const loadProgress = useCallback(() => {
    fetch(`/api/challenges/progress?user_id=${userId}`)
      .then(r => r.json())
      .then(data => {
        const done = {};
        const unlocked = {};
        const solutionMap = {};
        (data.progress || []).forEach(row => {
          if (!row.is_completed) return;
          const id = normalizeId(row.challenge_id);
          done[id] = true;
          if (row.description) unlocked[id] = row.description;
          if (row.solution) solutionMap[id] = row.solution;
        });
        setSolved(done);
        setDescriptions(unlocked);
        setSolutions(solutionMap);
      })
      .catch(() => {});
  }, [userId]);

  useEffect(() => {
    fetch('/api/challenges/catalog')
      .then(r => r.json())
      .then(data => { setCatalog(data.catalog || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onSolved = event => {
      const ids = Array.isArray(event.detail) ? event.detail : [];
      if (ids.length) {
        setSolved(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [normalizeId(id), true])) }));
      }
      loadProgress();
    };
    loadProgress();
    window.addEventListener('shopease:challenge-solved', onSolved);
    window.addEventListener('focus', loadProgress);
    return () => {
      window.removeEventListener('shopease:challenge-solved', onSolved);
      window.removeEventListener('focus', loadProgress);
    };
  }, [loadProgress]);

  const grouped = useMemo(() => {
    const groups = {};
    for (const item of catalog) {
      groups[item.category] ??= {};
      const key = item.difficulty || 'unrated';
      groups[item.category][key] ??= [];
      groups[item.category][key].push(item);
    }
    return groups;
  }, [catalog]);

  const categoryNames = useMemo(() => {
    const names = Object.keys(grouped);
    const query = filter.trim().toLowerCase();
    return query ? names.filter(name => name.toLowerCase().includes(query)) : names;
  }, [grouped, filter]);

  const activeCategory = categoryNames.includes(category) ? category : '';
  const difficultyNames = activeCategory
    ? Object.keys(grouped[activeCategory]).sort((a, b) => DIFFICULTY_ORDER.indexOf(a) - DIFFICULTY_ORDER.indexOf(b))
    : [];
  const activeDifficulty = difficultyNames.includes(difficulty) ? difficulty : '';
  const visible = activeCategory && activeDifficulty ? grouped[activeCategory][activeDifficulty] : [];

  const selected = selectedId
    ? visible.find(c => c.challengeId === selectedId) || null
    : null;
  const isSelectedSolved = selected ? Boolean(solved[selected.challengeId]) : false;
  const solution = selected ? solutions[selected.challengeId] : null;

  const solvedCount = catalog.filter(c => solved[c.challengeId]).length;
  const earned = catalog.filter(c => solved[c.challengeId]).reduce((sum, c) => sum + (c.points || 0), 0);
  const available = catalog.reduce((sum, c) => sum + (c.points || 0), 0);
  const percent = catalog.length ? Math.round((solvedCount / catalog.length) * 100) : 0;

  const stats = [
    ['Challenges', catalog.length],
    ['Solved', solvedCount],
    ['Remaining', catalog.length - solvedCount],
    ['Points', `${earned} / ${available}`],
    ['Complete', `${percent}%`],
  ];

  return (
    <div className="page lab-page">
      <div className="page-header">
        <div>
          <div className="breadcrumb">Lab / <span>SQL injection</span></div>
          <h1>SQL Injection Challenges</h1>
          <p className="page-subtitle">
            Solve each challenge by injecting through the linked storefront page.
            Payloads and explanations unlock only after you solve a challenge — progress is detected automatically.
          </p>
        </div>
        <div className="lab-progress">
          <div className="lab-progress-bar"><span style={{ width: `${percent}%` }} /></div>
          <span className="lab-muted">{solvedCount} of {catalog.length} solved</span>
        </div>
      </div>

      <div className="lab-stats">
        {stats.map(([label, value]) => (
          <div className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></div>
        ))}
      </div>

      <div className="lab-flow">
        {/* Step 1 — category selection */}
        <section className="panel lab-step">
          <div className="step-heading">
            <span className="step-number">1</span>
            <div>
              <h2>Choose a category</h2>
              <p>Start with an area of the storefront you want to test.</p>
            </div>
          </div>
          <input
            className="lab-search"
            type="search"
            placeholder="Filter categories…"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          />
          <div className="lab-rail-list">
            {categoryNames.map(name => {
              const items = catalog.filter(c => c.category === name);
              const done = items.filter(c => solved[c.challengeId]).length;
              return (
                <button
                  key={name}
                  className={`lab-rail-item ${name === activeCategory ? 'active' : ''}`}
                  onClick={() => { setCategory(name); setDifficulty(''); setSelectedId(null); }}
                >
                  <span>{titleCase(name)}</span><small>{done}/{items.length}</small>
                </button>
              );
            })}
            {!categoryNames.length && <p className="empty-note">No matching categories.</p>}
          </div>
        </section>

        {/* Step 2 — difficulty selection, opens after a category is chosen */}
        {activeCategory && (
          <section className="panel lab-step">
            <div className="step-heading">
              <span className="step-number">2</span>
              <div>
                <h2>Choose a difficulty</h2>
                <p>Difficulty levels in {titleCase(activeCategory)}.</p>
              </div>
            </div>
            <div className="lab-sub-list">
              {difficultyNames.map(level => {
                const items = grouped[activeCategory][level];
                const done = items.filter(c => solved[c.challengeId]).length;
                return (
                  <button
                    key={level}
                    className={`lab-sub-item ${level === activeDifficulty ? 'active' : ''}`}
                    onClick={() => { setDifficulty(level); setSelectedId(null); }}
                  >
                    <span>{titleCase(level)}</span><small>{done}/{items.length}</small>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 3 — challenge selection, opens after a difficulty is chosen */}
        {activeDifficulty && (
          <section className="panel lab-step">
            <div className="step-heading">
              <span className="step-number">3</span>
              <div>
                <h2>{titleCase(activeDifficulty)} challenges</h2>
                <p>{titleCase(activeCategory)} · {visible.length} challenge{visible.length === 1 ? '' : 's'}</p>
              </div>
              <span className="step-aside">Manual mode</span>
            </div>
            {visible.length ? (
              <div className="lab-case-grid">
                {visible.map(challenge => (
                  <article
                    key={challenge.challengeId}
                    className={`lab-case-card ${selected?.challengeId === challenge.challengeId ? 'is-selected' : ''} ${solved[challenge.challengeId] ? 'is-solved' : ''}`}
                    onClick={() => setSelectedId(challenge.challengeId)}
                  >
                    <div className="lab-case-top">
                      <code className="lab-case-id">{challenge.challengeId}</code>
                      <span className={`lab-status ${solved[challenge.challengeId] ? 'vulnerable' : 'pending'}`}>
                        {solved[challenge.challengeId] ? 'SOLVED' : 'UNSOLVED'}
                      </span>
                    </div>
                    <h3>{challenge.title}</h3>
                    <div className="lab-case-meta">
                      <span className="lab-method">{titleCase(challenge.difficulty)}</span>
                      <span>{challenge.points} pts</span>
                      <span>{titleCase(challenge.category)}</span>
                    </div>
                    <Link
                      to={challenge.page}
                      className="btn btn-outline btn-sm lab-open"
                      onClick={e => e.stopPropagation()}
                    >
                      Open {challenge.page}
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-note">{loading ? 'Loading challenges…' : 'No challenges in this group.'}</p>
            )}
          </section>
        )}

        {/* Step 4 — challenge detail, opens after a challenge is selected */}
        {selected && (
          <section className="panel lab-step lab-detail">
            <div className="step-heading">
              <span className="step-number">4</span>
              <div>
                <h2>Challenge</h2>
                <p>Details unlock here after you select a challenge.</p>
              </div>
            </div>
            <div className="detail-stack">
              <div className="lab-detail-title">
                <strong>{selected.challengeId}</strong> — {selected.title}
              </div>
              <div className="lab-detail-row"><span>Status</span><span className={`lab-status ${isSelectedSolved ? 'vulnerable' : 'pending'}`}>{isSelectedSolved ? 'SOLVED' : 'UNSOLVED'}</span></div>
              <div className="lab-detail-row"><span>Category</span><code>{titleCase(selected.category)}</code></div>
              <div className="lab-detail-row"><span>Difficulty</span><code>{titleCase(selected.difficulty)}</code></div>
              <div className="lab-detail-row"><span>Points</span><code>{selected.points}</code></div>
              <div className="lab-detail-row"><span>Workspace</span><code>{selected.page}</code></div>

              {isSelectedSolved ? (
                <div className="lab-solution-stack">
                  <p className="lab-solved-note">Solved — solution unlocked.</p>
                  <div className="lab-solved-description">
                    <strong>Challenge description</strong>
                    <p>{descriptions[selected.challengeId] || 'Completed.'}</p>
                  </div>
                  {solution && (
                    <>
                      <div className="lab-solution-block">
                        <strong>Payload</strong>
                        <code>{solution.payload || 'Not recorded.'}</code>
                      </div>
                      <div className="lab-solution-block">
                        <strong>How this was solved</strong>
                        <p>{solution.explanation || 'Completed.'}</p>
                      </div>
                      {solution.result && (
                        <div className="lab-solution-block">
                          <strong>Expected result</strong>
                          <p>{solution.result}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <p className="lab-muted">
                  Open the storefront page and find the injection yourself. When the server detects a
                  successful injection from that page, this card turns Solved and the solution appears here.
                </p>
              )}

              <Link to={selected.page} className="btn btn-primary btn-block">Open challenge page</Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
