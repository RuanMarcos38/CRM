'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users, Target, TrendingUp, Wallet, Plus, CalendarDays,
  ArrowUpRight, Check, Clock3, X, ChevronDown
} from 'lucide-react';
import { ContactAvatar } from '@/components/ContactAvatar';

type Stage = { stage: string; count: number; value: number };
type Source = { source: string; count: number };
type Trend = { day: string; contacts: number; conversations: number; won: number; revenue?: number; opportunities?: number };
type Contact = {
  id: string; name: string; source?: string | null; status: string;
  lead_temperature?: 'cold' | 'warm' | 'hot' | null; created_at: string;
  owner?: { id: string; full_name: string } | null;
};
type Task = { id: string; title: string; status: string; priority: string; due_at?: string | null };
type DashboardData = {
  leads: number; conversion: number; openPipeline: number; weightedForecast: number;
  stageBreakdown: Stage[]; sourceBreakdown: Source[];
  insights: {
    current: { newContacts: number; opportunities: number; revenue: number; winRate: number | null };
    previous: { newContacts: number; opportunities: number; revenue: number; winRate: number | null };
    trends: Trend[];
  };
};

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('pt-BR');
const stageNames: Record<string, string> = {
  new: 'Novos', qualification: 'Qualificação', proposal: 'Proposta',
  closing: 'Negociação', won: 'Ganho', lost: 'Perdido'
};

function formatDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function taskDue(value?: string | null) {
  if (!value) return 'Sem prazo';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Sem prazo';
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === today.toDateString()) return 'Hoje, ' + time;
  if (date.toDateString() === tomorrow.toDateString()) return 'Amanhã, ' + time;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ', ' + time;
}

function isOverdue(value?: string | null) {
  return Boolean(value && new Date(value).getTime() < Date.now());
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length <= 1 ? 50 : (index / (values.length - 1)) * 100;
    const y = 28 - (value / max) * 23;
    return x + ',' + y;
  }).join(' ');
  return <svg className="crm-sparkline" viewBox="0 0 100 32" aria-hidden="true">
    <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [leads, setLeads] = useState<Contact[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [taskModal, setTaskModal] = useState(false);
  const [taskBusy, setTaskBusy] = useState(false);
  const [taskBusyId, setTaskBusyId] = useState('');
  const [taskError, setTaskError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      fetch('/api/dashboard?days=' + days, { cache: 'no-store' }),
      fetch('/api/contacts?status=lead', { cache: 'no-store' }),
      fetch('/api/tasks', { cache: 'no-store' }),
      fetch('/api/me', { cache: 'no-store' })
    ]).then(async ([dashboardResponse, leadsResponse, tasksResponse, meResponse]) => {
      const [dashboardPayload, leadsPayload, tasksPayload, mePayload] = await Promise.all([
        dashboardResponse.json().catch(() => null),
        leadsResponse.json().catch(() => null),
        tasksResponse.json().catch(() => null),
        meResponse.json().catch(() => null)
      ]);
      if (!dashboardResponse.ok || !dashboardPayload?.data) throw new Error('dashboard_unavailable');
      if (!active) return;
      setData(dashboardPayload.data);
      setLeads(leadsResponse.ok && Array.isArray(leadsPayload?.data) ? leadsPayload.data.slice(0, 5) : []);
      setTasks(tasksResponse.ok && Array.isArray(tasksPayload?.data) ? tasksPayload.data : []);
      setFullName(String(mePayload?.data?.fullName ?? ''));
    }).catch(() => {
      if (active) setError('Não foi possível carregar o painel. Verifique a conexão e tente novamente.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [days, refresh]);

  const firstName = fullName.trim().split(/\s+/)[0] || 'Olá';
  const activeOpportunities = useMemo(() => (data?.stageBreakdown ?? [])
    .filter(item => !['won', 'lost'].includes(item.stage))
    .reduce((total, item) => total + item.count, 0), [data]);

  const chartBuckets = useMemo(() => {
    const rows = data?.insights?.trends ?? [];
    if (!rows.length) return [];
    const size = Math.max(1, Math.ceil(rows.length / 5));
    const buckets: { label: string; revenue: number; opportunities: number }[] = [];
    for (let index = 0; index < rows.length; index += size) {
      const group = rows.slice(index, index + size);
      const first = new Date(group[0].day + 'T12:00:00');
      const last = new Date(group[group.length - 1].day + 'T12:00:00');
      const label = first.getDate() === last.getDate()
        ? first.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
        : first.getDate() + '–' + last.getDate() + ' ' + last.toLocaleDateString('pt-BR', { month: 'short' });
      buckets.push({
        label,
        revenue: group.reduce((sum, row) => sum + Number(row.revenue ?? 0), 0),
        opportunities: group.reduce((sum, row) => sum + Number(row.opportunities ?? row.won ?? 0), 0)
      });
    }
    return buckets.slice(-5);
  }, [data]);

  const origins = useMemo(() => {
    const rows = data?.sourceBreakdown ?? [];
    const palette = ['#1457D9', '#0C9B58', '#F59E0B', '#7C3AED', '#94A3B8'];
    const top = rows.slice(0, 4).map((row, index) => ({
      label: row.source || 'Não informado', value: row.count, color: palette[index]
    }));
    const other = rows.slice(4).reduce((sum, row) => sum + row.count, 0);
    if (other > 0) top.push({ label: 'Outros', value: other, color: palette[4] });
    const total = top.reduce((sum, row) => sum + row.value, 0);
    let offset = 0;
    const stops = top.map(row => {
      const start = offset;
      offset += total ? row.value / total * 100 : 0;
      return row.color + ' ' + start + '% ' + offset + '%';
    });
    return { rows: top, total, background: total ? 'conic-gradient(' + stops.join(',') + ')' : 'conic-gradient(#e2e8f0 0 100%)' };
  }, [data]);

  async function toggleTask(task: Task) {
    setTaskBusyId(task.id);
    setTaskError('');
    const nextStatus = task.status === 'done' ? 'pending' : 'done';
    try {
      const response = await fetch('/api/tasks/' + encodeURIComponent(task.id), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!response.ok) throw new Error('task_update_failed');
      setTasks(current => current.map(item => item.id === task.id ? { ...item, status: nextStatus } : item));
    } catch {
      setTaskError('Não foi possível atualizar a tarefa. Verifique sua permissão.');
    } finally {
      setTaskBusyId('');
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTaskBusy(true);
    setTaskError('');
    const form = event.currentTarget;
    const values = new FormData(form);
    const dueLocal = String(values.get('due_at') ?? '');
    const body = {
      title: String(values.get('title') ?? '').trim(),
      description: String(values.get('description') ?? '').trim() || null,
      priority: String(values.get('priority') ?? 'medium'),
      due_at: dueLocal ? new Date(dueLocal).toISOString() : null
    };
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error('task_create_failed');
      form.reset();
      setTaskModal(false);
      setRefresh(value => value + 1);
    } catch {
      setTaskError('Não foi possível criar a tarefa. Verifique sua permissão.');
    } finally {
      setTaskBusy(false);
    }
  }

  const pendingTasks = tasks.filter(task => !['done', 'completed', 'closed', 'cancelled'].includes(task.status)).slice(0, 4);
  const maxRevenue = Math.max(1, ...chartBuckets.map(item => item.revenue));
  const maxOpportunities = Math.max(1, ...chartBuckets.map(item => item.opportunities));
  const funnelStages = ['new', 'qualification', 'proposal', 'closing', 'won']
    .map(stage => data?.stageBreakdown.find(item => item.stage === stage) ?? { stage, count: 0, value: 0 });
  const maxStage = Math.max(1, ...funnelStages.map(item => item.count));
  const previousLeadBase = data?.insights?.previous?.newContacts ?? 0;
  const leadDelta = data ? data.insights.current.newContacts - previousLeadBase : 0;
  const leadDeltaLabel = previousLeadBase
    ? (leadDelta >= 0 ? '+' : '') + (leadDelta / previousLeadBase * 100).toFixed(1).replace('.', ',') + '%'
    : 'Novo período';
  const revenueValues = (data?.insights?.trends ?? []).map(item => Number(item.revenue ?? 0));

  return (
    <div className="content crm-dashboard">
      <div className="crm-welcome">
        <div>
          <h1>Bem-vindo, {firstName}!</h1>
          <p>Acompanhe seus resultados comerciais, atendimentos e oportunidades em tempo real.</p>
        </div>
        <div className="crm-dashboard-actions">
          <label className="crm-period">
            <CalendarDays size={17} />
            <select value={days} onChange={event => setDays(Number(event.target.value))} aria-label="Período do painel">
              <option value={7}>Últimos 7 dias</option>
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
            </select>
            <ChevronDown size={14} />
          </label>
          <Link href="/app/pipeline" className="crm-primary-button"><Plus size={18} /> Novo Negócio</Link>
        </div>
      </div>

      {error && <div className="crm-error" role="alert">{error}<button type="button" onClick={() => setRefresh(value => value + 1)}>Tentar novamente</button></div>}
      {loading && !data && <div className="crm-panel crm-loading">Carregando indicadores do CRM...</div>}

      {data && (
        <>
          <section className="crm-kpis" aria-label="Indicadores principais">
            <article className="crm-kpi">
              <div className="crm-kpi-heading"><span className="crm-kpi-icon blue"><Users size={22} /></span><span>Novos Leads</span></div>
              <strong>{number.format(data.leads)}</strong>
              <div className="crm-kpi-foot"><span className={leadDelta >= 0 ? 'positive' : 'negative'}>{leadDeltaLabel}</span><small>vs. período anterior</small></div>
              <Sparkline values={(data.insights.trends ?? []).map(row => row.contacts)} color="#1765E8" />
            </article>
            <article className="crm-kpi">
              <div className="crm-kpi-heading"><span className="crm-kpi-icon violet"><Target size={22} /></span><span>Oportunidades Ativas</span></div>
              <strong>{number.format(activeOpportunities)}</strong>
              <div className="crm-kpi-foot"><span className="positive">{number.format(data.stageBreakdown.filter(item => !['won', 'lost'].includes(item.stage)).length)} etapas</span><small>em negociação</small></div>
              <Sparkline values={(data.insights.trends ?? []).map(row => row.opportunities ?? row.won)} color="#7C3AED" />
            </article>
            <article className="crm-kpi">
              <div className="crm-kpi-heading"><span className="crm-kpi-icon amber"><TrendingUp size={22} /></span><span>Taxa de Conversão</span></div>
              <strong>{data.conversion.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong>
              <div className="crm-kpi-foot"><span className="positive">Indicador comercial</span><small>negócios concluídos</small></div>
              <Sparkline values={(data.insights.trends ?? []).map(row => row.won)} color="#F97316" />
            </article>
            <article className="crm-kpi">
              <div className="crm-kpi-heading"><span className="crm-kpi-icon green"><Wallet size={22} /></span><span>Receita Prevista</span></div>
              <strong>{currency.format(data.weightedForecast)}</strong>
              <div className="crm-kpi-foot"><span className="positive">Forecast ponderado</span><small>pipeline aberto</small></div>
              <Sparkline values={revenueValues} color="#16A34A" />
            </article>
          </section>

          <section className="crm-dashboard-middle">
            <article className="crm-panel crm-performance">
              <div className="crm-panel-heading">
                <div><h2>Desempenho de Vendas</h2><p>Receita e oportunidades ao longo do período.</p></div>
                <div className="crm-chart-legend"><span><i className="legend-blue" /> Receita (R$)</span><span><i className="legend-orange" /> Oportunidades</span></div>
              </div>
              <div className="crm-chart-wrap">
                {chartBuckets.length ? (
                  <svg viewBox="0 0 720 250" role="img" aria-label="Gráfico de receita realizada e oportunidades">
                    <defs>
                      <linearGradient id="crmBarFront" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#36B8FF" /><stop offset="100%" stopColor="#0750D6" /></linearGradient>
                      <linearGradient id="crmBarSide" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stopColor="#063BA8" /><stop offset="100%" stopColor="#082B78" /></linearGradient>
                      <linearGradient id="crmBarTop" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#8AD9FF" /><stop offset="100%" stopColor="#1687F5" /></linearGradient>
                    </defs>
                    {[45, 82, 119, 156, 193].map((y, index) => (
                      <g key={y}><line x1="58" x2="690" y1={y} y2={y} stroke="#E8EDF5" strokeWidth="1" /><text x="48" y={y + 4} textAnchor="end" fill="#718096" fontSize="10">{index === 0 ? '100%' : (100 - index * 25) + '%'}</text></g>
                    ))}
                    {chartBuckets.map((bucket, index) => {
                      const x = 104 + index * 119;
                      const height = Math.max(4, bucket.revenue / maxRevenue * 137);
                      const y = 193 - height;
                      return (
                        <g key={bucket.label}>
                          <polygon points={x + ',' + y + ' ' + (x + 12) + ',' + (y - 9) + ' ' + (x + 67) + ',' + (y - 9) + ' ' + (x + 55) + ',' + y} fill="url(#crmBarTop)" />
                          <polygon points={(x + 55) + ',' + y + ' ' + (x + 67) + ',' + (y - 9) + ' ' + (x + 67) + ',184 ' + (x + 55) + ',193'} fill="url(#crmBarSide)" />
                          <rect x={x} y={y} width="55" height={height} rx="5" fill="url(#crmBarFront)" />
                          <text x={x + 28} y="215" textAnchor="middle" fill="#526178" fontSize="10">{bucket.label}</text>
                        </g>
                      );
                    })}
                    <polyline
                      points={chartBuckets.map((bucket, index) => {
                        const x = 132 + index * 119;
                        const y = 178 - bucket.opportunities / maxOpportunities * 112;
                        return x + ',' + y;
                      }).join(' ')}
                      fill="none" stroke="#F97316" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                    />
                    {chartBuckets.map((bucket, index) => {
                      const x = 132 + index * 119;
                      const y = 178 - bucket.opportunities / maxOpportunities * 112;
                      return <circle key={bucket.label + '-dot'} cx={x} cy={y} r="5" fill="#fff" stroke="#F97316" strokeWidth="3" />;
                    })}
                  </svg>
                ) : <div className="crm-chart-empty">Sem movimentação registrada neste período.</div>}
              </div>
              <div className="crm-chart-foot"><span>Receita prevista no pipeline: <strong>{currency.format(data.openPipeline)}</strong></span><Link href="/app/relatorios">Ver relatórios <ArrowUpRight size={14} /></Link></div>
            </article>

            <article className="crm-panel crm-funnel-panel">
              <div className="crm-panel-heading"><div><h2>Funil de Vendas</h2><p>Oportunidades por etapa.</p></div></div>
              <div className="crm-funnel">
                {funnelStages.map((stage, index) => {
                  const width = Math.max(43, Math.round(stage.count / maxStage * 100));
                  const percent = activeOpportunities + (data.stageBreakdown.find(item => item.stage === 'won')?.count ?? 0)
                    ? Math.round(stage.count / (activeOpportunities + (data.stageBreakdown.find(item => item.stage === 'won')?.count ?? 0)) * 100)
                    : 0;
                  return (
                    <div className={'crm-funnel-stage funnel-' + index} style={{ width: width + '%' }} key={stage.stage}>
                      <strong>{stageNames[stage.stage] ?? stage.stage}</strong>
                      <span>{number.format(stage.count)} ({percent}%)</span>
                    </div>
                  );
                })}
              </div>
              <div className="crm-funnel-total"><span>Oportunidades ativas</span><strong>{number.format(activeOpportunities)}</strong></div>
            </article>

            <article className="crm-panel crm-origin-panel">
              <div className="crm-panel-heading"><div><h2>Origem dos Leads</h2><p>Canais que mais geram oportunidades.</p></div></div>
              <div className="crm-origin-content">
                <div className="crm-donut" style={{ background: origins.background }}>
                  <div><strong>{number.format(origins.total)}</strong><span>Leads</span></div>
                </div>
                <div className="crm-origin-legend">
                  {origins.rows.length ? origins.rows.map(row => (
                    <div key={row.label}><i style={{ background: row.color }} /><span>{row.label}</span><strong>{origins.total ? Math.round(row.value / origins.total * 100) : 0}%</strong></div>
                  )) : <span className="crm-muted">Sem origem cadastrada.</span>}
                </div>
              </div>
            </article>
          </section>

          <section className="crm-dashboard-bottom">
            <article className="crm-panel crm-leads-panel">
              <div className="crm-panel-heading">
                <div><h2>Últimos Leads</h2><p>Leads capturados recentemente e seu status atual.</p></div>
                <Link href="/app/leads">Ver todos <ArrowUpRight size={14} /></Link>
              </div>
              <div className="crm-table-wrap">
                <table className="crm-table">
                  <thead><tr><th>Lead</th><th>Canal</th><th>Responsável</th><th>Status</th><th>Data/Hora</th></tr></thead>
                  <tbody>
                    {leads.length ? leads.map(lead => (
                      <tr key={lead.id}>
                        <td><span className="crm-lead-cell"><ContactAvatar id={lead.id} name={lead.name} className="crm-lead-avatar" /><strong>{lead.name}</strong></span></td>
                        <td>{lead.source || 'Não informado'}</td>
                        <td>{lead.owner?.full_name || 'Sem responsável'}</td>
                        <td><span className={'crm-status ' + (lead.lead_temperature || 'cold')}>{lead.lead_temperature === 'hot' ? 'Quente' : lead.lead_temperature === 'warm' ? 'Morno' : 'Novo'}</span></td>
                        <td>{formatDate(lead.created_at)}</td>
                      </tr>
                    )) : <tr><td colSpan={5} className="crm-empty-cell">Nenhum lead cadastrado.</td></tr>}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="crm-panel crm-tasks-panel">
              <div className="crm-panel-heading">
                <div><h2>Tarefas e Próximas Ações</h2><p>Compromissos e atividades do dia.</p></div>
                <button type="button" className="crm-small-primary" onClick={() => { setTaskError(''); setTaskModal(true); }}><Plus size={15} /> Nova Tarefa</button>
              </div>
              {taskError && <p className="crm-task-error" role="alert">{taskError}</p>}
              <div className="crm-task-list">
                {pendingTasks.length ? pendingTasks.map(task => (
                  <div className="crm-task-row" key={task.id}>
                    <button
                      type="button"
                      className="crm-task-check"
                      aria-label="Concluir tarefa"
                      disabled={taskBusyId === task.id}
                      onClick={() => void toggleTask(task)}
                    ><Check size={14} /></button>
                    <span className="crm-task-title">{task.title}</span>
                    <span className={'crm-task-due' + (isOverdue(task.due_at) ? ' overdue' : '')}>
                      {isOverdue(task.due_at) ? <Clock3 size={14} /> : <CalendarDays size={14} />}
                      {taskDue(task.due_at)}
                    </span>
                  </div>
                )) : <div className="crm-task-empty">Nenhuma tarefa pendente. Adicione uma nova ação.</div>}
              </div>
              <Link className="crm-task-link" href="/app/tarefas">Ver tarefas <ArrowUpRight size={14} /></Link>
            </article>
          </section>
        </>
      )}

      {taskModal && (
        <div className="crm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setTaskModal(false); }}>
          <section className="crm-modal" role="dialog" aria-modal="true" aria-labelledby="crm-task-modal-title">
            <div className="crm-modal-heading">
              <div><h2 id="crm-task-modal-title">Nova tarefa</h2><p>Registre uma próxima ação comercial.</p></div>
              <button type="button" aria-label="Fechar" onClick={() => setTaskModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={event => void createTask(event)}>
              <label className="crm-field">Título da tarefa<input name="title" required minLength={2} maxLength={180} placeholder="Ex.: Retornar proposta" /></label>
              <label className="crm-field">Descrição<textarea name="description" rows={2} maxLength={2000} placeholder="Detalhes (opcional)" /></label>
              <div className="crm-form-row">
                <label className="crm-field">Prazo<input name="due_at" type="datetime-local" /></label>
                <label className="crm-field">Prioridade<select name="priority" defaultValue="medium"><option value="low">Baixa</option><option value="medium">Média</option><option value="high">Alta</option></select></label>
              </div>
              <div className="crm-modal-actions">
                <button type="button" className="crm-secondary-button" onClick={() => setTaskModal(false)}>Cancelar</button>
                <button type="submit" className="crm-primary-button" disabled={taskBusy}>{taskBusy ? 'Salvando...' : 'Salvar tarefa'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
