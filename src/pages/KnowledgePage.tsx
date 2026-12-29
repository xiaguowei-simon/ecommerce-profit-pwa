import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Search, XCircle } from 'lucide-react';
import type { NavSectionId } from '../types/domain';
import { KNOWLEDGE_ITEMS, KNOWLEDGE_TOPICS } from '../data/knowledge';
import { Badge, SectionHeader } from '../components/ui';

interface KnowledgePageProps {
  onNavigate: (section: NavSectionId) => void;
}

export const KnowledgePage: React.FC<KnowledgePageProps> = ({ onNavigate }) => {
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string>(KNOWLEDGE_ITEMS[0]?.id ?? '');

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return KNOWLEDGE_ITEMS.filter((item) => {
      if (selectedTopic !== 'all' && item.topicName !== selectedTopic) return false;
      if (!kw) return true;
      return (
        item.title.toLowerCase().includes(kw) ||
        item.topicName.toLowerCase().includes(kw) ||
        item.summary.toLowerCase().includes(kw) ||
        item.explanation.toLowerCase().includes(kw) ||
        item.exampleCase.toLowerCase().includes(kw)
      );
    });
  }, [selectedTopic, query]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="电商知识学习中心"
        subtitle={`覆盖 ${KNOWLEDGE_TOPICS.length} 大商业专题 · 共 ${KNOWLEDGE_ITEMS.length} 篇实战条目，每篇均含通俗解释、数值案例、实操步骤、常见误区与直达工具入口。`}
      />

      {/* 搜索与 20 专题筛选 */}
      <div className="surface-panel p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索关键词（如：毛利率、加价率、体积重、ROAS、CAC、补货、退货、复盘）…"
            className="field-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTopic('all')}
            className={`pressable px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium ${
              selectedTopic === 'all'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            全部专题 ({KNOWLEDGE_ITEMS.length})
          </button>
          {KNOWLEDGE_TOPICS.map((topic, idx) => (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic(topic)}
              className={`pressable px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium ${
                selectedTopic === topic
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {idx + 1}. {topic}
            </button>
          ))}
        </div>
      </div>

      <div className="text-[12.5px] text-[var(--text-muted)]">
        当前匹配 {filtered.length} / {KNOWLEDGE_ITEMS.length} 条实战知识
      </div>

      {/* 条目列表 */}
      <div className="space-y-3">
        {filtered.map((item) => {
          const isOpen = expandedId === item.id;
          return (
            <div key={item.id} className="surface-panel overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? '' : item.id)}
                className="w-full p-4 text-left flex items-start justify-between gap-3 hover-surface"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Badge tone="accent">
                      {item.topicIndex}. {item.topicName}
                    </Badge>
                    <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      {item.id.toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">{item.summary}</p>
                </div>
                <BookOpen
                  className={`w-4 h-4 shrink-0 mt-1 transition-transform ${
                    isOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3.5 text-[13.5px]">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)] mb-1">
                      通俗解释
                    </div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{item.explanation}</p>
                  </div>

                  <div className="p-3 rounded-[10px] bg-[var(--accent-soft)]">
                    <div className="text-[12.5px] font-semibold text-[var(--accent)] mb-1">
                      计算与经营案例
                    </div>
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed tabular-nums">
                      {item.exampleCase}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/70">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--profit)] mb-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        实际操作步骤
                      </div>
                      <ol className="space-y-1 text-[12.5px] text-[var(--text-secondary)] list-decimal list-inside">
                        {item.actionSteps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>
                    </div>

                    <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/70">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--risk)] mb-1.5">
                        <XCircle className="w-3.5 h-3.5" />
                        常见错误与避坑
                      </div>
                      <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
                        {item.commonMistakes.map((m, idx) => (
                          <li key={idx}>• {m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.relatedTool)}
                      className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium"
                    >
                      {item.relatedToolLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
