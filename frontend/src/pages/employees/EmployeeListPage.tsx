import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Button, Space, Tag, Input, Select, Form, Modal, TreeSelect, message, Popconfirm } from 'antd';
import { PlusOutlined, SearchOutlined, ReloadOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { listEmployees, createEmployee, updateEmployee, deleteEmployee } from '@/api/employee';
import { listOrgUnits } from '@/api/orgUnit';
import type { Employee, CreateEmployeeRequest, UpdateEmployeeRequest, EmployeeQueryParams } from '@/types/employee';
import type { OrgUnit } from '@/types/orgUnit';
import type { EmploymentStatus } from '@/types/api';
import type { TreeSelectData, TablePagination } from '@/types/components';

// 状态映射（后端在职状态枚举 ACTIVE / RESIGNED / SUSPENDED）
const statusMap = {
  ACTIVE: { label: '在职', color: 'green' },
  RESIGNED: { label: '离职', color: 'default' },
  SUSPENDED: { label: '停职', color: 'red' },
};

/** 员工管理页面 */
const EmployeeListPage = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form] = Form.useForm();
  const [searchForm] = Form.useForm();
  const [orgTreeData, setOrgTreeData] = useState<TreeSelectData[]>([]);
  const [pagination, setPagination] = useState<TablePagination>({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // 加载员工列表
  const paginationCurrent = pagination.current;
  const paginationPageSize = pagination.pageSize;
  const loadEmployees = useCallback(async (params?: EmployeeQueryParams) => {
    setLoading(true);
    try {
      const queryParams = {
        page: paginationCurrent,
        size: paginationPageSize,
        ...params,
      };
      const data = await listEmployees(queryParams);
      setEmployees(data.items);
      setPagination(prev => ({
        ...prev,
        total: data.total,
        current: data.page,
      }));
    } catch (error) {
      message.error((error as Error).message || '加载员工列表失败');
    } finally {
      setLoading(false);
    }
  }, [paginationCurrent, paginationPageSize]);

  // 加载组织树数据
  const loadOrgTreeData = useCallback(async () => {
    try {
      const data = await listOrgUnits();
      // 构建树形数据，用于TreeSelect
      const buildTreeData = (orgUnits: OrgUnit[]): TreeSelectData[] => {
        return orgUnits.map(org => ({
          value: org.id,
          label: org.name,
          children: org.children ? buildTreeData(org.children) : undefined,
        }));
      };
      setOrgTreeData(buildTreeData(data));
    } catch {
      message.error('加载组织树数据失败');
    }
  }, []);

  // 初始化加载
  useEffect(() => {
    const initializeData = async () => {
      await Promise.all([loadEmployees(), loadOrgTreeData()]);
    };
    initializeData();
  }, [loadEmployees, loadOrgTreeData]);

  // 搜索
  const handleSearch = (values: EmployeeQueryParams) => {
    setPagination(prev => ({ ...prev, current: 1 }));
    loadEmployees({ ...values, page: 1 });
  };

  // 重置搜索
  const handleReset = () => {
    searchForm.resetFields();
    setPagination(prev => ({ ...prev, current: 1 }));
    loadEmployees({ page: 1 });
  };

  // 分页变化
  const handleTableChange = (pagination: { current?: number; pageSize?: number }) => {
    setPagination(prev => ({
      ...prev,
      current: pagination.current || 1,
      pageSize: pagination.pageSize || 10,
    }));
    loadEmployees({
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  // 新增员工
  const handleAdd = () => {
    setEditingEmployee(null);
    form.resetFields();
    setModalVisible(true);
  };

  // 编辑员工
  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    form.setFieldsValue({
      userId: employee.userId,
      name: employee.name,
      employeeNo: employee.employeeNo,
      orgUnitId: employee.orgUnitId,
      position: employee.position,
      email: employee.email,
      phone: employee.phone,
      status: employee.status,
    });
    setModalVisible(true);
  };

  // 删除员工
  const handleDelete = async (id: number) => {
    try {
      await deleteEmployee(id);
      message.success('删除成功');
      loadEmployees();
    } catch (error) {
      message.error((error as Error).message || '删除失败');
    }
  };

  // 提交表单
  const handleSubmit = async () => {
    let values: UpdateEmployeeRequest & CreateEmployeeRequest;
    try {
      values = await form.validateFields();
    } catch {
      // 表单校验失败由字段内联提示，不弹全局错误
      return;
    }
    setSubmitting(true);
    try {
      if (editingEmployee) {
        // 更新员工
        await updateEmployee(editingEmployee.id, values);
        message.success('更新成功');
      } else {
        // 创建员工
        await createEmployee(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      loadEmployees();
    } catch (error) {
      message.error((error as Error).message || '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  // 表格列定义
  const columns = [
    {
      title: '工号',
      dataIndex: 'employeeNo',
      key: 'employeeNo',
      width: 100,
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 120,
    },
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
      width: 120,
    },
    {
      title: '所属组织',
      dataIndex: 'orgUnitName',
      key: 'orgUnitName',
      width: 150,
      ellipsis: true,
    },
    {
      title: '职位',
      dataIndex: 'position',
      key: 'position',
      width: 150,
      ellipsis: true,
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
      width: 200,
      ellipsis: true,
    },
    {
      title: '手机',
      dataIndex: 'phone',
      key: 'phone',
      width: 150,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: EmploymentStatus) => {
        const { label, color } = statusMap[status] ?? { label: status, color: 'default' };
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: unknown, record: Employee) => (
        <Space size="small">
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
            description="确定要删除该员工吗？"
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
      title="员工管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增员工
        </Button>
      }
    >
      {/* 搜索表单：后端只认 keyword / employmentStatus / orgId，不再分拆 name / employeeNo / status */}
      <Form form={searchForm} layout="inline" onFinish={handleSearch} style={{ marginBottom: 16 }}>
        <Form.Item name="keyword" label="关键词">
          <Input placeholder="姓名 / 工号 / 手机号" allowClear />
        </Form.Item>
        <Form.Item name="orgId" label="组织">
          <TreeSelect
            treeData={orgTreeData}
            placeholder="请选择组织"
            allowClear
            treeDefaultExpandAll
            style={{ width: 200 }}
          />
        </Form.Item>
        <Form.Item name="employmentStatus" label="状态">
          <Select placeholder="请选择状态" allowClear style={{ width: 120 }}>
            <Select.Option value="ACTIVE">在职</Select.Option>
            <Select.Option value="RESIGNED">离职</Select.Option>
            <Select.Option value="SUSPENDED">停职</Select.Option>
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

      {/* 员工表格 */}
      <Table
        columns={columns}
        dataSource={employees}
        loading={loading}
        rowKey="id"
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `共 ${total} 条`,
        }}
        onChange={handleTableChange}
        scroll={{ x: 1200 }}
      />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editingEmployee ? '编辑员工' : '新增员工'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        confirmLoading={submitting}
        width={600}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          {!editingEmployee && (
            <Form.Item
              name="userId"
              label="关联用户"
              rules={[{ required: true, message: '请输入用户ID' }]}
            >
              <Input placeholder="请输入用户ID" />
            </Form.Item>
          )}
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input placeholder="请输入姓名" />
          </Form.Item>
          <Form.Item name="employeeNo" label="工号" rules={[{ required: true, message: '请输入工号' }]}>
            <Input placeholder="请输入工号" disabled={!!editingEmployee} />
          </Form.Item>
          <Form.Item name="orgUnitId" label="所属组织">
            <TreeSelect
              treeData={orgTreeData}
              placeholder="请选择组织"
              allowClear
              treeDefaultExpandAll
            />
          </Form.Item>
          <Form.Item name="position" label="职位">
            <Input placeholder="请输入职位" />
          </Form.Item>
          <Form.Item name="email" label="邮箱">
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item name="phone" label="手机">
            <Input placeholder="请输入手机号" />
          </Form.Item>
          {editingEmployee && (
            <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
              <Select placeholder="请选择状态">
                <Select.Option value="ACTIVE">在职</Select.Option>
                <Select.Option value="RESIGNED">离职</Select.Option>
                <Select.Option value="SUSPENDED">停职</Select.Option>
              </Select>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Card>
  );
};

export default EmployeeListPage;