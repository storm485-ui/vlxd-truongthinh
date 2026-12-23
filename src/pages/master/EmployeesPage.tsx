import { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, message, Popconfirm, Typography, Card, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getDatabase } from '../../database';

const { Title } = Typography;
const { Search } = Input;

interface Employee {
  id: number;
  code: string;
  name: string;
  phone: string;
  position: string;
  is_active: number;
}

function EmployeesPage() {
  const [data, setData] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      const result = await db.select<Employee[]>("SELECT * FROM employees ORDER BY code");
      setData(result);
    } finally { setLoading(false); }
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      if (editing) {
        await db.execute(`UPDATE employees SET code=?, name=?, phone=?, position=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
          [values.code, values.name, values.phone || '', values.position || '', editing.id]);
      } else {
        await db.execute(`INSERT INTO employees (code, name, phone, position, is_active) VALUES (?, ?, ?, ?, 1)`,
          [values.code, values.name, values.phone || '', values.position || '']);
      }
      message.success('Đã lưu!');
      setModalVisible(false);
      loadData();
    } catch { message.error('Lỗi!'); }
  };

  const handleDelete = async (id: number) => {
    const db = await getDatabase();
    await db.execute("DELETE FROM employees WHERE id = ?", [id]);
    message.success('Đã xóa!');
    loadData();
  };

  const filtered = data.filter(d => d.code.toLowerCase().includes(searchText.toLowerCase()) || d.name.toLowerCase().includes(searchText.toLowerCase()));

  const columns = [
    { title: 'Mã NV', dataIndex: 'code', width: 100 },
    { title: 'Tên nhân viên', dataIndex: 'name' },
    { title: 'SĐT', dataIndex: 'phone', width: 130 },
    { title: 'Chức vụ', dataIndex: 'position', width: 120, render: (v: string) => v ? <Tag color="blue">{v}</Tag> : '-' },
    { title: '', width: 100, render: (_: any, r: Employee) => (
      <Space>
        <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalVisible(true); }} />
        <Popconfirm title="Xóa?" onConfirm={() => handleDelete(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
      </Space>
    )}
  ];

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>👤 Nhân viên</Title>
        <Space>
          <Search placeholder="Tìm..." allowClear style={{ width: 250 }} onChange={e => setSearchText(e.target.value)} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalVisible(true); }}>Thêm</Button>
        </Space>
      </div>
      <Table columns={columns} dataSource={filtered} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      <Modal title={editing ? 'Sửa NV' : 'Thêm NV'} open={modalVisible} onOk={handleSave} onCancel={() => setModalVisible(false)} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã NV" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="name" label="Tên NV" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="SĐT"><Input /></Form.Item>
          <Form.Item name="position" label="Chức vụ">
            <Select placeholder="Chọn chức vụ">
              <Select.Option value="Sale">Sale</Select.Option>
              <Select.Option value="Thủ kho">Thủ kho</Select.Option>
              <Select.Option value="Kế toán">Kế toán</Select.Option>
              <Select.Option value="Quản lý">Quản lý</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

export default EmployeesPage;
