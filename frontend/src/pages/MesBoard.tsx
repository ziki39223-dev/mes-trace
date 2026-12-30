import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Factory, Plus, AlertTriangle, RefreshCw, ClipboardList, PauseCircle, PlayCircle, XCircle } from 'lucide-react';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';
import { mesAPI } from '../api';
import type { MesLot, MesTrace, MesWip } from '../types';

interface MesBoardProps {
  onBack: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  ON_HOLD: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  COMPLETED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  SCRAPPED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: '管理员',
  ENGINEER: '工艺工程师',
  OPERATOR: '产线作业员',
};

const MesBoard: React.FC<MesBoardProps> = ({ onBack }) => {
  const { logout, user } = useAuth();
  const role = user?.role || 'OPERATOR';
  const canManage = role === 'ENGINEER' || role === 'ADMIN';
  const [wip, setWip] = useState<MesWip | null>(null);
  const [lots, setLots] = useState<MesLot[]>([]);
  const [trace, setTrace] = useState<MesTrace | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [newLot, setNewLot] = useState({
    lotNo: '',
    productCode: 'CIS-5MP',
    productName: '图像传感器 500 万像素',
    waferCount: 25,
    priority: 3,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [wipData, lotData] = await Promise.all([
        mesAPI.getWip(),
        mesAPI.listLots({ search: search.trim() || undefined, limit: 50 }),
      ]);
      setWip(wipData);
      setLots(lotData.lots);
    } catch (error) {
      toast.error('获取 MES 数据失败');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLot.lotNo.trim()) {
      toast.error('请输入 Lot 编号');
      return;
    }
    try {
      await mesAPI.createLot({
        lotNo: newLot.lotNo.trim(),
        productCode: newLot.productCode.trim(),
        productName: newLot.productName.trim(),
        waferCount: Number(newLot.waferCount) || 25,
        priority: Number(newLot.priority) || 3,
      });
      toast.success('批次创建成功，已投产至首道工序（光刻）');
      setNewLot({ ...newLot, lotNo: '' });
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || '创建批次失败');
    }
  };

  const handleReport = async (lot: MesLot) => {
    const operator = window.prompt('报工操作员：', '作业员-A');
    if (operator === null) return;
    const equipmentCode = window.prompt('设备编号：', 'EQ-01') || undefined;
    const goodQtyRaw = window.prompt(`投入片数 ${lot.waferCount}，良品片数：`, String(lot.waferCount));
    if (goodQtyRaw === null) return;
    const goodQty = Number(goodQtyRaw);
    if (!Number.isFinite(goodQty) || goodQty < 0 || goodQty > lot.waferCount) {
      toast.error('良品片数不合法');
      return;
    }
    const comment = window.prompt('备注（可留空）：', '') || undefined;
    try {
      await mesAPI.report(lot.id, {
        operator,
        equipmentCode,
        quantity: lot.waferCount,
        goodQty,
        comment,
        recipeParams: [{ name: 'recipeStep', value: lot.currentStage || 'STD' }],
      });
      toast.success(`批次 ${lot.lotNo} 报工成功`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || '报工失败');
    }
  };

  const handleHold = async (lot: MesLot) => {
    const reason = window.prompt('停线原因：', '量测异常，待工程确认');
    if (!reason) return;
    try {
      await mesAPI.holdLot(lot.id, { reason, operator: '工艺工程师' });
      toast.success(`批次 ${lot.lotNo} 已停线`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || '停线失败');
    }
  };

  const handleRelease = async (lot: MesLot) => {
    const comment = window.prompt('放行说明：', '复测 OK，放行') || '';
    try {
      await mesAPI.releaseLot(lot.id, { operator: '工艺工程师', comment });
      toast.success(`批次 ${lot.lotNo} 已放行`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || '放行失败');
    }
  };

  const handleScrap = async (lot: MesLot) => {
    const reason = window.prompt('报废原因：', '良率不达标');
    if (!reason) return;
    try {
      await mesAPI.scrapLot(lot.id, { reason, operator: '工艺工程师' });
      toast.success(`批次 ${lot.lotNo} 已报废`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || '报废失败');
    }
  };

  const handleTrace = async (lot: MesLot) => {
    try {
      const data = await mesAPI.getTrace(lot.id);
      setTrace(data);
    } catch (error) {
      toast.error('获取追溯报表失败');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Header onLogout={logout} onBack={onBack} />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* WIP 看板 */}
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <Factory className="h-5 w-5 text-indigo-600" /> WIP 看板（Lot 流转 / Cycle Time）
              <span className="text-xs font-normal px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                当前角色：{ROLE_LABELS[role] || role}
              </span>
            </h2>
            <button
              onClick={load}
              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-200"
            >
              <RefreshCw className="h-4 w-4" /> 刷新
            </button>
          </div>
          {wip && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                <Stat label="在制批次 (WIP)" value={wip.summary.totalWipLots} />
                <Stat label="在制片数" value={wip.summary.totalWipWafers} />
                <Stat label="停线批次" value={wip.summary.onHoldLots} />
                <Stat label={`卡滞批次 (${wip.stuckHours}h)`} value={wip.summary.stuckLots} />
                <Stat label="平均 Cycle Time (h)" value={wip.summary.avgCycleTimeHours} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {wip.byStage.map((stage) => (
                  <div key={stage.stepCode} className="bg-gray-50 rounded-lg p-3 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-sm text-gray-800 dark:text-gray-200">
                        {stage.stepName}
                      </span>
                      <span className="text-xs text-gray-500">{stage.stepCode}</span>
                    </div>
                    <div className="text-xs text-gray-500 mb-2">
                      {stage.lotCount} 批 / {stage.waferCount} 片 · 标准 {stage.standardTimeMin}min
                    </div>
                    <div className="space-y-2">
                      {stage.lots.map((l) => (
                        <div key={l.id} className="bg-white rounded p-2 text-xs dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-800 dark:text-gray-200">{l.lotNo}</span>
                            <span className={`px-1.5 py-0.5 rounded ${STATUS_COLORS[l.status] || ''}`}>{l.status}</span>
                          </div>
                          <div className="text-gray-500 mt-1">
                            {l.productCode} · {l.waferCount} 片 · 停留 {l.ageHours}h
                          </div>
                          {l.isStuck && (
                            <div className="flex items-center gap-1 text-red-500 mt-1">
                              <AlertTriangle className="h-3 w-3" /> 卡滞
                            </div>
                          )}
                        </div>
                      ))}
                      {stage.lots.length === 0 && <div className="text-xs text-gray-400">空闲</div>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* 新建批次 */}
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
            <Plus className="h-5 w-5 text-indigo-600" /> 新建 Lot 批次
          </h2>
          <form onSubmit={handleCreateLot} className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              className="input md:col-span-1"
              placeholder="Lot 编号，如 LOT-20261228-003"
              value={newLot.lotNo}
              onChange={(e) => setNewLot({ ...newLot, lotNo: e.target.value })}
            />
            <input
              className="input"
              placeholder="产品代码"
              value={newLot.productCode}
              onChange={(e) => setNewLot({ ...newLot, productCode: e.target.value })}
            />
            <input
              className="input md:col-span-2"
              placeholder="产品名称"
              value={newLot.productName}
              onChange={(e) => setNewLot({ ...newLot, productName: e.target.value })}
            />
            <input
              className="input"
              type="number"
              min={1}
              max={100}
              value={newLot.waferCount}
              onChange={(e) => setNewLot({ ...newLot, waferCount: Number(e.target.value) })}
            />
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium"
            >
              创建并投产
            </button>
          </form>
        </section>

        {/* 批次列表 */}
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
          <div className="flex items-center justify-between mb-3 gap-3">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-indigo-600" /> Lot 批次列表
            </h2>
            <input
              className="input w-60"
              placeholder="搜索 Lot / 产品…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                  <th className="py-2 pr-2">Lot 编号</th>
                  <th className="py-2 pr-2">产品</th>
                  <th className="py-2 pr-2">片数</th>
                  <th className="py-2 pr-2">当前工序</th>
                  <th className="py-2 pr-2">状态</th>
                  <th className="py-2 pr-2">操作</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id} className="border-b border-gray-100 dark:border-gray-700/60">
                    <td className="py-2 pr-2 font-medium text-gray-800 dark:text-gray-200">{lot.lotNo}</td>
                    <td className="py-2 pr-2 text-gray-600 dark:text-gray-400">
                      {lot.productCode}
                      <div className="text-xs text-gray-400">{lot.productName}</div>
                    </td>
                    <td className="py-2 pr-2 text-gray-600 dark:text-gray-400">{lot.waferCount}</td>
                    <td className="py-2 pr-2 text-gray-600 dark:text-gray-400">{lot.currentStage || '-'}</td>
                    <td className="py-2 pr-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[lot.status] || ''}`}>
                        {lot.status}
                      </span>
                      {lot.holdReason && (
                        <div className="text-xs text-yellow-600 mt-0.5">停线：{lot.holdReason}</div>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-1 flex-wrap">
                        {lot.status === 'ACTIVE' && (
                          <>
                            <ActionBtn onClick={() => handleReport(lot)}>报工</ActionBtn>
                            {canManage && (
                              <>
                                <ActionBtn onClick={() => handleHold(lot)} icon={<PauseCircle className="h-3.5 w-3.5" />}>停线</ActionBtn>
                                <ActionBtn onClick={() => handleScrap(lot)} icon={<XCircle className="h-3.5 w-3.5" />}>报废</ActionBtn>
                              </>
                            )}
                          </>
                        )}
                        {lot.status === 'ON_HOLD' && canManage && (
                          <>
                            <ActionBtn onClick={() => handleRelease(lot)} icon={<PlayCircle className="h-3.5 w-3.5" />}>放行</ActionBtn>
                            <ActionBtn onClick={() => handleScrap(lot)} icon={<XCircle className="h-3.5 w-3.5" />}>报废</ActionBtn>
                          </>
                        )}
                        <ActionBtn onClick={() => handleTrace(lot)}>追溯</ActionBtn>
                        {!canManage && (lot.status === 'ACTIVE' || lot.status === 'ON_HOLD') && (
                          <span className="text-xs text-gray-400">停线/放行/报废需工程师角色</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && lots.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-gray-400">暂无批次，先创建一条吧</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 全链路追溯 */}
        {trace && (
          <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                全链路追溯报表 · {trace.summary.lotNo}
              </h2>
              <button
                onClick={() => setTrace(null)}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                关闭
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 text-sm">
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded p-3">
                <div className="text-gray-500 text-xs">产品</div>
                <div className="text-gray-800 dark:text-gray-200">{trace.summary.productCode} · {trace.summary.productName}</div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded p-3">
                <div className="text-gray-500 text-xs">状态 / 当前工序</div>
                <div className="text-gray-800 dark:text-gray-200">{trace.summary.status} · {trace.summary.currentStepName || '-'}</div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded p-3">
                <div className="text-gray-500 text-xs">停线次数 / Recipe 参数</div>
                <div className="text-gray-800 dark:text-gray-200">{trace.summary.holdCount} 次 / {trace.summary.recipeParamCount} 条</div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded p-3">
                <div className="text-gray-500 text-xs">良率 / Cycle Time</div>
                <div className="text-gray-800 dark:text-gray-200">
                  {trace.summary.yieldPercent !== null && trace.summary.yieldPercent !== undefined
                    ? `${trace.summary.yieldPercent}%`
                    : '-'}{' '}
                  · {trace.summary.cycleTimeHours} 小时
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-4">
              {trace.steps.map((step) => (
                <div
                  key={step.code}
                  className={`rounded-lg p-3 border text-sm ${
                    step.status === 'DONE'
                      ? 'border-green-300 bg-green-50 dark:bg-green-900/20 dark:border-green-800'
                      : step.status === 'CURRENT'
                        ? 'border-indigo-300 bg-indigo-50 dark:bg-indigo-900/20 dark:border-indigo-800'
                        : 'border-gray-200 bg-gray-50 dark:bg-gray-900/40 dark:border-gray-700'
                  }`}
                >
                  <div className="font-semibold text-gray-800 dark:text-gray-200">
                    {step.sequence}. {step.name}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">{step.status}</div>
                  {step.latestReport && (
                    <div className="text-xs text-gray-500 mt-1">
                      {step.latestReport.operator || '-'} · {step.latestReport.goodQty}/{step.latestReport.quantity} 片
                    </div>
                  )}
                  {step.recipeParams.length > 0 && (
                    <div className="text-xs text-gray-500 mt-1">
                      {step.recipeParams.map((p) => `${p.paramName}=${p.paramValue}`).join('; ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-1.5 pr-2">时间</th>
                    <th className="py-1.5 pr-2">工序</th>
                    <th className="py-1.5 pr-2">动作</th>
                    <th className="py-1.5 pr-2">操作员</th>
                    <th className="py-1.5 pr-2">设备</th>
                    <th className="py-1.5 pr-2">良品/投入</th>
                    <th className="py-1.5 pr-2">备注</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.records.map((r) => (
                    <tr key={r.id} className="border-b border-gray-100 dark:border-gray-700/60">
                      <td className="py-1.5 pr-2 text-gray-500">{new Date(r.createdAt).toLocaleString()}</td>
                      <td className="py-1.5 pr-2">{r.stepCode} {r.stepName}</td>
                      <td className="py-1.5 pr-2 font-medium">{r.action}</td>
                      <td className="py-1.5 pr-2">{r.operator || '-'}</td>
                      <td className="py-1.5 pr-2">{r.equipmentCode || '-'}</td>
                      <td className="py-1.5 pr-2">{r.goodQty}/{r.quantity}</td>
                      <td className="py-1.5 pr-2 text-gray-500">{r.comment || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: number | string }> = ({ label, value }) => (
  <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
    <div className="text-xs text-gray-500">{label}</div>
    <div className="text-xl font-bold text-gray-800 dark:text-white">{value}</div>
  </div>
);

const ActionBtn: React.FC<{ onClick: () => void; children: React.ReactNode; icon?: React.ReactNode }> = ({
  onClick,
  children,
  icon,
}) => (
  <button
    onClick={onClick}
    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-200"
  >
    {icon}
    {children}
  </button>
);

export default MesBoard;
