import express from 'express';
import { Prisma, LotStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';
import {
  createLotSchema,
  reportSchema,
  holdSchema,
  releaseSchema,
  scrapSchema,
} from '../schemas/mes';
import {
  ensureProcessFlow,
  nextStepOf,
  stepOf,
  hoursBetween,
  wipStuckHours,
} from '../services/mesService';

const router = express.Router();
router.use(authenticateToken);

const LOT_STATUSES: LotStatus[] = ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'SCRAPPED'];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

async function loadOwnedLot(req: express.Request, res: express.Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid lot id' });
    return null;
  }
  const lot = await prisma.lot.findUnique({ where: { id } });
  if (!lot) {
    res.status(404).json({ error: '批次不存在' });
    return null;
  }
  if (lot.userId !== req.user!.userId) {
    res.status(403).json({ error: 'Access denied' });
    return null;
  }
  return lot;
}

// ── 工序 Flow ─────────────────────────────────────────────
router.get('/steps', async (_req, res) => {
  try {
    const steps = await ensureProcessFlow(prisma);
    res.json(steps);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch process steps' });
  }
});

// ── Lot 主数据 ────────────────────────────────────────────
router.get('/lots', async (req, res) => {
  try {
    const { status, stage, search, page = '1', limit = '20' } = req.query as Record<
      string,
      string | undefined
    >;
    if (status && !LOT_STATUSES.includes(status as LotStatus)) {
      return res.status(400).json({ error: `非法状态：${status}` });
    }
    const where: Prisma.LotWhereInput = { userId: req.user!.userId };
    if (status) where.status = status as LotStatus;
    if (stage) where.currentStage = stage;
    if (search) {
      where.OR = [
        { lotNo: { contains: search } },
        { productCode: { contains: search } },
        { productName: { contains: search } },
      ];
    }
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const [lots, total] = await Promise.all([
      prisma.lot.findMany({
        where,
        include: { _count: { select: { records: true, recipeParams: true } } },
        orderBy: [{ createdAt: 'desc' }],
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
      prisma.lot.count({ where }),
    ]);
    res.json({ lots, total, page: pageNum, limit: limitNum });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch lots' });
  }
});

router.post('/lots', async (req, res) => {
  try {
    const validation = createLotSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.issues[0].message });
    }
    const steps = await ensureProcessFlow(prisma);
    if (steps.length === 0) {
      return res.status(500).json({ error: '工序主数据为空' });
    }
    const {
      lotNo,
      productCode,
      productName,
      waferCount = 25,
      priority = 3,
      operator = 'MES',
    } = validation.data;
    const existing = await prisma.lot.findUnique({ where: { lotNo } });
    if (existing) {
      return res.status(409).json({ error: `Lot 编号 ${lotNo} 已存在` });
    }
    const firstStep = steps[0];
    const lot = await prisma.lot.create({
      data: {
        lotNo,
        productCode,
        productName,
        waferCount,
        priority,
        currentStage: firstStep.code,
        status: 'ACTIVE',
        userId: req.user!.userId,
        records: {
          create: {
            stepCode: firstStep.code,
            stepName: firstStep.name,
            action: 'CREATE',
            operator,
            quantity: waferCount,
            goodQty: 0,
            comment: `批次创建，投产至首道工序 ${firstStep.name}`,
          },
        },
      },
      include: { records: true, recipeParams: true },
    });
    res.status(201).json(lot);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(409).json({ error: 'Lot 编号已存在' });
    }
    console.error(error);
    res.status(500).json({ error: 'Failed to create lot' });
  }
});

router.get('/lots/:id', async (req, res) => {
  try {
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    const steps = await ensureProcessFlow(prisma);
    const detail = await prisma.lot.findUnique({
      where: { id: lot.id },
      include: {
        records: { orderBy: { createdAt: 'asc' } },
        recipeParams: { orderBy: { createdAt: 'asc' } },
      },
    });
    const currentStep = stepOf(steps, lot.currentStage);
    res.json({ ...detail, currentStep });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch lot' });
  }
});

// ── 报工与工序流转 ────────────────────────────────────────
router.post('/lots/:id/report', async (req, res) => {
  try {
    const validation = reportSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.issues[0].message });
    }
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;

    if (lot.status === 'ON_HOLD') {
      return res.status(409).json({
        error: `批次 ${lot.lotNo} 已停线（${lot.holdReason || 'ON_HOLD'}），需先放行才能报工`,
      });
    }
    if (lot.status === 'COMPLETED') {
      return res.status(409).json({ error: `批次 ${lot.lotNo} 已完工，不可报工` });
    }
    if (lot.status === 'SCRAPPED') {
      return res.status(409).json({ error: `批次 ${lot.lotNo} 已报废，不可报工` });
    }

    const steps = await ensureProcessFlow(prisma);
    const currentStep = stepOf(steps, lot.currentStage);
    if (!currentStep) {
      return res.status(409).json({ error: '批次当前工序无效' });
    }
    const { stepCode, operator = '作业员', equipmentCode, quantity, goodQty, comment, recipeParams } =
      validation.data;
    if (stepCode && stepCode !== currentStep.code) {
      return res.status(409).json({
        error: `报工工序不匹配：当前工序 ${currentStep.code}(${currentStep.name})，请求工序 ${stepCode}（禁止跳站）`,
      });
    }
    const qty = quantity ?? lot.waferCount;
    const good = goodQty ?? qty;
    if (qty < 0 || qty > lot.waferCount || good < 0 || good > qty) {
      return res.status(400).json({
        error: `报工数量不合法：quantity=${qty}, goodQty=${good}, waferCount=${lot.waferCount}`,
      });
    }

    const nextStep = nextStepOf(steps, currentStep.code);
    const recipeId = validation.data.recipeId || `RCP-${currentStep.code}-STD`;

    const { record } = await prisma.$transaction(async (tx) => {
      const createdRecord = await tx.lotRecord.create({
        data: {
          lotId: lot.id,
          stepCode: currentStep.code,
          stepName: currentStep.name,
          action: 'REPORT',
          operator,
          equipmentCode,
          quantity: qty,
          goodQty: good,
          comment,
        },
      });
      if (recipeParams && recipeParams.length > 0) {
        await tx.recipeParam.createMany({
          data: recipeParams.map((p) => ({
            lotId: lot.id,
            stepCode: currentStep.code,
            recipeId,
            paramName: p.name,
            paramValue: p.value,
          })),
        });
      }
      await tx.lot.update({
        where: { id: lot.id },
        data: nextStep
          ? { currentStage: nextStep.code, status: 'ACTIVE' }
          : { status: 'COMPLETED' },
      });
      return { record: createdRecord };
    });

    const updated = await prisma.lot.findUnique({
      where: { id: lot.id },
      include: {
        records: { orderBy: { createdAt: 'asc' } },
        recipeParams: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ lot: updated, record, nextStep });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to report lot' });
  }
});

// ── 异常停线 / 放行 / 报废 ──────────────────────────────────
router.post('/lots/:id/hold', async (req, res) => {
  try {
    const validation = holdSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.issues[0].message });
    }
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    if (lot.status === 'ON_HOLD') {
      return res.status(409).json({ error: `批次 ${lot.lotNo} 已处于停线状态` });
    }
    if (lot.status !== 'ACTIVE') {
      return res.status(409).json({ error: `批次状态为 ${lot.status}，不可停线` });
    }
    const steps = await ensureProcessFlow(prisma);
    const currentStep = stepOf(steps, lot.currentStage);
    const { reason, operator = '工艺工程师' } = validation.data;

    const [, updated] = await prisma.$transaction([
      prisma.lotRecord.create({
        data: {
          lotId: lot.id,
          stepCode: currentStep?.code || lot.currentStage || '-',
          stepName: currentStep?.name || '未知工序',
          action: 'HOLD',
          operator,
          quantity: 0,
          goodQty: 0,
          comment: reason,
        },
      }),
      prisma.lot.update({
        where: { id: lot.id },
        data: { status: 'ON_HOLD', holdReason: reason },
      }),
    ]);
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to hold lot' });
  }
});

router.post('/lots/:id/release', async (req, res) => {
  try {
    const validation = releaseSchema.safeParse(req.body ?? {});
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.issues[0].message });
    }
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    if (lot.status !== 'ON_HOLD') {
      return res.status(409).json({ error: `批次状态为 ${lot.status}，无需放行` });
    }
    const { operator = '工艺工程师', comment } = validation.data;
    const steps = await ensureProcessFlow(prisma);
    const currentStep = stepOf(steps, lot.currentStage);

    const [, updated] = await prisma.$transaction([
      prisma.lotRecord.create({
        data: {
          lotId: lot.id,
          stepCode: currentStep?.code || lot.currentStage || '-',
          stepName: currentStep?.name || '未知工序',
          action: 'RELEASE',
          operator,
          quantity: 0,
          goodQty: 0,
          comment: comment || `解除停线：${lot.holdReason || ''}`,
        },
      }),
      prisma.lot.update({
        where: { id: lot.id },
        data: { status: 'ACTIVE', holdReason: null, releasedBy: operator },
      }),
    ]);
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to release lot' });
  }
});

router.post('/lots/:id/scrap', async (req, res) => {
  try {
    const validation = scrapSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.issues[0].message });
    }
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    if (lot.status === 'COMPLETED' || lot.status === 'SCRAPPED') {
      return res.status(409).json({ error: `批次状态为 ${lot.status}，不可报废` });
    }
    const steps = await ensureProcessFlow(prisma);
    const currentStep = stepOf(steps, lot.currentStage);
    const { reason, operator = '工艺工程师' } = validation.data;

    const [, updated] = await prisma.$transaction([
      prisma.lotRecord.create({
        data: {
          lotId: lot.id,
          stepCode: currentStep?.code || lot.currentStage || '-',
          stepName: currentStep?.name || '未知工序',
          action: 'SCRAP',
          operator,
          quantity: lot.waferCount,
          goodQty: 0,
          comment: reason,
        },
      }),
      prisma.lot.update({ where: { id: lot.id }, data: { status: 'SCRAPPED' } }),
    ]);
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to scrap lot' });
  }
});

// ── 按批次全链路追溯报表 ──────────────────────────────────
router.get('/lots/:id/trace', async (req, res) => {
  try {
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    const steps = await ensureProcessFlow(prisma);
    const detail = await prisma.lot.findUnique({
      where: { id: lot.id },
      include: {
        records: { orderBy: { createdAt: 'asc' } },
        recipeParams: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!detail) {
      return res.status(404).json({ error: '批次不存在' });
    }
    const { records, recipeParams, ...lotInfo } = detail;
    const now = new Date();
    const holdCount = records.filter((r) => r.action === 'HOLD').length;

    const stepViews = steps.map((step) => {
      const stepReports = records.filter((r) => r.stepCode === step.code && r.action === 'REPORT');
      const latest = stepReports.length > 0 ? stepReports[stepReports.length - 1] : null;
      let status: 'DONE' | 'CURRENT' | 'PENDING' = 'PENDING';
      if (stepReports.length > 0) status = 'DONE';
      else if (lot.status !== 'COMPLETED' && lot.currentStage === step.code) status = 'CURRENT';
      return {
        code: step.code,
        name: step.name,
        sequence: step.sequence,
        description: step.description,
        standardTimeMin: step.standardTimeMin,
        status,
        reportCount: stepReports.length,
        latestReport: latest
          ? {
              operator: latest.operator,
              equipmentCode: latest.equipmentCode,
              quantity: latest.quantity,
              goodQty: latest.goodQty,
              comment: latest.comment,
              reportedAt: latest.createdAt,
            }
          : null,
        recipeParams: recipeParams.filter((p) => p.stepCode === step.code),
      };
    });

    const currentStep = stepOf(steps, lot.currentStage);
    const completedAt = lot.status === 'COMPLETED' ? lot.updatedAt : null;
    const summary = {
      lotNo: lot.lotNo,
      productCode: lot.productCode,
      productName: lot.productName,
      waferCount: lot.waferCount,
      status: lot.status,
      currentStage: lot.currentStage,
      currentStepName: currentStep?.name || null,
      createdBy: lot.userId,
      holdCount,
      holdReason: lot.holdReason,
      releasedBy: lot.releasedBy,
      recordCount: records.length,
      recipeParamCount: recipeParams.length,
      cycleTimeHours: hoursBetween(lot.createdAt, completedAt || now),
      createdAt: lot.createdAt,
      updatedAt: lot.updatedAt,
      completedAt,
    };

    res.json({
      lot: lotInfo,
      summary,
      steps: stepViews,
      records,
      recipeParams,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to build trace report' });
  }
});

router.get('/lots/:id/recipe-params', async (req, res) => {
  try {
    const lot = await loadOwnedLot(req, res);
    if (!lot) return;
    const recipeParams = await prisma.recipeParam.findMany({
      where: { lotId: lot.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ lotId: lot.id, lotNo: lot.lotNo, recipeParams });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch recipe params' });
  }
});

// ── WIP 看板 / Cycle Time / 卡滞分析 ───────────────────────
router.get('/wip', async (req, res) => {
  try {
    const userId = req.user!.userId;
    const steps = await ensureProcessFlow(prisma);
    const lots = await prisma.lot.findMany({
      where: { userId, status: { in: ['ACTIVE', 'ON_HOLD'] } },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });
    const now = new Date();
    const stuckHours = wipStuckHours();

    const byStage = steps.map((step) => {
      const stageLots = lots.filter((l) => l.currentStage === step.code);
      return {
        stepCode: step.code,
        stepName: step.name,
        sequence: step.sequence,
        standardTimeMin: step.standardTimeMin,
        lotCount: stageLots.length,
        waferCount: stageLots.reduce((sum, l) => sum + l.waferCount, 0),
        lots: stageLots.map((l) => {
          const ageHours = hoursBetween(l.updatedAt, now);
          return {
            id: l.id,
            lotNo: l.lotNo,
            productCode: l.productCode,
            productName: l.productName,
            priority: l.priority,
            status: l.status,
            waferCount: l.waferCount,
            ageHours,
            isStuck: ageHours > stuckHours,
            holdReason: l.holdReason,
          };
        }),
      };
    });

    const completed = await prisma.lot.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { createdAt: true, updatedAt: true },
    });
    const avgCycleTimeHours =
      completed.length > 0
        ? round2(
            completed.reduce((sum, l) => sum + hoursBetween(l.createdAt, l.updatedAt), 0) /
              completed.length
          )
        : 0;

    res.json({
      generatedAt: now.toISOString(),
      stuckHours,
      summary: {
        totalWipLots: lots.length,
        totalWipWafers: lots.reduce((sum, l) => sum + l.waferCount, 0),
        onHoldLots: lots.filter((l) => l.status === 'ON_HOLD').length,
        stuckLots: byStage.reduce(
          (sum, stage) => sum + stage.lots.filter((l) => l.isStuck).length,
          0
        ),
        completedLots: completed.length,
        avgCycleTimeHours,
      },
      byStage,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to build WIP board' });
  }
});

export default router;
