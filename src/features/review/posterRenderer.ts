import type {
  PersonalRecordBadge,
  RunAnalysis,
  StoredRunRecord,
} from '../../types/run';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatPace,
} from '../../lib/format';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';
  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && chars.length > lines.join('').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

export function renderSharePosterCanvas(
  canvas: HTMLCanvasElement,
  run: StoredRunRecord,
  analysis: RunAnalysis,
  prs: PersonalRecordBadge[] = []
): void {
  const W = 1080;
  const H = 1440;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontSans =
    '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif';

  // 1. 深色运动流光背景
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0B1120');
  bg.addColorStop(0.5, '#0F172A');
  bg.addColorStop(1, '#111C38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(860, 180, 20, 860, 180, 560);
  glow.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
  glow.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const glowBottom = ctx.createRadialGradient(200, 1260, 20, 200, 1260, 480);
  glowBottom.addColorStop(0, 'rgba(14, 165, 233, 0.2)');
  glowBottom.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 0, W, H);

  // 2. 顶部品牌与日期 + 执行评分环
  ctx.fillStyle = '#38BDF8';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText('RUNBUDDY · 跑步复盘报告', 72, 98);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 26px ${fontSans}`;
  ctx.fillText(
    `${formatDateTime(run.start)}  ·  ${analysis.workoutTypeLabel}`,
    72,
    142
  );

  // 评分环
  const scoreX = 928;
  const scoreY = 122;
  const scoreR = 58;
  ctx.beginPath();
  ctx.arc(scoreX, scoreY, scoreR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 10;
  ctx.stroke();

  const scoreColor =
    analysis.executionScore >= 85
      ? '#10B981'
      : analysis.executionScore >= 70
        ? '#38BDF8'
        : '#F59E0B';
  ctx.beginPath();
  ctx.arc(
    scoreX,
    scoreY,
    scoreR,
    -Math.PI / 2,
    -Math.PI / 2 + (analysis.executionScore / 100) * Math.PI * 2
  );
  ctx.strokeStyle = scoreColor;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = `800 38px ${fontSans}`;
  ctx.fillText(String(analysis.executionScore), scoreX, scoreY + 10);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 18px ${fontSans}`;
  ctx.fillText('执行分', scoreX, scoreY + 34);
  ctx.textAlign = 'left';

  // 3. 巨型核心里程展示
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 144px ${fontSans}`;
  const distText = formatDistance(run.distanceKm);
  ctx.fillText(distText, 72, 336);
  const distW = ctx.measureText(distText).width;
  ctx.fillStyle = '#60A5FA';
  ctx.font = `700 44px ${fontSans}`;
  ctx.fillText('km', 72 + distW + 18, 336);

  // 4. PR 勋章胶囊
  let badgeX = 72;
  if (prs.length > 0) {
    for (const pr of prs.slice(0, 3)) {
      const label = `★ ${pr.label}`;
      ctx.font = `700 22px ${fontSans}`;
      const bw = ctx.measureText(label).width + 36;
      drawRoundRect(ctx, badgeX, 372, bw, 46, 23);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(label, badgeX + 18, 403);
      badgeX += bw + 14;
    }
  }

  // 5. 4 格核心数据玻璃卡
  const statsY = prs.length > 0 ? 448 : 400;
  drawRoundRect(ctx, 72, statsY, 936, 178, 32);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const statsCols = [
    { label: '平均配速', value: `${formatPace(run.avgPaceSecPerKm)}/km` },
    { label: '总用时', value: formatDuration(run.durationSec) },
    {
      label: '平均心率',
      value: run.summary.avgHr ? `${run.summary.avgHr} bpm` : '—',
    },
    {
      label: '有氧效率 EF',
      value: analysis.aerobicEf ? `${analysis.aerobicEf}` : `TRIMP ${analysis.trimp}`,
    },
  ];
  statsCols.forEach((col, i) => {
    const cx = 108 + i * 228;
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText(col.label, cx, statsY + 62);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 38px ${fontSans}`;
    ctx.fillText(col.value, cx, statsY + 124);
  });

  // 6. 可视化主卡片（优先绘制轨迹轮廓，无轨迹则绘制配速/心率双曲线）
  const visualY = statsY + 210;
  const visualH = 380;
  drawRoundRect(ctx, 72, visualY, 936, visualH, 32);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.stroke();

  if (run.routePoints && run.routePoints.length >= 4) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText('GPS 离线运动轨迹', 108, visualY + 48);

    const pts = run.routePoints;
    const midLatRad =
      (((Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) /
        2) *
        Math.PI) /
      180;
    const lonScale = Math.max(0.2, Math.cos(midLatRad));
    const proj = pts.map(([lat, lon]) => ({ x: lon * lonScale, y: lat }));
    const minX = Math.min(...proj.map((p) => p.x));
    const maxX = Math.max(...proj.map((p) => p.x));
    const minY = Math.min(...proj.map((p) => p.y));
    const maxY = Math.max(...proj.map((p) => p.y));
    const spanX = maxX - minX || 1e-5;
    const spanY = maxY - minY || 1e-5;
    const boxW = 820;
    const boxH = 260;
    const scale = Math.min(boxW / spanX, boxH / spanY);
    const ox = 128 + (boxW - spanX * scale) / 2;
    const oy = visualY + 84 + (boxH - spanY * scale) / 2;

    const screenPts = proj.map((p) => ({
      x: ox + (p.x - minX) * scale,
      y: oy + (maxY - p.y) * scale,
    }));

    const lineGrad = ctx.createLinearGradient(128, visualY, 948, visualY + visualH);
    lineGrad.addColorStop(0, '#34D399');
    lineGrad.addColorStop(0.5, '#38BDF8');
    lineGrad.addColorStop(1, '#818CF8');

    ctx.beginPath();
    screenPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 7;
    ctx.stroke();

    const sPt = screenPts[0];
    const ePt = screenPts[screenPts.length - 1];
    ctx.beginPath();
    ctx.arc(sPt.x, sPt.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#10B981';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ePt.x, ePt.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#F43F5E';
    ctx.fill();
  } else if (run.series.paceSecPerKm.length >= 2 || run.series.hr.length >= 2) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText('配速与心率趋势', 108, visualY + 48);

    const drawSeries = (vals: number[], color: string, invert: boolean) => {
      if (vals.length < 2) return;
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      const span = Math.max(1, maxV - minV);
      ctx.beginPath();
      vals.forEach((v, idx) => {
        const x = 112 + (idx / (vals.length - 1)) * 856;
        const r = (v - minV) / span;
        const y = invert
          ? visualY + 94 + r * 230
          : visualY + 94 + (1 - r) * 230;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    drawSeries(run.series.paceSecPerKm, '#0EA5E9', true);
    drawSeries(run.series.hr, '#F43F5E', false);
  } else {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 24px ${fontSans}`;
    ctx.fillText('分段负荷与恢复评估', 108, visualY + 64);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 42px ${fontSans}`;
    ctx.fillText(
      `训练负荷 TRIMP ${analysis.trimp}  ·  建议恢复 ${analysis.recoveryHours} 小时`,
      108,
      visualY + 195
    );
  }

  // 7. 5 区间心率彩条
  const zoneY = visualY + visualH + 34;
  if (run.series.hr.length > 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText('5 区间心率分布', 72, zoneY);

    const barY = zoneY + 18;
    const barW = 936;
    const barH = 26;
    ctx.save();
    drawRoundRect(ctx, 72, barY, barW, barH, 13);
    ctx.clip();
    let offset = 72;
    for (const z of analysis.hrZones) {
      const segW = (z.percent / 100) * barW;
      if (segW > 0) {
        ctx.fillStyle = z.color;
        ctx.fillRect(offset, barY, segW, barH);
        offset += segW;
      }
    }
    ctx.restore();
  }

  // 8. 科学总评卡片
  const quoteY = run.series.hr.length > 0 ? zoneY + 76 : zoneY;
  drawRoundRect(ctx, 72, quoteY, 936, 178, 28);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#93C5FD';
  ctx.font = `700 22px ${fontSans}`;
  ctx.fillText('科学复盘结论', 106, quoteY + 46);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = `600 28px ${fontSans}`;
  const headlineLines = wrapLines(ctx, analysis.headline, 868, 2);
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, 106, quoteY + 96 + idx * 42);
  });

  // 9. 底部水印
  ctx.fillStyle = '#64748B';
  ctx.font = `500 22px ${fontSans}`;
  ctx.fillText(
    'Generated locally on device by RunBuddy PWA · Zero cloud upload',
    72,
    1382
  );
}
