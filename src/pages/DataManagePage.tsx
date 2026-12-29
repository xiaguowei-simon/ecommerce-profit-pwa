import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ProductResearch, WorkspaceSnapshot } from '../types/domain';
import {
  CURRENT_SCHEMA_VERSION,
  exportProductsToCsv,
  importProductsFromCsv,
  triggerDownload,
  validateWorkspaceImport,
} from '../db/storage';
import { MetricCell, NoticeBar, SectionHeader } from '../components/ui';

interface DataManagePageProps {
  snapshot: WorkspaceSnapshot;
  onImportSnapshot: (next: WorkspaceSnapshot) => void;
  onAppendProducts: (products: ProductResearch[]) => void;
  onRestoreDemo: () => void;
  onClearAll: () => void;
}

export const DataManagePage: React.FC<DataManagePageProps> = ({
  snapshot,
  onImportSnapshot,
  onAppendProducts,
  onRestoreDemo,
  onClearAll,
}) => {
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'profit' | 'warning' | 'info'; text: string } | null>(null);

  const approxSizeKb = Math.round((new Blob([JSON.stringify(snapshot)]).size / 1024) * 10) / 10;

  const handleJsonExport = () => {
    const date = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `ecommerce-profit-lab-backup-${date}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json;charset=utf-8',
    );
    setStatusMsg({ tone: 'profit', text: '全量 JSON 备份已下载至本地，建议定期妥善保存。' });
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const checked = validateWorkspaceImport(parsed);
      if (!checked.valid || !checked.data) {
        setStatusMsg({ tone: 'warning', text: `JSON 校验失败：${checked.error}` });
        return;
      }
      if (
        !window.confirm(
          `校验通过！将恢复 ${checked.data.products.length} 个商品、${checked.data.suppliers.length} 家供应商、${checked.data.competitors.length} 个竞品并覆盖当前工作区，确认继续吗？`,
        )
      ) {
        return;
      }
      onImportSnapshot(checked.data);
      setStatusMsg({
        tone: 'profit',
        text: `已成功恢复备份（含 ${checked.data.products.length} 个商品档案）。`,
      });
    } catch {
      setStatusMsg({ tone: 'warning', text: '无法解析该 JSON 文件，请确认文件完整无损坏。' });
    }
  };

  const handleCsvExport = () => {
    const date = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `products-export-${date}.csv`,
      exportProductsToCsv(snapshot.products),
      'text/csv;charset=utf-8',
    );
    setStatusMsg({ tone: 'profit', text: '已导出带 UTF-8 BOM 的商品档案 CSV（可直接用 Excel 打开）。' });
  };

  const handleCsvTemplate = () => {
    const sampleCsv =
      '\uFEFF商品名称,商品编号,商品类别,目标平台,目标市场,采购单价,最低起订量,包装成本,国内运费,国际运费,关税,计划售价,竞品售价,平台佣金%,支付费率%,单件广告费,退货率%,仅退款率%,预计月销量,研究状态,供应商,标签,个人备注\n' +
      '示例便携桌面风扇,FAN-001,家居用品,taobao,中国大陆,19.5,100,3,5,0,0,69,75,0.6,0.6,10,5,1,300,to_research,深圳小家电厂,夏季|轻小件,CSV模板示例行';
    triggerDownload('products-import-template.csv', sampleCsv, 'text/csv;charset=utf-8');
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { products, errors } = importProductsFromCsv(text);
      if (products.length === 0) {
        setStatusMsg({ tone: 'warning', text: `CSV 导入失败：${errors.join(' ')}` });
        return;
      }
      onAppendProducts(products);
      setStatusMsg({
        tone: 'profit',
        text: `成功导入 ${products.length} 条商品档案${errors.length > 0 ? `（另有 ${errors.length} 行异常已跳过）` : ''}。`,
      });
    } catch {
      setStatusMsg({ tone: 'warning', text: '读取 CSV 文件失败。' });
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="本地数据与备份管理"
        subtitle="所有商业数据严格保存在浏览器本地 IndexedDB，无服务器上传、无云端追踪，支持离线全量备份与迁移。"
      />

      <NoticeBar tone="profit">
        <div className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          隐私与本地优先承诺
        </div>
        <p className="mt-0.5 text-[12.5px]">
          您的商品成本、供应商报价、竞品观察和商业测算均 100% 存储在当前设备的 IndexedDB 中，绝不在后台上传任何服务器。更换设备或清理浏览器缓存前，请务必导出 JSON 备份。
        </p>
      </NoticeBar>

      {statusMsg && <NoticeBar tone={statusMsg.tone}>{statusMsg.text}</NoticeBar>}

      {/* 存储概览 */}
      <div className="surface-panel p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">本地 IndexedDB 状态</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell label="数据架构版本" value={`v${CURRENT_SCHEMA_VERSION}`} />
          <MetricCell label="商品研究档案" value={`${snapshot.products.length}`} tone="accent" />
          <MetricCell label="供应商档案" value={`${snapshot.suppliers.length}`} />
          <MetricCell label="竞品观察样本" value={`${snapshot.competitors.length}`} />
          <MetricCell label="已保存场景" value={`${snapshot.scenarios.length}`} />
          <MetricCell label="本地占用估算" value={`${approxSizeKb} KB`} hint="自动实时保存" />
        </div>
      </div>

      {/* JSON 全量备份与恢复 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            全量 JSON 备份与恢复（推荐跨设备迁移）
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            完整包含所有商品档案（含压缩图片）、供应商、竞品、自定义平台费率、汇率表、评分权重与场景配置，导入前自动执行数据格式校验。
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleJsonExport}
              className="pressable hover-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium"
            >
              <Download className="w-4 h-4" />
              导出全量 JSON
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
            >
              <Upload className="w-4 h-4" />
              校验并恢复 JSON
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleJsonImport}
            />
          </div>
        </div>

        {/* CSV 商品批量导入导出 */}
        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            商品档案 CSV 批量导入与导出（Excel 兼容）
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            支持将线下 Excel 整理好的商品表批量导入工作台，或将当前所有选品档案导出为 CSV 进行表格二次分析。
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCsvExport}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
            >
              <FileSpreadsheet className="w-4 h-4" />
              导出商品 CSV
            </button>
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
            >
              <Upload className="w-4 h-4" />
              导入商品 CSV
            </button>
            <button
              type="button"
              onClick={handleCsvTemplate}
              className="pressable px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[12.5px] font-medium text-[var(--text-secondary)]"
            >
              下载 CSV 模板
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvImport}
            />
          </div>
        </div>
      </div>

      {/* 危险操作区 */}
      <div className="surface-panel p-5 space-y-3">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">重置与清理</h3>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('将恢复内置教学示例商品、供应商与竞品数据，确认继续吗？')) {
                onRestoreDemo();
                setStatusMsg({ tone: 'info', text: '已恢复初始教学示例数据。' });
              }
            }}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            恢复示例初始化数据
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm('警告：此操作将清空所有本地商品、供应商、竞品和测算记录！确认清空吗？') &&
                window.confirm('再次确认：您确定已完成 JSON 备份并永久清空当前工作区数据？')
              ) {
                onClearAll();
                setStatusMsg({ tone: 'warning', text: '已清空本地工作区数据。' });
              }
            }}
            className="pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--loss-soft)] text-[var(--loss)] text-[13px] font-medium"
          >
            <Trash2 className="w-4 h-4" />
            清空全部本地数据
          </button>
        </div>
      </div>
    </div>
  );
};
