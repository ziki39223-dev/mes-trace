import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';

// 使用独立临时 SQLite 库，避免污染本地 devinsight.db
const testDbPath = path.join(os.tmpdir(), `devinsight-mes-test-${Date.now()}.db`);
const testDatabaseUrl = `file:${testDbPath.replace(/\\/g, '/')}`;
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = 'mes-test-secret';
process.env.WIP_STUCK_HOURS = '24';

let app: any;
let prisma: any;
let token = '';
let userId = 0;

function withAuth(req: request.Test) {
  return req.set('Authorization', `Bearer ${token}`);
}

async function createLot(lotNo: string, extra: Record<string, any> = {}) {
  const res = await withAuth(request(app).post('/api/mes/lots')).send({
    lotNo,
    productCode: 'CIS-5MP',
    productName: '图像传感器 5MP',
    waferCount: 25,
    ...extra,
  });
  return res;
}

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: 'pipe',
  });

  const appModule = await import('../app');
  app = appModule.default;
  const prismaModule = await import('../lib/prisma');
  prisma = prismaModule.prisma;

  const reg = await request(app).post('/api/auth/register').send({
    email: 'mes-tester@example.com',
    password: 'password123',
    name: 'MES Tester',
  });
  expect(reg.status).toBe(201);
  token = reg.body.token;
  userId = reg.body.user.id;
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }
  for (const suffix of ['', '-journal']) {
    try {
      fs.unlinkSync(`${testDbPath}${suffix}`);
    } catch {
      // ignore
    }
  }
});

describe('MES process flow & auth', () => {
  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/mes/steps');
    expect(res.status).toBe(401);
  });

  it('initializes default process flow (光刻→刻蚀→薄膜→CMP→量测)', async () => {
    const res = await withAuth(request(app).get('/api/mes/steps'));
    expect(res.status).toBe(200);
    expect(res.body.map((s: any) => s.code)).toEqual(['LITH', 'ETCH', 'FILM', 'CMP', 'METRO']);
    expect(res.body.map((s: any) => s.name)).toEqual(['光刻', '刻蚀', '薄膜', 'CMP', '量测']);
  });
});

describe('Lot master data', () => {
  it('creates a lot at first step and rejects duplicate lotNo', async () => {
    const res = await createLot('LOT-T1');
    expect(res.status).toBe(201);
    expect(res.body.currentStage).toBe('LITH');
    expect(res.body.status).toBe('ACTIVE');
    expect(res.body.records[0].action).toBe('CREATE');

    const dup = await createLot('LOT-T1');
    expect(dup.status).toBe(409);
  });

  it('validates lot payload', async () => {
    const res = await withAuth(request(app).post('/api/mes/lots')).send({ lotNo: '' });
    expect(res.status).toBe(400);
  });

  it('lists lots with pagination and search', async () => {
    const res = await withAuth(request(app).get('/api/mes/lots?search=LOT-T1'));
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    expect(res.body.lots.some((l: any) => l.lotNo === 'LOT-T1')).toBe(true);
  });
});

describe('Report & full traceability', () => {
  it('walks a lot through all steps with recipe params snapshots', async () => {
    const created = await createLot('LOT-T2');
    const id = created.body.id;

    // 报工首道工序（光刻）+ Recipe 参数快照
    let res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({
      operator: '作业员-A',
      equipmentCode: 'LITH-01',
      quantity: 25,
      goodQty: 25,
      recipeId: 'RCP-LITH-STD',
      recipeParams: [
        { name: 'exposureEnergy', value: '28mJ/cm2' },
        { name: 'focusOffset', value: 0.05 },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.nextStep.code).toBe('ETCH');
    expect(res.body.lot.currentStage).toBe('ETCH');

    // 禁止跳站：当前 ETCH，却报工 FILM
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({
      stepCode: 'FILM',
      quantity: 25,
    });
    expect(res.status).toBe(409);

    // 逐站报工到完工
    for (const step of ['ETCH', 'FILM', 'CMP', 'METRO']) {
      res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({
        stepCode: step,
        operator: '作业员-B',
        equipmentCode: `${step}-EQ-01`,
        quantity: 25,
        goodQty: 24,
        recipeParams: [{ name: 'recipeStep', value: step }],
      });
      expect(res.status).toBe(200);
    }
    expect(res.body.lot.status).toBe('COMPLETED');

    // 完工后不可再报工
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({ quantity: 25 });
    expect(res.status).toBe(409);

    // 全链路追溯
    res = await withAuth(request(app).get(`/api/mes/lots/${id}/trace`));
    expect(res.status).toBe(200);
    const trace = res.body;
    expect(trace.summary.status).toBe('COMPLETED');
    expect(trace.steps.map((s: any) => s.status)).toEqual(['DONE', 'DONE', 'DONE', 'DONE', 'DONE']);
    expect(trace.steps[0].recipeParams.length).toBe(2);
    expect(trace.summary.recipeParamCount).toBe(6);
    expect(trace.summary.holdCount).toBe(0);
    expect(trace.summary.cycleTimeHours).toBeGreaterThanOrEqual(0);
    expect(trace.records.some((r: any) => r.action === 'CREATE')).toBe(true);
    expect(trace.records.filter((r: any) => r.action === 'REPORT').length).toBe(5);

    // Recipe 参数独立查询
    res = await withAuth(request(app).get(`/api/mes/lots/${id}/recipe-params`));
    expect(res.status).toBe(200);
    expect(res.body.recipeParams.length).toBe(6);
  });

  it('validates report quantity', async () => {
    const created = await createLot('LOT-T3');
    const res = await withAuth(request(app).post(`/api/mes/lots/${created.body.id}/report`)).send({
      quantity: 30,
      goodQty: 30,
    });
    expect(res.status).toBe(400);
  });
});

describe('Hold / Release / Scrap', () => {
  it('blocks reporting while on hold, resumes after release, then scraps', async () => {
    const created = await createLot('LOT-T4');
    const id = created.body.id;

    let res = await withAuth(request(app).post(`/api/mes/lots/${id}/hold`)).send({
      reason: 'CD 量测超上限',
      operator: '工艺工程师-C',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ON_HOLD');
    expect(res.body.holdReason).toBe('CD 量测超上限');

    // 停线期间禁止报工
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({ quantity: 25 });
    expect(res.status).toBe(409);

    // 放行
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/release`)).send({
      operator: '工艺工程师-C',
      comment: '复测 OK，放行',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ACTIVE');
    expect(res.body.releasedBy).toBe('工艺工程师-C');

    // 放行后可报工
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({ quantity: 25 });
    expect(res.status).toBe(200);

    // 报废
    res = await withAuth(request(app).post(`/api/mes/lots/${id}/scrap`)).send({
      reason: '整批良率不达标',
      operator: '工艺工程师-C',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('SCRAPPED');

    res = await withAuth(request(app).post(`/api/mes/lots/${id}/report`)).send({ quantity: 25 });
    expect(res.status).toBe(409);

    // 追溯中应包含 HOLD / RELEASE / SCRAP 记录
    res = await withAuth(request(app).get(`/api/mes/lots/${id}/trace`));
    expect(res.status).toBe(200);
    const actions = res.body.records.map((r: any) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['HOLD', 'RELEASE', 'SCRAP']));
    expect(res.body.summary.holdCount).toBe(1);
  });
});

describe('WIP board & cycle time', () => {
  it('aggregates WIP by stage and flags stuck lots', async () => {
    const created = await createLot('LOT-T5');
    const id = created.body.id;
    // 模拟卡滞：更新时间回拨 48 小时
    const old = new Date(Date.now() - 48 * 3600 * 1000);
    await prisma.lot.update({ where: { id }, data: { updatedAt: old } });

    const res = await withAuth(request(app).get('/api/mes/wip'));
    expect(res.status).toBe(200);
    const wip = res.body;
    expect(wip.byStage.map((s: any) => s.stepCode)).toEqual(['LITH', 'ETCH', 'FILM', 'CMP', 'METRO']);
    const lithStage = wip.byStage.find((s: any) => s.stepCode === 'LITH');
    expect(lithStage.lotCount).toBeGreaterThanOrEqual(1);
    const stuckLot = lithStage.lots.find((l: any) => l.lotNo === 'LOT-T5');
    expect(stuckLot.isStuck).toBe(true);
    expect(wip.summary.stuckLots).toBeGreaterThanOrEqual(1);
    expect(wip.summary.totalWipLots).toBeGreaterThanOrEqual(1);
    expect(typeof wip.summary.avgCycleTimeHours).toBe('number');
  });
});

describe('Ownership isolation', () => {
  it('forbids accessing another user\'s lot', async () => {
    const created = await createLot('LOT-T6');
    const id = created.body.id;

    const reg2 = await request(app).post('/api/auth/register').send({
      email: 'other-tester@example.com',
      password: 'password123',
      name: 'Other Tester',
    });
    expect(reg2.status).toBe(201);
    const otherToken = reg2.body.token;

    const res = await request(app)
      .get(`/api/mes/lots/${id}/trace`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(res.status).toBe(403);

    const list = await request(app)
      .get('/api/mes/lots')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(0);
  });
});
