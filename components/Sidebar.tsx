'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, UserPlus, Users, Kanban, MessageCircle,
  Bot, Megaphone, BarChart3, Wallet, Settings
} from 'lucide-react';
import type { Permission } from '@/lib/auth/permissions';

type Me = {
  permissions: Permission[];
  features: Record<string, boolean>;
};

type Item = {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  permission?: Permission;
  feature?: string;
  divider?: boolean;
};

const items: Item[] = [
  { href: '/app', label: 'Painel Principal', Icon: LayoutDashboard },
  { href: '/app/leads', label: 'Leads', Icon: UserPlus, permission: 'contacts.view' },
  { href: '/app/contatos', label: 'Contatos', Icon: Users, permission: 'contacts.view' },
  { href: '/app/pipeline', label: 'Oportunidades', Icon: Kanban, permission: 'deals.view' },
  { href: '/app/atendimento', label: 'Atendimentos', Icon: MessageCircle, permission: 'conversations.view', feature: 'atendimento' },
  { href: '/app/automacoes', label: 'Automações', Icon: Bot, permission: 'automations.view', feature: 'automacoes' },
  { href: '/app/campanhas', label: 'Campanhas', Icon: Megaphone, permission: 'reports.view' },
  { href: '/app/relatorios', label: 'Relatórios', Icon: BarChart3, permission: 'reports.view', feature: 'relatorios' },
  { href: '/app/financeiro', label: 'Financeiro', Icon: Wallet, permission: 'finance.view', divider: true },
  { href: '/app/configuracoes', label: 'Configurações', Icon: Settings, permission: 'settings.view', divider: true }
];

export function Sidebar() {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/me', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(payload => { if (active) setMe(payload?.data ?? null); })
      .catch(() => { if (active) setMe(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const toggle = () => {
      if (window.matchMedia('(max-width: 820px)').matches) setMobileOpen(value => !value);
      else setCollapsed(value => !value);
    };
    window.addEventListener('crm:toggle-sidebar', toggle);
    return () => window.removeEventListener('crm:toggle-sidebar', toggle);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  function allowed(item: Item) {
    if (!me) return item.href === '/app';
    if (item.permission && !me.permissions.includes(item.permission)) return false;
    if (item.feature && me.features?.[item.feature] === false) return false;
    return true;
  }

  return (
    <aside className={'sidebar' + (mobileOpen ? ' mobile-open' : '')} data-collapsed={collapsed}>
      <Link href="/app" className="brand" aria-label="CRM — Painel Principal">
        <span className="brand-mark"><BarChart3 size={23} strokeWidth={2.4} /></span>
        <span className="brand-name">CRM</span>
      </Link>

      <nav className="nav" aria-label="Menu principal">
        {items.filter(allowed).map(item => {
          const active = item.href === '/app'
            ? pathname === '/app'
            : pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <div className="sidebar-item-wrap" key={item.href}>
              {item.divider && <div className="sidebar-divider" />}
              <Link
                href={item.href}
                className={active ? 'active' : ''}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
              >
                <item.Icon size={19} strokeWidth={2.1} aria-hidden="true" />
                <span className="sidebar-nav-label">{item.label}</span>
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">CRM</div>
    </aside>
  );
}
