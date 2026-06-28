import React from 'react';
import {
  BarChart2, GitBranch, Clock, Database, Search,
  List, HelpCircle, TrendingUp, AlertOctagon, Sparkles,
} from 'lucide-react';

export const QUERY_TYPE_META = {
  COUNT:                  { variant: 'cyan',   label: 'Count',          icon: BarChart2,    desc: 'Exact count — no LLM.' },
  AGGREGATION:            { variant: 'blue',   label: 'Aggregation',    icon: BarChart2,    desc: 'Group-by / ranking — no LLM.' },
  COMPARISON:             { variant: 'info',   label: 'Comparison',     icon: GitBranch,    desc: 'Entity comparison — no LLM.' },
  STATISTICS:             { variant: 'blue',   label: 'Statistics',     icon: BarChart2,    desc: 'Statistical distribution — no LLM.' },
  CRITICAL_EVENT_ANALYSIS:{ variant: 'error',  label: 'Critical Events',icon: AlertOctagon, desc: 'Severity-scored critical events — no LLM.' },
  TREND_ANALYSIS:         { variant: 'orange', label: 'Trend Analysis', icon: TrendingUp,   desc: 'Frequency trend analysis — no LLM.' },
  TIMELINE:               { variant: 'purple', label: 'Timeline',       icon: Clock,        desc: 'Chronological log sequence — no LLM.' },
  METADATA_SEARCH:        { variant: 'debug',  label: 'Metadata',       icon: Database,     desc: 'Answered from schema/summary cache.' },
  LOG_SEARCH:             { variant: 'success',label: 'Log Search',     icon: Search,       desc: 'Hybrid retrieval + metadata filter — no LLM.' },
  SUMMARY:                { variant: 'warn',   label: 'Summary',        icon: List,         desc: 'Clustered log summarization via LLM.' },
  ROOT_CAUSE:             { variant: 'pink',   label: 'Root Cause',     icon: HelpCircle,   desc: 'Root-cause analysis via FLAN-T5.' },
  HYBRID:                 { variant: 'warn',   label: 'Hybrid',         icon: Sparkles,     desc: 'Keyword + semantic retrieval + FLAN-T5.' },
  ANALYTICS:              { variant: 'cyan',   label: 'Analytics',      icon: BarChart2,    desc: 'Direct dataset computation — no LLM.' },
  METADATA:               { variant: 'debug',  label: 'Metadata',       icon: Database,     desc: 'Answered from dataset summary cache.' },
  SEMANTIC:               { variant: 'success',label: 'Semantic',       icon: Sparkles,     desc: 'Hybrid vector retrieval + FLAN-T5.' },
};

const variantClasses = {
  cyan:   'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800',
  blue:   'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
  info:   'bg-sky-50 dark:bg-sky-950/30 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800',
  error:  'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800',
  orange: 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800',
  purple: 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800',
  debug:  'bg-violet-50 dark:bg-violet-950/30 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800',
  success:'bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800',
  warn:   'bg-yellow-50 dark:bg-yellow-950/30 text-yellow-600 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
  pink:   'bg-pink-50 dark:bg-pink-950/30 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-800',
  gray:   'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700',
};

export function QueryTypeBadge({ type, size = 'sm' }) {
  if (!type) return null;
  const meta = QUERY_TYPE_META[type] || { variant: 'gray', label: type, icon: null, desc: '' };
  const IconComp = meta.icon;
  const cls = variantClasses[meta.variant] || variantClasses.gray;
  const iconSize = size === 'sm' ? 11 : 14;

  return (
    <span
      title={meta.desc}
      className={`badge border ${cls} cursor-default`}
    >
      {IconComp && <IconComp size={iconSize} />}
      {meta.label}
    </span>
  );
}
