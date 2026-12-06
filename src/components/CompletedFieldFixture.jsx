import React, {useEffect, useRef, useState} from 'react';

export default function CompletedFieldFixture({children, fixture, result, teams, onOpenResult}) {
  const [score, setScore] = useState(false);
  const [paused, setPaused] = useState(false);
  const root = useRef(null), reduced = useRef(false);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let visible = typeof IntersectionObserver === 'undefined';
    let interval;
    const stop = () => { clearInterval(interval); interval = undefined; };
    const update = () => {
      stop();
      if (media?.matches) { if (!reduced.current) setScore(true); reduced.current = true; return; }
      reduced.current = false;
      if (!paused && visible && !document.hidden) interval = setInterval(() => setScore(value => !value), 3000);
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting); update();
    }, {threshold: .15});
    if (root.current) observer?.observe(root.current);
    document.addEventListener('visibilitychange', update);
    media?.addEventListener?.('change', update);
    update();
    return () => { stop(); observer?.disconnect(); document.removeEventListener('visibilitychange', update); media?.removeEventListener?.('change', update); };
  }, [paused]);
  const name = (id, fallback) => teams.find(team => team.id === id)?.label || teams.find(team => team.id === id)?.name || fallback || id;
  const badge = id => {
    const team = teams.find(item => item.id === id);
    const url = team?.transparentLogoUrl || team?.logoUrl || '';
    return url ? <img src={url} alt="" loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden'; }}/> : <span aria-hidden="true">⚽</span>;
  };
  const a = name(fixture.clubAId, fixture.clubAName), b = name(fixture.clubBId, fixture.clubBName);
  return <div ref={root} className={`field-completed-fixture${score ? ' is-score' : ''}`}
    onPointerEnter={event => { if (event.pointerType === 'mouse') setPaused(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setPaused(false); }}
    onPointerDownCapture={() => setPaused(true)}
    onPointerUpCapture={event => setPaused(event.currentTarget.contains(document.activeElement) || (event.pointerType === 'mouse' && event.currentTarget.matches(':hover')))}
    onPointerCancelCapture={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <div className="field-completed-fixture__turn">
      <div className="field-completed-fixture__face field-completed-fixture__front" aria-hidden={score} inert={score}>{children}</div>
      <div className="field-completed-fixture__face field-completed-fixture__back" aria-hidden={!score} inert={!score}>
        <button type="button" className="field-fixture-result" onClick={() => onOpenResult(result.id)}
          aria-label={`${a} ${result.goalsA}, ${b} ${result.goalsB}. View match ratings and reviews`}>
          <span className="field-fixture-result__meta"><span>Full time</span><time dateTime={result.dateLocal}>{result.dateLocal}</time></span>
          <span className="field-fixture-result__score"><span>{badge(fixture.clubAId)}</span><strong>{result.goalsA}<small>–</small>{result.goalsB}</strong><span>{badge(fixture.clubBId)}</span></span>
          <span className="field-fixture-result__names"><span>{a}</span><span>{b}</span></span>
          <span className="field-fixture-result__hint">Match ratings &amp; reviews ›</span>
        </button>
      </div>
    </div>
    <button type="button" className="field-fixture-flip-toggle" onClick={() => setScore(value => !value)} aria-label={score ? 'Show completed fixture' : `Show ${a} versus ${b} result`}>{score ? 'Show fixture ↻' : 'Show result ↻'}</button>
  </div>;
}
