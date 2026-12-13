import type {
  NormalizedRunData,
  PromptScenario,
  RunAnalysis,
  UserSettings,
} from '../../types/run';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatPace,
} from '../../lib/format';

export function buildCoachPrompt(
  run: NormalizedRunData,
  analysis: RunAnalysis,
  settings: UserSettings,
  recentRuns: NormalizedRunData[] = [],
  scenario: PromptScenario = 'review'
): string {
  const lines: string[] = [];

  lines.push(
    '你是一位经验丰富的业余大众跑步教练与运动科学顾问，请用通俗、友好、直接的中文（不堆砌晦涩术语）帮我深度复盘这次跑步，并给出可落地的训练建议。'
  );
  lines.push('');

  // 1. 跑者基准
  lines.push('## 一、跑者个人心率基准');
  const ageText = analysis.hrProfile.isDefaultAge
    ? `${analysis.hrProfile.ageUsed} 岁（未设置年龄，暂按默认值估算）`
    : `${settings.age} 岁`;
  const rhrText = analysis.hrProfile.restingHr
    ? `，静息心率 ${analysis.hrProfile.restingHr} bpm（采用 Karvonen 储备心率法）`
    : '（未设置静息心率，采用 Tanaka 公式估算最大心率）';
  lines.push(
    `- 年龄：${ageText}，估算最大心率 ${analysis.hrProfile.maxHr} bpm${rhrText}`
  );
  lines.push(`- 设定周跑量目标：${settings.weeklyGoalKm} km`);
  lines.push('');

  // 2. 本次跑步数据
  lines.push('## 二、本次跑步核心数据');
  lines.push(`- 训练类型：${analysis.workoutTypeLabel}（综合执行评分 ${analysis.executionScore}/100）`);
  lines.push(`- 开始时间：${formatDateTime(run.start)}`);
  lines.push(`- 距离：${formatDistance(run.distanceKm)} km`);
  lines.push(`- 用时：${formatDuration(run.durationSec)}`);
  lines.push(`- 平均配速：${formatPace(run.avgPaceSecPerKm)} /km`);
  if (run.kcal !== undefined) {
    lines.push(`- 消耗热量：${run.kcal} kcal`);
  }

  if (run.summary.avgHr !== undefined) {
    const minMax =
      run.summary.minHr !== undefined && run.summary.maxHr !== undefined
        ? `（范围 ${run.summary.minHr}–${run.summary.maxHr} bpm）`
        : '';
    lines.push(`- 平均心率：${run.summary.avgHr} bpm${minMax}`);
  }
  if (analysis.aerobicEf !== undefined) {
    const eqText = analysis.equivPace150Sec
      ? `（150 bpm 等效有氧配速约 ${formatPace(analysis.equivPace150Sec)} /km）`
      : '';
    lines.push(`- 有氧效率 (EF)：${analysis.aerobicEf} m/min/bpm${eqText}`);
  }
  lines.push(
    `- 训练负荷 TRIMP：${analysis.trimp}（建议恢复 ${analysis.recoveryHours} 小时）`
  );

  if (
    analysis.paceMetrics.firstHalfPaceSecPerKm &&
    analysis.paceMetrics.secondHalfPaceSecPerKm
  ) {
    lines.push(
      `- 前后半程配速：前半程 ${formatPace(analysis.paceMetrics.firstHalfPaceSecPerKm)} → 后半程 ${formatPace(analysis.paceMetrics.secondHalfPaceSecPerKm)}（变化 ${analysis.paceMetrics.fadePercent ?? 0}%）`
    );
  }
  if (analysis.hrDrift.firstHalfAvgHr && analysis.hrDrift.secondHalfAvgHr) {
    lines.push(
      `- 前后半程心率：前半程 ${analysis.hrDrift.firstHalfAvgHr} bpm → 后半程 ${analysis.hrDrift.secondHalfAvgHr} bpm（漂移 ${analysis.hrDrift.driftPercent ?? 0}%）`
    );
  }
  if (run.series.hr.length > 0) {
    const zoneSummary = analysis.hrZones
      .filter((z) => z.percent > 0)
      .map((z) => `${z.label} ${z.percent}%`)
      .join('、');
    if (zoneSummary) {
      lines.push(`- 心率区间分布：${zoneSummary}`);
    }
  }

  if (analysis.splits.length > 0) {
    const splitText = analysis.splits
      .map((s) =>
        `${s.label} ${formatPace(s.paceSecPerKm)}${s.avgHr ? `(${s.avgHr}bpm)` : ''}`
      )
      .join(' | ');
    lines.push(`- 分段详情：${splitText}`);
  }

  // 可选跑姿进阶指标（缺则不输出）
  const formParts: string[] = [];
  if (run.summary.avgCadence !== undefined) {
    formParts.push(`平均步频 ${run.summary.avgCadence} spm`);
  }
  if (run.summary.avgStrideM !== undefined) {
    formParts.push(`平均步幅 ${run.summary.avgStrideM} m`);
  }
  if (run.summary.avgGctMs !== undefined) {
    formParts.push(`触地时间 ${run.summary.avgGctMs} ms`);
  }
  if (run.summary.avgVoCm !== undefined) {
    formParts.push(`垂直振幅 ${run.summary.avgVoCm} cm`);
  }
  if (run.summary.avgPowerW !== undefined) {
    formParts.push(`跑步功率 ${run.summary.avgPowerW} W`);
  }
  if (formParts.length > 0) {
    lines.push(`- 跑姿与动力学指标：${formParts.join('，')}`);
  }

  if (run.rpe !== undefined || run.note) {
    const rpePart = run.rpe !== undefined ? `主观疲劳 RPE ${run.rpe}/10` : '';
    const notePart = run.note ? `随手记「${run.note}」` : '';
    lines.push(`- 跑者主观反馈：${[rpePart, notePart].filter(Boolean).join('；')}`);
  }
  lines.push('');

  // 3. 本地规则引擎初诊
  lines.push('## 三、本地引擎初诊摘要');
  lines.push(`- 总评：${analysis.headline}`);
  if (analysis.issues.length > 0) {
    lines.push('- 识别到的问题：');
    for (const issue of analysis.issues) {
      lines.push(`  - ${issue.title}：${issue.detail}`);
    }
  }
  if (analysis.highlights.length > 0) {
    lines.push('- 本次亮点：');
    for (const hl of analysis.highlights) {
      lines.push(`  - ${hl.title}：${hl.detail}`);
    }
  }
  lines.push('');

  // 4. 最近 3 次历史趋势对比（排除本次自身）
  const history = recentRuns
    .filter((item) => item.id !== run.id)
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime())
    .slice(0, 3);

  if (history.length > 0) {
    lines.push('## 四、近期历史跑步参考（最近最多 3 次）');
    history.forEach((h, idx) => {
      const hrPart = h.summary.avgHr !== undefined ? `，均心率 ${h.summary.avgHr} bpm` : '';
      const cadPart =
        h.summary.avgCadence !== undefined ? `，步频 ${h.summary.avgCadence} spm` : '';
      lines.push(
        `${idx + 1}. ${formatDateTime(h.start)}：${formatDistance(h.distanceKm)} km，用时 ${formatDuration(h.durationSec)}，均速 ${formatPace(h.avgPaceSecPerKm)}${hrPart}${cadPart}`
      );
    });
    lines.push('');
  }

  // 5. 提问指令（按场景定制）
  lines.push('## 五、请帮我重点解答以下问题');
  if (scenario === 'injury_form') {
    lines.push('1. 结合我的步频、步幅、触地时间、垂直振幅、掉速节点及主观体感，评估当前的跑步经济性与下肢（膝踝、跟腱、小腿）潜在劳损风险。');
    lines.push('2. 最需要纠正的 1 个跑姿动作习惯是什么？跑步中用什么口令或体感提示来调整？');
    lines.push('3. 推荐 2 个居家 5 分钟就能做的基础下肢力量/稳定性激活练习。');
  } else if (scenario === 'weekly_plan') {
    lines.push(`1. 结合我当前每周 ${settings.weeklyGoalKm} km 的目标、本次 TRIMP (${analysis.trimp}) 负荷与近期历史表现，帮我安排未来 7 天的 3 次跑步训练课表。`);
    lines.push('2. 请明确写出每次训练的类型、建议距离、目标配速区间和心率上限。');
    lines.push('3. 哪些天适合纯休息或只做静态拉伸？如果当天状态偏累怎么减量？');
  } else {
    lines.push('1. 结合我的心率、配速变化、有氧效率 EF（以及近期对比），这次的体感负荷和有氧表现如何？');
    lines.push('2. 最值得优先改掉的一个小习惯是什么？下一次跑前热身或起跑前 1 公里具体怎么调整？');
    lines.push('3. 帮我定一个下一次跑步的简单小目标（目标配速/心率范围 + 跑后恢复注意事项）。');
  }

  return lines.join('\n');
}
