import { PrismaClient, ProcessStep } from '@prisma/client';

/** 默认工艺路线：光刻 → 刻蚀 → 薄膜 → CMP → 量测 */
export const DEFAULT_PROCESS_FLOW = [
  { code: 'LITH', name: '光刻', sequence: 1, description: '涂胶 / 曝光 / 显影', standardTimeMin: 45 },
  { code: 'ETCH', name: '刻蚀', sequence: 2, description: '干法刻蚀', standardTimeMin: 40 },
  { code: 'FILM', name: '薄膜', sequence: 3, description: 'CVD / PVD 薄膜沉积', standardTimeMin: 60 },
  { code: 'CMP', name: 'CMP', sequence: 4, description: '化学机械抛光', standardTimeMin: 30 },
  { code: 'METRO', name: '量测', sequence: 5, description: '膜厚 / 线宽 / 缺陷量测', standardTimeMin: 25 },
];

/** 幂等初始化工序主数据，返回按 sequence 排序的工序列表 */
export async function ensureProcessFlow(prisma: PrismaClient): Promise<ProcessStep[]> {
  for (const step of DEFAULT_PROCESS_FLOW) {
    await prisma.processStep.upsert({
      where: { code: step.code },
      update: {
        name: step.name,
        sequence: step.sequence,
        description: step.description,
        standardTimeMin: step.standardTimeMin,
      },
      create: step,
    });
  }
  return prisma.processStep.findMany({ orderBy: { sequence: 'asc' } });
}

export function nextStepOf(steps: ProcessStep[], currentCode: string | null): ProcessStep | null {
  if (!currentCode) return steps[0] ?? null;
  const idx = steps.findIndex((s) => s.code === currentCode);
  if (idx < 0) return null;
  return steps[idx + 1] ?? null;
}

export function stepOf(steps: ProcessStep[], code: string | null): ProcessStep | null {
  if (!code) return null;
  return steps.find((s) => s.code === code) ?? null;
}

/** 计算小时差（保留 2 位小数，最小 0） */
export function hoursBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round(((to.getTime() - from.getTime()) / 3600000) * 100) / 100);
}

export function wipStuckHours(): number {
  const value = Number(process.env.WIP_STUCK_HOURS || 24);
  return Number.isFinite(value) && value > 0 ? value : 24;
}
