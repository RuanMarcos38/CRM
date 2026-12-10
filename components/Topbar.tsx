'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Search, Bell, LogOut, CheckCheck, Menu, Building2, ChevronDown, Camera } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AgentAvatar } from './AgentAvatar';
import { useRouter } from 'next/navigation';

type Me = { fullName: string; companyName: string; role: string; tenantId: string; userId: string };
type Result = { id: string; type: 'contact' | 'deal' | 'task' | 'message'; title: string; subtitle?: string; href: string };
type Notification = { id: string; type: string; title: string; body?: string | null; entity_type?: string | null; entity_id?: string | null; priority: string; read_at?: string | null; created_at: string };

function roleLabel(role?: string) {
  if (!role) return 'Usuário';
  if (['super_admin', 'admin', 'administrator', 'owner'].includes(role)) return 'Administrador';
  if (role === 'manager' || role === 'gestor') return 'Gestor';
  return 'Usuário';
}

export function Topbar() {
  const [me, setMe] = useState<Me | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState('');
  const router = useRouter();
  const avatarInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  async function loadNotifications() {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' });
      if (!response.ok) return;
      const payload = await response.json().catch(() => null);
      setNotifications(Array.isArray(payload?.data) ? payload.data : []);
    } catch {
      setNotifications([]);
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/me', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(payload => { if (active) setMe(payload?.data ?? null); })
      .catch(() => { if (active) setMe(null); });
    void loadNotifications();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!me?.tenantId) return;
    let supabase: ReturnType<typeof createClient> | null = null;
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null;
    try {
      supabase = createClient();
      channel = supabase.channel('crm-notifications-' + me.tenantId)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'notifications',
          filter: 'tenant_id=eq.' + me.tenantId
        }, () => void loadNotifications())
        .subscribe();
    } catch (error) {
      console.warn('[CRM] Atualização em tempo real indisponível.', error);
    }
    return () => {
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [me?.tenantId]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) { setResults([]); return; }
    const controller = new AbortController();
    setResults([]);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/search?q=' + encodeURIComponent(value), {
          cache: 'no-store', signal: controller.signal
        });
        if (!response.ok) throw new Error('search_failed');
        const payload = await response.json();
        if (!controller.signal.aborted) setResults(Array.isArray(payload?.data) ? payload.data : []);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function updateAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setAvatarFeedback('A foto deve ter até 1 MB.');
      return;
    }
    setAvatarBusy(true);
    setAvatarFeedback('');
    try {
      const form = new FormData();
      form.set('avatar', file);
      const response = await fetch('/api/me/avatar', { method: 'POST', body: form });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setAvatarFeedback(payload?.error || 'Não foi possível salvar a foto.');
        return;
      }
      setAvatarVersion(Date.now());
      window.dispatchEvent(new Event('crm:avatar-updated'));
      setAvatarFeedback('Foto atualizada.');
    } catch {
      setAvatarFeedback('Não foi possível salvar a foto.');
    } finally {
      setAvatarBusy(false);
    }
  }

  async function logout() {
    try { await createClient().auth.signOut(); } catch {}
    router.push('/login');
    router.refresh();
  }

  async function markRead(id?: string) {
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true })
      });
      if (!response.ok) throw new Error('notifications_update_failed');
      await loadNotifications();
    } catch {
      await loadNotifications();
    }
  }

  const unread = useMemo(() => notifications.filter(item => !item.read_at).length, [notifications]);

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar-menu-toggle"
        aria-label="Recolher ou abrir menu"
        onClick={() => window.dispatchEvent(new Event('crm:toggle-sidebar'))}
      >
        <Menu size={21} />
      </button>

      <div className="search-wrap">
        <div className="search">
          <Search size={18} />
          <input
            ref={searchInput}
            aria-label="Busca global"
            placeholder="Buscar por leads, contatos, oportunidades..."
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          <kbd>Ctrl K</kbd>
        </div>
        {query.trim().length >= 2 && (
          <div className="search-results">
            {results.length ? results.map(result => (
              <button
                type="button"
                className="search-result"
                key={result.type + '-' + result.id}
                onClick={() => { setQuery(''); setResults([]); router.push(result.href); }}
              >
                <strong>{result.title}</strong>
                <span>{result.subtitle || result.type}</span>
              </button>
            )) : <div className="search-result muted">Nenhum resultado encontrado.</div>}
          </div>
        )}
      </div>

      <div className="top-actions">
        <div className="company-pill">
          <Building2 size={18} />
          <span>{me?.companyName || 'Minha Empresa'}</span>
          <ChevronDown size={15} />
        </div>

        <div className="notification-wrap">
          <button
            type="button"
            className="notification-button"
            aria-label="Notificações"
            aria-expanded={notificationsOpen}
            onClick={() => { setNotificationsOpen(value => !value); setProfileOpen(false); }}
          >
            <Bell size={20} />
            {unread > 0 && <span className="notification-badge">{unread > 99 ? '99+' : unread}</span>}
          </button>
          {notificationsOpen && (
            <div className="notification-popover">
              <div className="popover-heading">
                <strong>Notificações</strong>
                {unread > 0 && <button type="button" onClick={() => void markRead()}><CheckCheck size={14} /> Marcar lidas</button>}
              </div>
              {notifications.length ? notifications.map(item => (
                <button type="button" className={'notification-item' + (item.read_at ? '' : ' unread')} key={item.id} onClick={() => void markRead(item.id)}>
                  <strong>{item.title}</strong>
                  {item.body && <span>{item.body}</span>}
                  <small>{new Date(item.created_at).toLocaleString('pt-BR')}</small>
                </button>
              )) : <p className="notification-empty">Nenhuma nova notificação.</p>}
            </div>
          )}
        </div>

        <div className="profile-wrap">
          <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => void updateAvatar(event)} />
          <button
            type="button"
            className="profile-trigger"
            aria-expanded={profileOpen}
            onClick={() => { setProfileOpen(value => !value); setNotificationsOpen(false); }}
          >
            <span className="profile-avatar">
              {me ? <AgentAvatar name={me.fullName} userId={me.userId} version={avatarVersion} /> : 'US'}
            </span>
            <span className="profile-meta">
              <strong>{me?.fullName || 'Usuário'}</strong>
              <small>{roleLabel(me?.role)}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          {profileOpen && (
            <div className="profile-menu">
              <button type="button" disabled={!me || avatarBusy} onClick={() => avatarInput.current?.click()}>
                <Camera size={15} /> {avatarBusy ? 'Salvando foto...' : 'Alterar foto'}
              </button>
              <button type="button" onClick={() => void logout()}>
                <LogOut size={15} /> Sair da conta
              </button>
              {avatarFeedback && <small role="status">{avatarFeedback}</small>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
