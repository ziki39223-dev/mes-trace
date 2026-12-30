export interface User {
  id: number;
  email: string;
  name: string;
  role?: 'ADMIN' | 'ENGINEER' | 'OPERATOR' | string;
  createdAt: string;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
  createdAt: string;
}

export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userId: number;
  tags: Tag[];
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name: string;
}

export interface CreateTaskData {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  tagIds?: number[];
}

export interface UpdateTaskData extends Partial<CreateTaskData> {
  completedAt?: string | null;
}

// ── 轻量 MES：批次 / 工序 / 报工 / Recipe 参数 / 追溯 / WIP（mes-trace 分支新增） ──

export interface MesProcessStep {
  id: number;
  code: string;
  name: string;
  sequence: number;
  description?: string | null;
  standardTimeMin: number;
}

export interface MesLot {
  id: number;
  lotNo: string;
  productCode: string;
  productName: string;
  waferCount: number;
  currentStage: string | null;
  status: 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'SCRAPPED';
  priority: number;
  holdReason: string | null;
  releasedBy: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { records: number; recipeParams: number };
}

export interface MesLotRecord {
  id: number;
  lotId: number;
  stepCode: string;
  stepName: string;
  action: string;
  operator: string | null;
  equipmentCode: string | null;
  quantity: number;
  goodQty: number;
  comment: string | null;
  createdAt: string;
}

export interface MesRecipeParam {
  id: number;
  lotId: number;
  stepCode: string;
  recipeId: string;
  paramName: string;
  paramValue: string;
  createdAt: string;
}

export interface MesTraceStep {
  code: string;
  name: string;
  sequence: number;
  description?: string | null;
  standardTimeMin: number;
  status: 'DONE' | 'CURRENT' | 'PENDING';
  reportCount: number;
  latestReport: {
    operator: string | null;
    equipmentCode: string | null;
    quantity: number;
    goodQty: number;
    comment: string | null;
    reportedAt: string;
  } | null;
  recipeParams: MesRecipeParam[];
}

export interface MesTrace {
  lot: MesLot;
  summary: {
    lotNo: string;
    productCode: string;
    productName: string;
    waferCount: number;
    status: string;
    currentStage: string | null;
    currentStepName: string | null;
    holdCount: number;
    holdReason: string | null;
    releasedBy: string | null;
    recordCount: number;
    recipeParamCount: number;
    reportedQty: number;
    reportedGoodQty: number;
    scrapQty: number;
    yieldPercent: number | null;
    cycleTimeHours: number;
    createdAt: string;
    updatedAt: string;
    completedAt: string | null;
  };
  steps: MesTraceStep[];
  records: MesLotRecord[];
  recipeParams: MesRecipeParam[];
  generatedAt: string;
}

export interface MesWipStage {
  stepCode: string;
  stepName: string;
  sequence: number;
  standardTimeMin: number;
  lotCount: number;
  waferCount: number;
  lots: {
    id: number;
    lotNo: string;
    productCode: string;
    productName: string;
    priority: number;
    status: string;
    waferCount: number;
    ageHours: number;
    isStuck: boolean;
    holdReason: string | null;
  }[];
}

export interface MesWip {
  generatedAt: string;
  stuckHours: number;
  summary: {
    totalWipLots: number;
    totalWipWafers: number;
    onHoldLots: number;
    stuckLots: number;
    completedLots: number;
    avgCycleTimeHours: number;
  };
  byStage: MesWipStage[];
}
