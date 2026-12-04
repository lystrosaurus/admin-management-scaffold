import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Table, Button, Space, Tag, Input, Select, Form, Modal, TreeSelect, InputNumber, message, Popconfirm } from 'antd';
import { PlusOutlined, SearchOutlined, ReloadOutlined, EditOutlined, DeleteOutlined, BankOutlined, ApartmentOutlined, TeamOutlined } from '@ant-design/icons';
import { listOrgUnits, createOrgUnit, updateOrgUnit, deleteOrgUnit } from '@/api/orgUnit';
import type { OrgUnit, CreateOrgUnitRequest, UpdateOrgUnitRequest, OrgUnitQueryParams } from '@/types/orgUnit';
import type { Status } from '@/types/api';
import type { TreeSelectData } from '@/types/components';

// 组织类型映射
const orgTypeMap = {
  COMPANY: { label: '公司', color: 'blue', icon: <BankOutlined /> },
  DEPARTMENT: { label: '部门', color: 'green', icon: <ApartmentOutlined /> },
  TEAM: { label: '团队', color: 'orange', icon: <TeamOutlined /> },
};

// 状态映射
const statusMap = {
  ENABLED: { label: '启用', color: 'green' },
  DISABLED: { label: '禁用', color: 'red' },
};

/** 本地树过滤：命中子节点时保留父链 */
const filterTree = (list: OrgUnit[], filters: OrgUnitQueryParams): OrgUnit[] =>
  list
    .map((org) => ({
      ...org,
      children: org.children ? filterTree(org.children, filters) : undefined,
    }))
    .filter(
      (org) =>
        !!org.children?.length ||
        ((!filters.name || org.name.includes(filters.name)) &&
          (!filters.code || org.code.includes(filters.code)) &&
          (!filters.type || org.type === filters.type) &&
          (!filters.status || org.status === filters.status)),
    );

/** 组织管理页面 */
const OrgUnitListPage = () => {
  const [allOrgUnits, setAllOrgUnits] = useState<OrgUnit[]>([]);
  const [filters, setFilters] = useState<OrgUnitQueryParams>({});
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingOrgUnit, setEditingOrgUnit] = useState<OrgUnit | null>(null);
  const [form] = Form.useForm();
  const [searchForm] = Form.useForm();
  const [treeData, setTreeData] = useState<TreeSelectData[]>([]);

  // 加载组织列表（后端 /app/org-units/tree 不接收过滤参数）
  const loadOrgUnits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listOrgUnits();
      setAllOrgUnits(data);
      // 构建树形数据，用于TreeSelect
      const buildTreeData = (orgUnits: OrgUnit[]): TreeSelectData[] => {
        return orgUnits.map(org => ({
          value: org.id,
          label: org.name,
          children: org.children ? buildTreeData(org.children) : undefined,
        }));
      };
      setTreeData(buildTreeData(data));
    } catch (error) {
      message.error((error as Error).message || '加载组织列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 初始化加载
  useEffect(() => {
    const initializeData = async () => {
      await loadOrgUnits();
    };
    initializeData();
  }, [loadOrgUnits]);

  // 搜索（本地过滤）
  const handleSearch = (values: OrgUnitQueryParams) => {
    setFilters(values);
  };

  // 重置搜索
  const handleReset = () => {
    searchForm.resetFields();
    setFilters({});
  };

  // 显示数据：本地过滤后的树
  const orgUnits = useMemo(() => filterTree(allOrgUnits, filters), [allOrgUnits, filters]);

  // 新增组织
  const handleAdd = (parentId?: number) => {
    setEditingOrgUnit(null);
    form.resetFields();
    if (parentId) {
      form.setFieldsValue({ parentId });
    }
    setModalVisible(true);
  };

  // 编辑组织
  const handleEdit = (orgUnit: OrgUnit) => {
    setEditingOrgUnit(orgUnit);
    form.setFieldsValue({
      parentId: orgUnit.parentId,
      name: orgUnit.name,
      code: orgUnit.code,
      type: orgUnit.type,
      leaderId: orgUnit.leaderId,
      sort: orgUnit.sort,
      status: orgUnit.status,
    });
    setModalVisible(true);
  };

  // 删除组织
  const handleDelete = async (id: number) => {
    try {
      await deleteOrgUnit(id);
      message.success('删除成功');
      loadOrgUnits();
    } catch (error) {
      message.error((error as Error).message || '删除失败');
    }
  };

  // 提交表单
  const handleSubmit = async () => {
    let values: UpdateOrgUnitRequest & CreateOrgUnitRequest;
    try {
      values = await form.validateFields();
    } catch {
      // 表单校验失败由字段内联提示，不弹全局错误
      return;
    }
    setSubmitting(true);
    try {
      if (editingOrgUnit) {
        // 更新组织（后端 OrgUnitUpdateRequest：编码与类型不可修改）
        await updateOrgUnit(editingOrgUnit.id, values);
        message.success('更新成功');
      } else {
        // 创建组织（后端 OrgUnitCreateRequest 不接收 type / status）
        await createOrgUnit(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      loadOrgUnits();
    } catch (error) {
      message.error((error as Error).message || '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  // 表格列定义
  const columns = [
    {
      title: '组织名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
    },
    {
      title: '编码',
      dataIndex: 'code',
      key: 'code',
      width: 120,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: keyof typeof orgTypeMap) => {
        const meta = orgTypeMap[type] ?? { label: type, color: 'default', icon: null };
        return <Tag color={meta.color} icon={meta.icon}>{meta.label}</Tag>;
      },
    },
    {
      title: '负责人',
      dataIndex: 'leaderName',
      key: 'leaderName',
      width: 120,
      ellipsis: true,
    },
    {
      title: '排序',
      dataIndex: 'sort',
      key: 'sort',
      width: 80,
      sorter: (a: OrgUnit, b: OrgUnit) => a.sort - b.sort,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: Status) => {
        const meta = statusMap[status] ?? { label: status, color: 'default' };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: unknown, record: OrgUnit) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => handleAdd(record.id)}
          >
            添加子组织
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description="确定要删除该组织吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="组织管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd()}>
          新增组织
        </Button>
      }
    >
      {/* 搜索表单 */}
      <Form form={searchForm} layout="inline" onFinish={handleSearch} style={{ marginBottom: 16 }}>
        <Form.Item name="name" label="组织名称">
          <Input placeholder="请输入组织名称" />
        </Form.Item>
        <Form.Item name="code" label="组织编码">
          <Input placeholder="请输入组织编码" />
        </Form.Item>
        <Form.Item name="type" label="类型">
          <Select placeholder="请选择类型" allowClear style={{ width: 120 }}>
            <Select.Option value="COMPANY">公司</Select.Option>
            <Select.Option value="DEPARTMENT">部门</Select.Option>
            <Select.Option value="TEAM">团队</Select.Option>
          </Select>
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select placeholder="请选择状态" allowClear style={{ width: 120 }}>
            <Select.Option value="ENABLED">启用</Select.Option>
            <Select.Option value="DISABLED">禁用</Select.Option>
          </Select>
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" icon={<SearchOutlined />} htmlType="submit">
              搜索
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              重置
            </Button>
          </Space>
        </Form.Item>
      </Form>

      {/* 组织表格 */}
      <Table
        columns={columns}
        dataSource={orgUnits}
        loading={loading}
        rowKey="id"
        defaultExpandAllRows
        pagination={false}
        scroll={{ x: 1000 }}
      />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editingOrgUnit ? '编辑组织' : '新增组织'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        confirmLoading={submitting}
        width={600}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ sort: 0 }}>
          <Form.Item name="parentId" label="上级组织">
            <TreeSelect
              treeData={treeData}
              placeholder="请选择上级组织（可选）"
              allowClear
              treeDefaultExpandAll
            />
          </Form.Item>
          <Form.Item name="name" label="组织名称" rules={[{ required: true, message: '请输入组织名称' }]}>
            <Input placeholder="请输入组织名称" />
          </Form.Item>
          <Form.Item name="code" label="组织编码" rules={[{ required: true, message: '请输入组织编码' }]}>
            <Input placeholder="请输入组织编码" disabled={!!editingOrgUnit} />
          </Form.Item>
          <Form.Item name="leaderId" label="负责人">
            <Input placeholder="请输入负责人用户ID（可选）" />
          </Form.Item>
          <Form.Item name="sort" label="排序">
            <InputNumber min={0} max={9999} style={{ width: '100%' }} />
          </Form.Item>
          {editingOrgUnit && (
            <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
              <Select placeholder="请选择状态">
                <Select.Option value="ENABLED">启用</Select.Option>
                <Select.Option value="DISABLED">禁用</Select.Option>
              </Select>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Card>
  );
};

export default OrgUnitListPage;