import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Boxes,
  Briefcase,
  Calculator,
  Database,
  Factory,
  FileText,
  Globe,
  Grid,
  Kanban,
  LayoutDashboard,
  Megaphone,
  Moon,
  Package,
  Scale,
  Sliders,
  Sun,
  Tag,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CompetitorProfile,
  CurrencyCode,
  IndustryCaseItem,
  NavSectionId,
  PlatformTemplate,
  ProductResearch,
  RecentCalcRecord,
  ScenarioConfig,
  ScoringWeights,
  SupplierProfile,
  ThemeMode,
  WorkspaceSnapshot,
} from './types/domain';
import {
  clearWorkspaceData,
  createInitialSnapshot,
  loadWorkspace,
  saveWorkspace,
} from './db/storage';
import { cloneCaseToProduct } from './data/cases';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { KanbanPage } from './pages/KanbanPage';
import { ScoringPage } from './pages/ScoringPage';
import { ProfitCalculatorPage } from './pages/ProfitCalculatorPage';
import { ReversePricingPage } from './pages/ReversePricingPage';
import { AdCalculatorPage } from './pages/AdCalculatorPage';
import { PlatformComparePage } from './pages/PlatformComparePage';
import { CrossBorderPage } from './pages/CrossBorderPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { CompetitorsPage } from './pages/CompetitorsPage';
import { CashflowPage } from './pages/CashflowPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { InventoryPage } from './pages/InventoryPage';
import { KnowledgePage } from './pages/KnowledgePage';
import { CasesPage } from './pages/CasesPage';
import { ReportPage } from './pages/ReportPage';
import { DataManagePage } from './pages/DataManagePage';

interface NavItem {
  id: NavSectionId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '决策总览', shortLabel: '总览', icon: LayoutDashboard, group: '总览' },
  { id: 'products', label: '商品研究档案', shortLabel: '选品库', icon: Package, group: '选品与档案' },
  { id: 'kanban', label: '选品机会池', shortLabel: '机会池', icon: Kanban, group: '选品与档案' },
  { id: 'scoring', label: '智能选品评分', shortLabel: '评分', icon: Award, group: '选品与档案' },
  { id: 'profit', label: '利润测算器', shortLabel: '利润台', icon: Calculator, group: '核心测算' },
  { id: 'reverse-pricing', label: '反向定价', shortLabel: '反推价', icon: Tag, group: '核心测算' },
  { id: 'ads', label: '广告投放测算', shortLabel: '广告', icon: Megaphone, group: '核心测算' },
  { id: 'platforms', label: '多平台利润对比', shortLabel: '多平台', icon: BarChart3, group: '渠道与供应链' },
  { id: 'cross-border', label: '跨境专用工具', shortLabel: '跨境', icon: Globe, group: '渠道与供应链' },
  { id: 'suppliers', label: '采购与供应商', shortLabel: '供应商', icon: Factory, group: '渠道与供应链' },
  { id: 'competitors', label: '竞品分析系统', shortLabel: '竞品', icon: Scale, group: '渠道与供应链' },
  { id: 'cashflow', label: '启动资金与回本', shortLabel: '资金', icon: TrendingUp, group: '经营模拟' },
  { id: 'scenarios', label: '情景模拟器', shortLabel: '情景', icon: Sliders, group: '经营模拟' },
  { id: 'inventory', label: '库存与补货', shortLabel: '库存', icon: Boxes, group: '经营模拟' },
  { id: 'knowledge', label: '电商知识中心', shortLabel: '知识', icon: BookOpen, group: '学习与交付' },
  { id: 'cases', label: '行业案例库', shortLabel: '案例', icon: Briefcase, group: '学习与交付' },
  { id: 'report', label: '商业报告导出', shortLabel: '报告', icon: FileText, group: '学习与交付' },
  { id: 'data', label: '数据与备份', shortLabel: '数据', icon: Database, group: '学习与交付' },
];

const NAV_GROUPS = ['总览', '选品与档案', '核心测算', '渠道与供应链', '经营模拟', '学习与交付'];

function syncThemeMeta(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = mode;
  const color = mode === 'dark' ? '#0B0B0D' : '#F2F3F5';
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  metas.forEach((m) => m.setAttribute('content', color));
}

export function App() {
  const [section, setSection] = useState<NavSectionId>('dashboard');
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(() => createInitialSnapshot());
  const [hydrated, setHydrated] = useState(false);
  const [activeProductId, setActiveProductId] = useState<string>('');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('epl_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  useEffect(() => {
    syncThemeMeta(theme);
    try {
      localStorage.setItem('epl_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    loadWorkspace().then((loaded) => {
      if (!mounted) return;
      setSnapshot(loaded);
      setActiveProductId(loaded.products[0]?.id ?? '');
      setHydrated(true);
    });
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const commit = (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
    setSaveState('saving');
    setSnapshot((prev) => {
      const next = updater(prev);
      saveWorkspace(next).finally(() => setSaveState('saved'));
      return next;
    });
  };

  const handleSaveProduct = (product: ProductResearch) => {
    commit((prev) => {
      const exists = prev.products.some((p) => p.id === product.id);
      const products = exists
        ? prev.products.map((p) => (p.id === product.id ? product : p))
        : [product, ...prev.products];
      return { ...prev, products };
    });
    setActiveProductId(product.id);
  };

  const handleDeleteProduct = (id: string) => {
    commit((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
    if (activeProductId === id) {
      const rest = snapshot.products.filter((p) => p.id !== id);
      setActiveProductId(rest[0]?.id ?? '');
    }
  };

  const handleSaveSupplier = (sup: SupplierProfile) => {
    commit((prev) => {
      const exists = prev.suppliers.some((s) => s.id === sup.id);
      return {
        ...prev,
        suppliers: exists
          ? prev.suppliers.map((s) => (s.id === sup.id ? sup : s))
          : [sup, ...prev.suppliers],
      };
    });
  };

  const handleDeleteSupplier = (id: string) => {
    commit((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== id),
    }));
  };

  const handleSaveCompetitor = (comp: CompetitorProfile) => {
    commit((prev) => {
      const exists = prev.competitors.some((c) => c.id === comp.id);
      return {
        ...prev,
        competitors: exists
          ? prev.competitors.map((c) => (c.id === comp.id ? comp : c))
          : [comp, ...prev.competitors],
      };
    });
  };

  const handleDeleteCompetitor = (id: string) => {
    commit((prev) => ({
      ...prev,
      competitors: prev.competitors.filter((c) => c.id !== id),
    }));
  };

  const handleCloneCase = (item: IndustryCaseItem) => {
    const cloned = cloneCaseToProduct(item);
    handleSaveProduct(cloned);
    setActiveProductId(cloned.id);
    setSection('profit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (target: NavSectionId) => {
    setSection(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectActiveAndGo = (id: string, target: NavSectionId) => {
    setActiveProductId(id);
    navigateTo(target);
  };

  const currentNavItem = NAV_ITEMS.find((i) => i.id === section) ?? NAV_ITEMS[0];

  const renderMain = () => {
    switch (section) {
      case 'dashboard':
        return (
          <DashboardPage
            products={snapshot.products}
            platforms={snapshot.platforms}
            scoringWeights={snapshot.scoringWeights}
            recentCalcs={snapshot.recentCalcs}
            activeProductId={activeProductId}
            onSelectActiveProduct={setActiveProductId}
            onNavigate={navigateTo}
          />
        );
      case 'products':
        return (
          <ProductsPage
            products={snapshot.products}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onSelectActiveAndGo={handleSelectActiveAndGo}
          />
        );
      case 'kanban':
        return (
          <KanbanPage
            products={snapshot.products}
            scoringWeights={snapshot.scoringWeights}
            onUpdateProduct={handleSaveProduct}
            onSelectActiveAndGo={handleSelectActiveAndGo}
          />
        );
      case 'scoring':
        return (
          <ScoringPage
            products={snapshot.products}
            activeProductId={activeProductId}
            weights={snapshot.scoringWeights}
            onSelectActiveProduct={setActiveProductId}
            onUpdateProduct={handleSaveProduct}
            onUpdateWeights={(w: ScoringWeights) =>
              commit((prev) => ({ ...prev, scoringWeights: w }))
            }
          />
        );
      case 'profit':
        return (
          <ProfitCalculatorPage
            products={snapshot.products}
            activeProductId={activeProductId}
            onRecordCalc={(rec: RecentCalcRecord) =>
              commit((prev) => ({
                ...prev,
                recentCalcs: [rec, ...prev.recentCalcs].slice(0, 30),
              }))
            }
          />
        );
      case 'reverse-pricing':
        return (
          <ReversePricingPage
            products={snapshot.products}
            activeProductId={activeProductId}
          />
        );
      case 'ads':
        return (
          <AdCalculatorPage
            products={snapshot.products}
            activeProductId={activeProductId}
          />
        );
      case 'platforms':
        return (
          <PlatformComparePage
            products={snapshot.products}
            activeProductId={activeProductId}
            platforms={snapshot.platforms}
            onUpdatePlatforms={(platforms: PlatformTemplate[]) =>
              commit((prev) => ({ ...prev, platforms }))
            }
          />
        );
      case 'cross-border':
        return (
          <CrossBorderPage
            fxRates={snapshot.fxRates}
            onUpdateFxRates={(fxRates: Record<CurrencyCode, number>) =>
              commit((prev) => ({ ...prev, fxRates }))
            }
          />
        );
      case 'suppliers':
        return (
          <SuppliersPage
            suppliers={snapshot.suppliers}
            products={snapshot.products}
            onSaveSupplier={handleSaveSupplier}
            onDeleteSupplier={handleDeleteSupplier}
          />
        );
      case 'competitors':
        return (
          <CompetitorsPage
            competitors={snapshot.competitors}
            products={snapshot.products}
            onSaveCompetitor={handleSaveCompetitor}
            onDeleteCompetitor={handleDeleteCompetitor}
          />
        );
      case 'cashflow':
        return (
          <CashflowPage
            products={snapshot.products}
            activeProductId={activeProductId}
          />
        );
      case 'scenarios':
        return (
          <ScenariosPage
            scenarios={snapshot.scenarios}
            onUpdateScenarios={(scenarios: ScenarioConfig[]) =>
              commit((prev) => ({ ...prev, scenarios }))
            }
          />
        );
      case 'inventory':
        return (
          <InventoryPage
            products={snapshot.products}
            activeProductId={activeProductId}
          />
        );
      case 'knowledge':
        return <KnowledgePage onNavigate={navigateTo} />;
      case 'cases':
        return <CasesPage onCloneCase={handleCloneCase} />;
      case 'report':
        return (
          <ReportPage
            products={snapshot.products}
            suppliers={snapshot.suppliers}
            competitors={snapshot.competitors}
            scoringWeights={snapshot.scoringWeights}
            activeProductId={activeProductId}
            onSelectActiveProduct={setActiveProductId}
          />
        );
      case 'data':
        return (
          <DataManagePage
            snapshot={snapshot}
            onImportSnapshot={(next) => {
              setSnapshot(next);
              setActiveProductId(next.products[0]?.id ?? '');
              saveWorkspace(next);
            }}
            onAppendProducts={(prods) =>
              commit((prev) => ({
                ...prev,
                products: [...prods, ...prev.products],
              }))
            }
            onRestoreDemo={() => {
              const demo = createInitialSnapshot();
              setSnapshot(demo);
              setActiveProductId(demo.products[0]?.id ?? '');
              saveWorkspace(demo);
            }}
            onClearAll={() => {
              clearWorkspaceData().then((empty) => {
                setSnapshot(empty);
                setActiveProductId('');
              });
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 桌面端左侧导航栏 */}
      <aside className="no-print hidden lg:flex lg:flex-col w-[248px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 h-[100dvh]">
        <div className="px-4 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-[var(--accent)] text-white flex items-center justify-center font-bold text-[14px]">
              PL
            </div>
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold leading-tight text-[var(--text-primary)] truncate">
                选品与利润工作台
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                Profit Lab · 本地离线 PWA
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto sheet-scroll px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group}>
                <div className="px-2.5 mb-1 text-[11.5px] font-medium text-[var(--text-muted)]">
                  {group}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`nav-item pressable w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13.5px] font-medium text-left ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover-surface'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
          <span>{hydrated ? (saveState === 'saving' ? '保存中…' : 'IndexedDB 已保存') : '载入中…'}</span>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="pressable hover-surface p-2 rounded-[8px] text-[var(--text-secondary)]"
            title="切换深浅色模式"
            aria-label="切换深浅色模式"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* 主工作区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 移动端顶部毛玻璃栏（适配 iPhone 灵动岛安全区域） */}
        <header className="no-print lg:hidden sticky top-0 z-30 glass-chrome border-b safe-top">
          <div className="h-[52px] px-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-[8px] bg-[var(--accent)] text-white flex items-center justify-center font-bold text-[12px] shrink-0">
                PL
              </div>
              <span className="text-[15px] font-semibold truncate">{currentNavItem.label}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isOffline && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--risk-soft)] text-[var(--risk)] text-[11px] font-medium">
                  <WifiOff className="w-3 h-3" />
                  离线
                </span>
              )}
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="pressable p-2 rounded-[9px] text-[var(--text-secondary)]"
                aria-label="切换主题"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] bg-[var(--bg-subtle)] text-[12.5px] font-medium text-[var(--text-primary)]"
              >
                <Grid className="w-3.5 h-3.5" />
                全部
              </button>
            </div>
          </div>
        </header>

        {/* 离线状态横幅（桌面端） */}
        {isOffline && (
          <div className="no-print hidden lg:flex items-center justify-center gap-2 py-1.5 bg-[var(--risk-soft)] text-[var(--risk)] text-[12.5px] font-medium border-b border-[var(--border-hairline)]">
            <WifiOff className="w-3.5 h-3.5" />
            当前处于离线模式 · 所有本地计算、档案与知识库均可正常使用
          </div>
        )}

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10">
          {renderMain()}
        </main>
      </div>

      {/* 移动端底部悬浮 Liquid Glass 胶囊导航栏（适配 iPhone 底部安全区域） */}
      <nav
        aria-label="移动端主导航"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 px-3 pb-2 pointer-events-none safe-bottom"
      >
        <div className="pointer-events-auto max-w-md mx-auto glass-chrome border rounded-[18px] p-1.5 grid grid-cols-5 gap-1 shadow-lg">
          {(
            [
              { id: 'dashboard', label: '总览', icon: LayoutDashboard },
              { id: 'products', label: '选品库', icon: Package },
              { id: 'profit', label: '利润台', icon: Calculator },
              { id: 'platforms', label: '多平台', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                className={`pressable flex flex-col items-center justify-center min-h-[46px] rounded-[12px] text-[11px] font-medium ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={1.85} />
                <span className="mt-0.5">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`pressable flex flex-col items-center justify-center min-h-[46px] rounded-[12px] text-[11px] font-medium ${
              mobileMenuOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Grid className="w-[18px] h-[18px]" strokeWidth={1.85} />
            <span className="mt-0.5">更多</span>
          </button>
        </div>
      </nav>

      {/* 移动端全部功能模块抽屉 */}
      {mobileMenuOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[84dvh] bg-[var(--bg-surface)] rounded-t-[22px] border-t border-[var(--border-hairline)] flex flex-col overflow-hidden safe-bottom"
          >
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">全部功能模块</h2>
                <p className="text-[12px] text-[var(--text-muted)]">
                  选品档案、核心测算、跨境工具、知识中心与报告导出
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="pressable p-2 rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sheet-scroll space-y-4">
              {NAV_GROUPS.map((group) => (
                <div key={group}>
                  <div className="text-[12px] font-medium text-[var(--text-muted)] mb-2 px-1">
                    {group}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                      const Icon = item.icon;
                      const active = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateTo(item.id)}
                          className={`pressable flex items-center gap-2.5 p-3 rounded-[12px] text-left text-[13px] font-medium min-h-[46px] ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'bg-[var(--bg-subtle)]/75 text-[var(--text-primary)]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
