import { useEffect, useState } from 'react';
import { Activity, ArrowDownToLine, Bot, Download, HardDrive, LockKeyhole } from 'lucide-react';
import { AdminLoginView } from './components/AdminLoginView.tsx';
import { StreamTesterView } from './components/StreamTesterView.tsx';
import { TelegramBotView } from './components/TelegramBotView.tsx';
import { formatBytes, type BotStatusSnapshot, type StreamEventLog, type TelemetrySnapshot } from './types.ts';
import { APP_BASE_PATH, appPath } from './appPath.ts';

const INITIAL_BOT_STATUS: BotStatusSnapshot = {
  running: false, botUsername: null, botId: null, apiRoot: 'https://api.telegram.org',
  limitMb: 50, concurrency: 8, youtubeQuality: '720', mediaMode: 'both',
  autoCompressOverLimit: false, hasToken: false, hasProxy: false, hasCookies: false,
  startedAt: null, lastError: null,
};

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  streamsCompleted: 0, streamsFailed: 0, bytesStreamed: 0, diskBytesWritten: 0,
  activeWorkers: 0, peakThroughputMbps: 0, recentEvents: [],
};

export default function App() {
  const isAdminRoute = window.location.pathname.replace(/\/$/, '') === `${APP_BASE_PATH}/admin`;
  return isAdminRoute ? <AdminPage /> : <DownloadPage />;
}

function DownloadPage() {
  return (
    <div className="public-page">
      <div className="floating-layer" aria-hidden="true">
        <span className="float-icon float-1">✳</span><span className="float-icon float-2">♫</span>
        <span className="float-icon float-3">✦</span><span className="float-icon float-4">↘</span>
      </div>
      <main className="container main-shell public-shell">
        <div className="top-strip"><span>ЗАХАВАЙ СВАЁ МЕДЫЯ</span><span className="status-dot">ПРАЦУЕ АНЛАЙН</span></div>
        <section className="hero-split">
          <div>
            <p className="hero-kicker">МЕДЫЯ-ЗАГРУЗЧЫК · 01</p>
            <h1 className="hero-title">Твае спасылкі.<br /><span className="zine-highlight">Твае файлы.</span></h1>
            <p className="hero-copy">Устаў спасылку з сацыяльнай сеткі — атрымай відэа, музыку ці фота. Без лішніх крокаў.</p>
          </div>
          <div className="bio-box hero-note"><span className="note-mark">↓</span><p>Instagram · TikTok · YouTube · Reddit · X · Tumblr</p><p className="muted">Відэа, аўдыя, фота і каруселі — у адным месцы.</p></div>
        </section>
        <section className="download-panel" aria-label="Загрузка медыя">
          <div className="panel-heading"><div><p className="hero-kicker">ПАЧНЁМ</p><h2>Спасылка на медыя</h2></div><span className="panel-index">01 / УСТАЎ</span></div>
          <StreamTesterView />
        </section>
        <footer className="site-footer"><p>Прыватныя матэрыялы могуць патрабаваць аўтарызацыі.</p><p>Файлы перадаюцца патокам, без захавання на дыску.</p></footer>
      </main>
    </div>
  );
}

function AdminPage() {
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [botStatus, setBotStatus] = useState<BotStatusSnapshot>(INITIAL_BOT_STATUS);
  const [adminAuthenticated, setAdminAuthenticated] = useState<boolean | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(appPath('/api/auth/status'))
      .then(async (r) => { if (!r.ok) throw new Error('Не ўдалося праверыць уваход.'); return r.json(); })
      .then((data) => { if (active) { setAdminConfigured(Boolean(data.configured)); setAdminAuthenticated(Boolean(data.authenticated)); } })
      .catch((err) => { if (active) { setAuthError(err instanceof Error ? err.message : 'Сервер недаступны.'); setAdminAuthenticated(false); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!adminAuthenticated) return;
    let active = true;
    const sse = new EventSource(appPath('/api/events'));
    sse.addEventListener('snapshot', (ev) => { try { const snap = JSON.parse((ev as MessageEvent).data) as TelemetrySnapshot; if (active) setTelemetry(snap); } catch { /* malformed event */ } });
    sse.addEventListener('log', (ev) => { try { const entry = JSON.parse((ev as MessageEvent).data) as StreamEventLog; if (active) setTelemetry((prev) => ({ ...prev, recentEvents: [entry, ...prev.recentEvents].slice(0, 80) })); } catch { /* malformed event */ } });
    return () => { active = false; sse.close(); };
  }, [adminAuthenticated]);

  useEffect(() => {
    if (!adminAuthenticated) return;
    let active = true;
    fetch(appPath('/api/bot/status')).then(async (r) => { if (r.status === 401) { setAdminAuthenticated(false); throw new Error('Сесія скончылася. Увайдзіце зноў.'); } if (!r.ok) throw new Error('Не ўдалося загрузіць стан бота.'); return r.json(); })
      .then((data) => { if (active && data) setBotStatus(data as BotStatusSnapshot); })
      .catch((err) => { if (active) setAuthError(err instanceof Error ? err.message : 'Не ўдалося загрузіць стан бота.'); });
    return () => { active = false; };
  }, [adminAuthenticated]);

  async function logout() {
    const response = await fetch(appPath('/api/auth/logout'), { method: 'POST' });
    if (!response.ok) throw new Error('Не ўдалося выйсці.');
    setAdminAuthenticated(false); setBotStatus(INITIAL_BOT_STATUS); setAuthError(null);
  }

  return (
    <div className="admin-page">
      <div className="container main-shell">
        <header className="admin-top"><a className="admin-brand" href={appPath('/admin')}><LockKeyhole size={18} /> КІРАВАННЕ</a><a className="zine-btn" href={appPath('/')}><ArrowDownToLine size={16} /> Да загрузчыка</a></header>
        {adminAuthenticated === null ? <section className="admin-form-box">Правяраем доступ…</section> : adminAuthenticated === false ? (
          <AdminLoginView configured={adminConfigured === true} configurationLoaded={adminConfigured !== null} statusError={authError} onAuthenticated={() => { setAuthError(null); setAdminAuthenticated(true); }} />
        ) : (
          <>
            <section className="admin-heading"><p className="hero-kicker">ЗАКРЫТЫ РАЗДЗЕЛ</p><h1>Панэль Telegram-бота</h1><p>Налады, стан і падзеі бота.</p></section>
            <section className="metrics-grid" aria-label="Статыстыка">
              <Metric icon={<Activity size={18} />} label="Завершана" value={String(telemetry.streamsCompleted)} />
              <Metric icon={<Download size={18} />} label="Перададзена" value={formatBytes(telemetry.bytesStreamed)} />
              <Metric icon={<HardDrive size={18} />} label="Запіс на дыск" value="0 Б" />
              <Metric icon={<Bot size={18} />} label="Бягучыя задачы" value={`${telemetry.activeWorkers} / ${botStatus.concurrency}`} />
            </section>
            <TelegramBotView botStatus={botStatus} events={telemetry.recentEvents} onBotStatusChange={setBotStatus} onLogout={logout} />
          </>
        )}
      </div>
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <article className="metric-card"><span>{icon}</span><p>{label}</p><strong>{value}</strong></article>;
}
