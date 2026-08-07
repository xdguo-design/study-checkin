/**
 * DB 数据库封装类单元测试
 */

// Mock wx.cloud 和 wx.cloud.database
global.getApp = () => ({ globalData: { cloudReady: true } })
const mockCollection = {
  where: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  get: jest.fn(),
  add: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  doc: jest.fn().mockReturnThis(),
  count: jest.fn()
};

const mockDb = {
  collection: jest.fn(() => mockCollection),
  serverDate: jest.fn(() => new Date())
};

global.wx = {
  cloud: {
    database: jest.fn(() => mockDb),
    callFunction: jest.fn()
  }
};

// 引入被测试的模块（导出的是实例，不是类）
const db = require('../miniprogram/utils/db.js');

describe('DB - 数据库封装类测试', () => {
  beforeEach(() => {
    // 重置所有 mock
    jest.clearAllMocks();
  });

  describe('构造函数', () => {
    test('应该正确初始化数据库实例', () => {
      expect(db.db).toBeDefined();
    });
  });

  describe('query() - 查询数据', () => {
    test('应该成功查询数据', async () => {
      const mockData = [
        { _id: '1', name: '测试1' },
        { _id: '2', name: '测试2' }
      ];
      mockCollection.get.mockResolvedValue({ data: mockData });

      const result = await db.query('plans', {});

      expect(mockDb.collection).toHaveBeenCalledWith('plans');
      expect(result).toEqual(mockData);
    });

    test('应该正确处理查询条件', async () => {
      const mockData = [{ _id: '1', category: 'study' }];
      mockCollection.get.mockResolvedValue({ data: mockData });

      const result = await db.query('plans', {
        where: { category: 'study' },
        limit: 10,
        skip: 0,
        orderBy: { created_at: 'desc' }
      });

      expect(mockCollection.where).toHaveBeenCalledWith({ category: 'study' });
      expect(mockCollection.limit).toHaveBeenCalledWith(10);
      expect(mockCollection.skip).toHaveBeenCalledWith(0);
      expect(mockCollection.orderBy).toHaveBeenCalledWith('created_at', 'desc');
      expect(result).toEqual(mockData);
    });

    test('应该处理查询错误', async () => {
      const error = new Error('查询失败');
      mockCollection.get.mockRejectedValue(error);

      await expect(db.query('plans', {})).rejects.toThrow('查询失败');
    });
  });

  describe('add() - 添加数据', () => {
    test('应该成功添加数据并返回ID', async () => {
      const mockId = 'new_id_123';
      mockCollection.add.mockResolvedValue({ _id: mockId });

      const data = { name: '新计划', category: 'study' };
      const result = await db.add('plans', data);

      expect(mockCollection.add).toHaveBeenCalledWith({ data });
      expect(result).toBe(mockId);
    });

    test('应该处理添加错误', async () => {
      const error = new Error('添加失败');
      mockCollection.add.mockRejectedValue(error);

      await expect(db.add('plans', {})).rejects.toThrow('添加失败');
    });
  });

  describe('update() - 更新数据', () => {
    test('应该成功更新数据', async () => {
      mockCollection.update.mockResolvedValue({ stats: { updated: 1 } });

      const result = await db.update('plans', 'id_123', { name: '更新后的名称' });

      expect(mockCollection.doc).toHaveBeenCalledWith('id_123');
      expect(mockCollection.update).toHaveBeenCalledWith({ data: { name: '更新后的名称' } });
      expect(result).toBe(true);
    });

    test('应该处理更新错误', async () => {
      const error = new Error('更新失败');
      mockCollection.update.mockRejectedValue(error);

      await expect(db.update('plans', 'id_123', {})).rejects.toThrow('更新失败');
    });
  });

  describe('remove() - 删除数据', () => {
    test('应该成功删除数据', async () => {
      mockCollection.remove.mockResolvedValue({ stats: { removed: 1 } });

      const result = await db.remove('plans', 'id_123');

      expect(mockCollection.doc).toHaveBeenCalledWith('id_123');
      expect(mockCollection.remove).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    test('应该处理删除错误', async () => {
      const error = new Error('删除失败');
      mockCollection.remove.mockRejectedValue(error);

      await expect(db.remove('plans', 'id_123')).rejects.toThrow('删除失败');
    });
  });

  describe('get() - 获取单个文档', () => {
    test('应该成功获取单个文档', async () => {
      const mockData = { _id: 'id_123', name: '测试计划' };
      mockCollection.get.mockResolvedValue({ data: mockData });

      const result = await db.get('plans', 'id_123');

      expect(mockCollection.doc).toHaveBeenCalledWith('id_123');
      expect(result).toEqual(mockData);
    });

    test('应该处理获取错误', async () => {
      const error = new Error('获取失败');
      mockCollection.get.mockRejectedValue(error);

      await expect(db.get('plans', 'id_123')).rejects.toThrow('获取失败');
    });
  });

  describe('count() - 统计数量', () => {
    test('应该成功统计数量', async () => {
      mockCollection.count.mockResolvedValue({ total: 10 });

      const result = await db.count('plans', { category: 'study' });

      expect(mockCollection.where).toHaveBeenCalledWith({ category: 'study' });
      expect(result).toBe(10);
    });

    test('应该正确处理无条件的统计', async () => {
      mockCollection.count.mockResolvedValue({ total: 20 });

      const result = await db.count('plans');

      expect(mockCollection.where).not.toHaveBeenCalled();
      expect(result).toBe(20);
    });

    test('应该处理统计错误', async () => {
      const error = new Error('统计失败');
      mockCollection.count.mockRejectedValue(error);

      await expect(db.count('plans')).rejects.toThrow('统计失败');
    });
  });

  describe('getOpenid() - 获取用户openid', () => {
    test('应该成功获取openid', () => {
      const mockOpenid = 'openid_123456';
      wx.cloud.callFunction = jest.fn(({ success }) => {
        success({ result: { openid: mockOpenid } });
      });

      jest.resetModules();
      const db2 = require('../miniprogram/utils/db.js');
      return expect(db2.getOpenid()).resolves.toBe(mockOpenid);
    });

    test('应该处理获取openid错误', () => {
      const error = new Error('获取openid失败');
      wx.cloud.callFunction = jest.fn(({ fail }) => {
        fail(error);
      });

      jest.resetModules();
      const db2 = require('../miniprogram/utils/db.js');
      return expect(db2.getOpenid()).rejects.toThrow('获取openid失败');
    });
  });
});