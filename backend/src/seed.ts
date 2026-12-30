import { prisma } from './lib/prisma';
import bcrypt from 'bcryptjs';
import { ensureProcessFlow } from './services/mesService';

const seedData = async () => {
  const hashedPassword = await bcrypt.hash('password123', 10);
  const existingUser = await prisma.user.findUnique({ where: { email: 'test@example.com' } });
  
  if (!existingUser) {
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        password: hashedPassword,
        name: 'Test User',
        role: 'ADMIN',
      },
    });

    const tags = await prisma.tag.createMany({
      data: [
        { name: '工作', color: '#ef4444', userId: user.id },
        { name: '个人', color: '#3b82f6', userId: user.id },
        { name: '学习', color: '#22c55e', userId: user.id },
        { name: '紧急', color: '#f97316', userId: user.id },
      ],
    });

    const workTag = await prisma.tag.findFirst({ where: { name: '工作', userId: user.id } });
    const personalTag = await prisma.tag.findFirst({ where: { name: '个人', userId: user.id } });
    const studyTag = await prisma.tag.findFirst({ where: { name: '学习', userId: user.id } });
    const urgentTag = await prisma.tag.findFirst({ where: { name: '紧急', userId: user.id } });

    await prisma.task.createMany({
      data: [
        { title: '完成项目报告', description: '撰写Q3季度项目总结报告', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '代码审查', description: '审查团队成员提交的PR代码', status: 'IN_PROGRESS', priority: 'MEDIUM', dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '学习TypeScript高级特性', description: '学习泛型、装饰器等高级特性', status: 'PENDING', priority: 'LOW', dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '购买生活用品', description: '购买牛奶、面包等日常用品', status: 'COMPLETED', priority: 'LOW', userId: user.id },
        { title: '准备周会演示', description: '准备下周一的项目进度演示', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '修复登录页面Bug', description: '修复用户反馈的登录页面样式问题', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: new Date(Date.now() + 0.5 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '阅读技术博客', description: '阅读最新的前端技术文章', status: 'PENDING', priority: 'LOW', userId: user.id },
        { title: '整理文档', description: '整理项目API文档', status: 'COMPLETED', priority: 'MEDIUM', userId: user.id },
        { title: '团队聚餐', description: '组织周五团队聚餐活动', status: 'PENDING', priority: 'MEDIUM', dueDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '编写单元测试', description: '为核心功能编写单元测试用例', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
      ],
    });

    const tasks = await prisma.task.findMany({ where: { userId: user.id } });
    const task1 = tasks.find(t => t.title === '完成项目报告');
    const task2 = tasks.find(t => t.title === '代码审查');
    const task3 = tasks.find(t => t.title === '学习TypeScript高级特性');
    const task6 = tasks.find(t => t.title === '修复登录页面Bug');

    if (task1 && workTag) {
      await prisma.task.update({
        where: { id: task1.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task1 && urgentTag) {
      await prisma.task.update({
        where: { id: task1.id },
        data: { tags: { connect: { id: urgentTag.id } } },
      });
    }
    if (task2 && workTag) {
      await prisma.task.update({
        where: { id: task2.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task3 && studyTag) {
      await prisma.task.update({
        where: { id: task3.id },
        data: { tags: { connect: { id: studyTag.id } } },
      });
    }
    if (task6 && workTag) {
      await prisma.task.update({
        where: { id: task6.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task6 && urgentTag) {
      await prisma.task.update({
        where: { id: task6.id },
        data: { tags: { connect: { id: urgentTag.id } } },
      });
    }

    console.log('测试数据已成功添加！');
    console.log('用户: test@example.com / password123（ADMIN）');
  } else {
    await prisma.user.update({ where: { id: existingUser.id }, data: { role: 'ADMIN' } });
    console.log('测试数据已存在，跳过种子数据添加');
  }

  // RBAC 演示账号：管理员 / 工艺工程师 / 产线作业员（同一密码 password123）
  const demoUsers = [
    { email: 'engineer@example.com', name: '工艺工程师', role: 'ENGINEER' },
    { email: 'operator@example.com', name: '产线作业员', role: 'OPERATOR' },
  ];
  for (const demo of demoUsers) {
    const exists = await prisma.user.findUnique({ where: { email: demo.email } });
    if (!exists) {
      await prisma.user.create({ data: { ...demo, password: hashedPassword } });
    } else if (exists.role !== demo.role) {
      await prisma.user.update({ where: { id: exists.id }, data: { role: demo.role } });
    }
  }
  console.log('角色演示账号：engineer@example.com（ENGINEER）/ operator@example.com（OPERATOR）');

  await seedMesData();
  await prisma.$disconnect();
};

async function seedMesData() {
  const steps = await ensureProcessFlow(prisma);
  const owner = await prisma.user.findUnique({ where: { email: 'test@example.com' } });
  if (!owner) return;
  const lotCount = await prisma.lot.count({ where: { userId: owner.id } });
  if (lotCount > 0) {
    console.log('MES 示例批次已存在，跳过');
    return;
  }
  const [lith, etch, film] = steps;
  await prisma.lot.create({
    data: {
      lotNo: 'LOT-20261228-001',
      productCode: 'CIS-5MP',
      productName: '图像传感器 500 万像素',
      waferCount: 25,
      currentStage: film?.code || lith.code,
      priority: 1,
      userId: owner.id,
      records: {
        create: [
          {
            stepCode: lith.code,
            stepName: lith.name,
            action: 'CREATE',
            operator: 'MES',
            quantity: 25,
            goodQty: 0,
            comment: '批次创建，投产至首道工序 光刻',
          },
          {
            stepCode: lith.code,
            stepName: lith.name,
            action: 'REPORT',
            operator: '作业员-A',
            equipmentCode: 'LITH-01',
            quantity: 25,
            goodQty: 25,
            comment: '光刻完成',
          },
          {
            stepCode: etch.code,
            stepName: etch.name,
            action: 'REPORT',
            operator: '作业员-B',
            equipmentCode: 'ETCH-01',
            quantity: 25,
            goodQty: 24,
            comment: '刻蚀完成，1 片不良',
          },
        ],
      },
      recipeParams: {
        create: [
          { stepCode: lith.code, recipeId: 'RCP-LITH-STD', paramName: 'exposureEnergy', paramValue: '28mJ/cm2' },
          { stepCode: etch.code, recipeId: 'RCP-ETCH-STD', paramName: 'etchTime', paramValue: '120s' },
        ],
      },
    },
  });
  await prisma.lot.create({
    data: {
      lotNo: 'LOT-20261228-002',
      productCode: 'CIS-8MP',
      productName: '图像传感器 800 万像素',
      waferCount: 25,
      currentStage: etch.code,
      priority: 2,
      status: 'ON_HOLD',
      holdReason: '刻蚀 CD 量测超上限，待工艺工程师确认',
      userId: owner.id,
      records: {
        create: [
          {
            stepCode: lith.code,
            stepName: lith.name,
            action: 'CREATE',
            operator: 'MES',
            quantity: 25,
            goodQty: 0,
            comment: '批次创建，投产至首道工序 光刻',
          },
          {
            stepCode: lith.code,
            stepName: lith.name,
            action: 'REPORT',
            operator: '作业员-A',
            equipmentCode: 'LITH-01',
            quantity: 25,
            goodQty: 25,
            comment: '光刻完成',
          },
          {
            stepCode: etch.code,
            stepName: etch.name,
            action: 'HOLD',
            operator: '工艺工程师-C',
            quantity: 0,
            goodQty: 0,
            comment: '刻蚀 CD 量测超上限，待工艺工程师确认',
          },
        ],
      },
    },
  });
  console.log('MES 工序主数据与示例批次已添加！');
}

seedData().catch((error) => {
  console.error('添加测试数据失败:', error);
  process.exit(1);
});
